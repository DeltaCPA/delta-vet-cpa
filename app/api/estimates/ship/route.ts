import { NextRequest, NextResponse } from "next/server";
import { batchUpdateCells } from "@/lib/google-sheets";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { shipments, shippedColumnHeader } = body;

    if (!shipments || !Array.isArray(shipments) || shipments.length === 0) {
      return NextResponse.json(
        { error: "Shipments data is required" },
        { status: 400 }
      );
    }

    // The column to update - default to "Qty Shipped" if not specified
    const columnHeader = shippedColumnHeader || "Qty Shipped";

    const updates = shipments
      .filter(
        (s: { rowIndex: number; qtyShipped: number }) => s.qtyShipped > 0
      )
      .map((s: { rowIndex: number; qtyShipped: number }) => ({
        rowIndex: s.rowIndex,
        columnHeader,
        value: s.qtyShipped.toString(),
      }));

    if (updates.length === 0) {
      return NextResponse.json({
        message: "No shipments to update",
        updated: 0,
      });
    }

    await batchUpdateCells(updates);

    return NextResponse.json({
      message: `Updated ${updates.length} line item(s)`,
      updated: updates.length,
    });
  } catch (error) {
    console.error("Error updating shipments:", error);
    const message =
      error instanceof Error ? error.message : "Unknown error occurred";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
