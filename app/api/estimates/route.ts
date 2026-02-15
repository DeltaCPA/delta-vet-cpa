import { NextRequest, NextResponse } from "next/server";
import { searchEstimate, getAllRows } from "@/lib/google-sheets";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { estimateNumber } = body;

    if (!estimateNumber) {
      return NextResponse.json(
        { error: "Estimate number is required" },
        { status: 400 }
      );
    }

    const { headers, rows, estimateColumn } =
      await searchEstimate(estimateNumber);

    if (rows.length === 0) {
      return NextResponse.json(
        { error: `No estimate found with number "${estimateNumber}"` },
        { status: 404 }
      );
    }

    // Build a structured response with the estimate data
    // Try to identify key columns
    const columnMap = identifyColumns(headers);

    // Extract customer info from the first matching row
    const firstRow = rows[0].values;
    const customerName =
      firstRow[columnMap.customerName] || firstRow[headers[1]] || "";
    const poNumber =
      firstRow[columnMap.poNumber] || firstRow[columnMap.customField] || "";
    const estimateDate = firstRow[columnMap.date] || "";
    const shipToName = firstRow[columnMap.shipToName] || customerName;
    const shipToAddress = firstRow[columnMap.shipToAddress] || "";

    // Extract line items
    const lineItems = rows.map((row) => ({
      rowIndex: row.rowIndex,
      itemCode: row.values[columnMap.itemCode] || "",
      itemName:
        row.values[columnMap.itemName] ||
        row.values[columnMap.productService] ||
        "",
      description: row.values[columnMap.description] || "",
      qtyOrdered: parseFloat(row.values[columnMap.qtyOrdered] || "0") || 0,
      qtyPreviouslyShipped:
        parseFloat(row.values[columnMap.qtyShipped] || "0") || 0,
      rate: parseFloat(row.values[columnMap.rate] || "0") || 0,
      amount: parseFloat(row.values[columnMap.amount] || "0") || 0,
      allValues: row.values,
    }));

    return NextResponse.json({
      estimateNumber,
      estimateColumn,
      customerName,
      poNumber,
      estimateDate,
      shipToName,
      shipToAddress,
      headers,
      columnMap,
      lineItems,
    });
  } catch (error) {
    console.error("Error fetching estimate:", error);
    const message =
      error instanceof Error ? error.message : "Unknown error occurred";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * GET: Return headers and column mapping info so the UI can show
 * setup/configuration status.
 */
export async function GET() {
  try {
    const { headers } = await getAllRows();
    const columnMap = identifyColumns(headers);
    return NextResponse.json({ headers, columnMap });
  } catch (error) {
    console.error("Error fetching sheet info:", error);
    const message =
      error instanceof Error ? error.message : "Unknown error occurred";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function identifyColumns(headers: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  const lower = headers.map((h) => h.toLowerCase());

  // Helper to find a header matching any of the given candidates
  function find(candidates: string[]): string {
    for (const c of candidates) {
      const idx = lower.findIndex((h) => h === c.toLowerCase());
      if (idx !== -1) return headers[idx];
    }
    return "";
  }

  map.customerName = find([
    "Customer",
    "Customer Name",
    "CustomerName",
    "Client",
    "Client Name",
    "Bill To Name",
    "Ship To Name",
    "Name",
  ]);

  map.poNumber = find([
    "PO Number",
    "P.O. Number",
    "PO#",
    "PO No",
    "Purchase Order",
  ]);

  // Column V "Custom Field.value" should map to PO Number if no explicit PO column
  map.customField = find([
    "Custom Field.value",
    "CustomField.value",
    "Custom Field",
    "CustomField",
  ]);

  map.date = find([
    "Date",
    "Estimate Date",
    "Invoice Date",
    "Transaction Date",
    "TxnDate",
  ]);

  map.itemCode = find([
    "Item",
    "Item Code",
    "SKU",
    "Product/Service",
    "Product Code",
    "Code",
  ]);

  map.itemName = find([
    "Item Name",
    "Product Name",
    "Product/Service",
    "Service",
    "Product",
    "Item Description",
  ]);

  map.productService = find(["Product/Service"]);

  map.description = find([
    "Description",
    "Memo",
    "Line Description",
    "Item Description",
    "Desc",
  ]);

  map.qtyOrdered = find([
    "Qty",
    "Quantity",
    "Qty Ordered",
    "QtyOrdered",
    "Ordered",
    "Original Qty",
  ]);

  map.qtyShipped = find([
    "Qty Shipped",
    "QtyShipped",
    "Shipped",
    "Previously Shipped",
    "Qty Previously Shipped",
  ]);

  map.rate = find(["Rate", "Price", "Unit Price", "Unit Cost"]);

  map.amount = find(["Amount", "Total", "Line Total", "Ext Price"]);

  map.shipToName = find([
    "Ship To Name",
    "ShipTo Name",
    "Shipping Name",
    "Ship To",
  ]);

  map.shipToAddress = find([
    "Ship To Address",
    "ShipTo Address",
    "Shipping Address",
    "Ship To Line1",
  ]);

  return map;
}
