import { google } from "googleapis";

function getAuth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!email || !key) {
    throw new Error(
      "Missing Google service account credentials. Set GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY environment variables."
    );
  }

  return new google.auth.JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
}

function getSheets() {
  const auth = getAuth();
  return google.sheets({ version: "v4", auth });
}

const SPREADSHEET_ID = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
const TAB_NAME = process.env.GOOGLE_SHEETS_TAB_NAME || "Estimates";

export interface SheetRow {
  rowIndex: number;
  values: Record<string, string>;
}

/**
 * Read all rows from the configured sheet tab and return them
 * as an array of objects keyed by column header.
 */
export async function getAllRows(): Promise<{
  headers: string[];
  rows: SheetRow[];
}> {
  const sheets = getSheets();
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${TAB_NAME}`,
  });

  const data = response.data.values;
  if (!data || data.length < 2) {
    return { headers: [], rows: [] };
  }

  const headers = data[0].map((h: string) => h.trim());
  const rows: SheetRow[] = [];

  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const values: Record<string, string> = {};
    headers.forEach((header: string, idx: number) => {
      values[header] = row[idx]?.toString().trim() || "";
    });
    rows.push({ rowIndex: i + 1, values }); // +1 because sheets are 1-indexed and we skip header
  }

  return { headers, rows };
}

/**
 * Search for rows matching a given estimate/invoice number.
 * Searches across common column names for estimate numbers.
 */
export async function searchEstimate(estimateNumber: string): Promise<{
  headers: string[];
  rows: SheetRow[];
  estimateColumn: string;
}> {
  const { headers, rows } = await getAllRows();

  // Try to find the estimate number column
  const estimateColumnCandidates = [
    "Estimate No",
    "Estimate No.",
    "Estimate Number",
    "EstimateNo",
    "Invoice No",
    "Invoice No.",
    "Invoice Number",
    "InvoiceNo",
    "Document Number",
    "Doc Number",
    "DocNumber",
    "Number",
    "No",
    "No.",
    "Num",
    "Packing Slip #",
    "Packing Slip No",
  ];

  let estimateColumn = "";
  for (const candidate of estimateColumnCandidates) {
    const found = headers.find(
      (h) => h.toLowerCase() === candidate.toLowerCase()
    );
    if (found) {
      estimateColumn = found;
      break;
    }
  }

  // If no standard column found, use the first column
  if (!estimateColumn && headers.length > 0) {
    estimateColumn = headers[0];
  }

  const matchingRows = rows.filter((row) => {
    const value = row.values[estimateColumn] || "";
    return value.toLowerCase() === estimateNumber.toLowerCase();
  });

  return { headers, rows: matchingRows, estimateColumn };
}

/**
 * Update a specific cell in the spreadsheet.
 */
export async function updateCell(
  rowIndex: number,
  columnHeader: string,
  value: string
): Promise<void> {
  const sheets = getSheets();

  // First get headers to find column letter
  const headerResponse = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${TAB_NAME}!1:1`,
  });

  const headers = headerResponse.data.values?.[0] || [];
  const colIndex = headers.findIndex(
    (h: string) => h.trim().toLowerCase() === columnHeader.toLowerCase()
  );

  if (colIndex === -1) {
    throw new Error(`Column "${columnHeader}" not found in sheet`);
  }

  const colLetter = columnIndexToLetter(colIndex);
  const range = `${TAB_NAME}!${colLetter}${rowIndex}`;

  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range,
    valueInputOption: "USER_ENTERED",
    requestBody: {
      values: [[value]],
    },
  });
}

/**
 * Batch update multiple cells.
 */
export async function batchUpdateCells(
  updates: { rowIndex: number; columnHeader: string; value: string }[]
): Promise<void> {
  const sheets = getSheets();

  // Get headers to find column letters
  const headerResponse = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${TAB_NAME}!1:1`,
  });

  const headers = headerResponse.data.values?.[0] || [];

  const data = updates.map((update) => {
    const colIndex = headers.findIndex(
      (h: string) =>
        h.trim().toLowerCase() === update.columnHeader.toLowerCase()
    );
    if (colIndex === -1) {
      throw new Error(`Column "${update.columnHeader}" not found in sheet`);
    }
    const colLetter = columnIndexToLetter(colIndex);
    return {
      range: `${TAB_NAME}!${colLetter}${update.rowIndex}`,
      values: [[update.value]],
    };
  });

  await sheets.spreadsheets.values.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: {
      valueInputOption: "USER_ENTERED",
      data,
    },
  });
}

function columnIndexToLetter(index: number): string {
  let letter = "";
  let i = index;
  while (i >= 0) {
    letter = String.fromCharCode((i % 26) + 65) + letter;
    i = Math.floor(i / 26) - 1;
  }
  return letter;
}
