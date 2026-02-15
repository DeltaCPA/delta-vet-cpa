"use client";

import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

interface LineItem {
  rowIndex: number;
  itemCode: string;
  itemName: string;
  description: string;
  qtyOrdered: number;
  qtyPreviouslyShipped: number;
  rate: number;
  amount: number;
  allValues: Record<string, string>;
}

interface EstimateData {
  estimateNumber: string;
  estimateColumn: string;
  customerName: string;
  poNumber: string;
  estimateDate: string;
  shipToName: string;
  shipToAddress: string;
  headers: string[];
  columnMap: Record<string, string>;
  lineItems: LineItem[];
}

type Step = 1 | 2 | 3;

export default function PackingSlipPage() {
  const [step, setStep] = useState<Step>(1);
  const [estimateNumber, setEstimateNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [estimateData, setEstimateData] = useState<EstimateData | null>(null);
  const [shipQuantities, setShipQuantities] = useState<Record<number, number>>(
    {}
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!estimateNumber.trim()) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/estimates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estimateNumber: estimateNumber.trim() }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Failed to fetch estimate");
        return;
      }

      setEstimateData(data);
      // Initialize ship quantities to 0
      const quantities: Record<number, number> = {};
      data.lineItems.forEach((item: LineItem) => {
        quantities[item.rowIndex] = 0;
      });
      setShipQuantities(quantities);
      setStep(2);
    } catch {
      setError("Failed to connect to server. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }

  function handleShipQtyChange(rowIndex: number, value: string) {
    const qty = parseInt(value) || 0;
    setShipQuantities((prev) => ({ ...prev, [rowIndex]: qty }));
  }

  async function handleConfirmShipment() {
    if (!estimateData) return;

    setSaving(true);
    setError("");

    try {
      // Update the sheet with new shipped quantities
      const shipments = estimateData.lineItems
        .filter((item) => shipQuantities[item.rowIndex] > 0)
        .map((item) => ({
          rowIndex: item.rowIndex,
          qtyShipped:
            item.qtyPreviouslyShipped + shipQuantities[item.rowIndex],
        }));

      if (shipments.length > 0) {
        const shippedColumn =
          estimateData.columnMap.qtyShipped || "Qty Shipped";
        const res = await fetch("/api/estimates/ship", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shipments,
            shippedColumnHeader: shippedColumn,
          }),
        });

        if (!res.ok) {
          const data = await res.json();
          setError(data.error || "Failed to update shipment");
          setSaving(false);
          return;
        }
      }

      setSaved(true);
      setStep(3);
    } catch {
      setError("Failed to save shipment data.");
    } finally {
      setSaving(false);
    }
  }

  function handlePrint() {
    window.print();
  }

  function handleNewSearch() {
    setStep(1);
    setEstimateNumber("");
    setEstimateData(null);
    setShipQuantities({});
    setError("");
    setSaved(false);
  }

  const hasShipments = Object.values(shipQuantities).some((qty) => qty > 0);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header - hidden when printing */}
      <header className="bg-white border-b print:hidden">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold text-gray-900">
            Hook Industrial Sales - Packing Slip Generator
          </h1>
          {step !== 1 && (
            <Button variant="outline" size="sm" onClick={handleNewSearch}>
              New Search
            </Button>
          )}
        </div>
      </header>

      {/* Step indicators - hidden when printing */}
      <div className="max-w-4xl mx-auto px-4 pt-6 print:hidden">
        <div className="flex items-center justify-center gap-2 mb-8">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${
                  s === step
                    ? "bg-blue-600 text-white"
                    : s < step
                      ? "bg-green-600 text-white"
                      : "bg-gray-200 text-gray-500"
                }`}
              >
                {s < step ? "\u2713" : s}
              </div>
              <span
                className={`text-sm ${s === step ? "font-medium text-gray-900" : "text-gray-500"}`}
              >
                {s === 1
                  ? "Find Estimate"
                  : s === 2
                    ? "Review & Ship"
                    : "Packing Slip"}
              </span>
              {s < 3 && <div className="w-12 h-px bg-gray-300 mx-2" />}
            </div>
          ))}
        </div>
      </div>

      <main className="max-w-4xl mx-auto px-4 pb-12">
        {/* Step 1: Search */}
        {step === 1 && (
          <Card className="max-w-md mx-auto">
            <CardHeader>
              <CardTitle>Find Estimate</CardTitle>
              <CardDescription>
                Enter the estimate number to look up line items and create a
                packing slip.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSearch} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="estimateNumber">Estimate Number</Label>
                  <Input
                    id="estimateNumber"
                    placeholder="e.g. 177228"
                    value={estimateNumber}
                    onChange={(e) => setEstimateNumber(e.target.value)}
                    autoFocus
                  />
                </div>
                {error && (
                  <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-3">
                    {error}
                  </p>
                )}
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Searching..." : "Search"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Step 2: Review Line Items & Enter Ship Quantities */}
        {step === 2 && estimateData && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>
                      Estimate {estimateData.estimateNumber}
                    </CardTitle>
                    <CardDescription>
                      Review line items and enter quantities to ship.
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="text-sm">
                    {estimateData.lineItems.length} item
                    {estimateData.lineItems.length !== 1 ? "s" : ""}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Customer Info */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  {estimateData.customerName && (
                    <div>
                      <span className="text-muted-foreground">Customer:</span>{" "}
                      <span className="font-medium">
                        {estimateData.customerName}
                      </span>
                    </div>
                  )}
                  {(estimateData.poNumber ||
                    estimateData.lineItems[0]?.allValues[
                      "Custom Field.value"
                    ]) && (
                    <div>
                      <span className="text-muted-foreground">PO Number:</span>{" "}
                      <span className="font-medium">
                        {estimateData.poNumber ||
                          estimateData.lineItems[0]?.allValues[
                            "Custom Field.value"
                          ] ||
                          ""}
                      </span>
                    </div>
                  )}
                  {estimateData.estimateDate && (
                    <div>
                      <span className="text-muted-foreground">Date:</span>{" "}
                      <span className="font-medium">
                        {estimateData.estimateDate}
                      </span>
                    </div>
                  )}
                  {estimateData.shipToName &&
                    estimateData.shipToName !== estimateData.customerName && (
                      <div>
                        <span className="text-muted-foreground">Ship To:</span>{" "}
                        <span className="font-medium">
                          {estimateData.shipToName}
                        </span>
                      </div>
                    )}
                </div>

                <Separator />

                {/* Line Items Table */}
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-center">Ordered</TableHead>
                      <TableHead className="text-center">
                        Prev. Shipped
                      </TableHead>
                      <TableHead className="text-center">Remaining</TableHead>
                      <TableHead className="text-center w-28">
                        Ship Now
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {estimateData.lineItems.map((item) => {
                      const remaining =
                        item.qtyOrdered - item.qtyPreviouslyShipped;
                      const shipNow = shipQuantities[item.rowIndex] || 0;
                      return (
                        <TableRow key={item.rowIndex}>
                          <TableCell className="font-medium">
                            {item.itemName || item.itemCode || "-"}
                          </TableCell>
                          <TableCell className="text-muted-foreground max-w-[200px] truncate">
                            {item.description || "-"}
                          </TableCell>
                          <TableCell className="text-center">
                            {item.qtyOrdered}
                          </TableCell>
                          <TableCell className="text-center">
                            {item.qtyPreviouslyShipped}
                          </TableCell>
                          <TableCell className="text-center">
                            <Badge
                              variant={remaining > 0 ? "secondary" : "outline"}
                            >
                              {remaining}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <Input
                              type="number"
                              min={0}
                              max={remaining}
                              value={shipNow || ""}
                              onChange={(e) =>
                                handleShipQtyChange(
                                  item.rowIndex,
                                  e.target.value
                                )
                              }
                              className="w-20 text-center mx-auto"
                              placeholder="0"
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>

                {error && (
                  <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-3">
                    {error}
                  </p>
                )}

                <div className="flex justify-between pt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setStep(1);
                      setError("");
                    }}
                  >
                    Back
                  </Button>
                  <Button
                    onClick={handleConfirmShipment}
                    disabled={!hasShipments || saving}
                  >
                    {saving
                      ? "Saving..."
                      : `Generate Packing Slip (${Object.values(shipQuantities).filter((q) => q > 0).length} items)`}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Step 3: Packing Slip Preview */}
        {step === 3 && estimateData && (
          <div className="space-y-4">
            {/* Print controls - hidden when printing */}
            <div className="flex justify-between items-center print:hidden">
              <div className="flex gap-2">
                <Button variant="outline" onClick={handleNewSearch}>
                  New Search
                </Button>
                <Button
                  variant="outline"
                  onClick={() => {
                    setStep(2);
                    setSaved(false);
                  }}
                >
                  Back to Items
                </Button>
              </div>
              <Button onClick={handlePrint}>Print Packing Slip</Button>
            </div>

            {saved && (
              <div className="bg-green-50 border border-green-200 text-green-700 rounded-md p-3 text-sm print:hidden">
                Shipment quantities have been saved to the spreadsheet.
              </div>
            )}

            {/* Printable Packing Slip */}
            <div
              ref={printRef}
              className="bg-white border rounded-lg p-8 print:border-0 print:shadow-none print:p-0"
            >
              {/* Company Header */}
              <div className="text-center mb-6">
                <h2 className="text-2xl font-bold">
                  Hook Industrial Sales, Inc.
                </h2>
                <p className="text-sm text-gray-600">
                  P.O. Box 9177, Fort Wayne, IN 46899
                </p>
                <p className="text-sm text-gray-600">Phone: (260) 432-9441</p>
              </div>

              <div className="text-center mb-6">
                <h3 className="text-xl font-semibold border-b-2 border-gray-900 inline-block pb-1">
                  PACKING SLIP
                </h3>
              </div>

              {/* Document Info */}
              <div className="grid grid-cols-2 gap-6 mb-6 text-sm">
                <div className="space-y-1">
                  <div>
                    <strong>Ship To:</strong>
                  </div>
                  <div>
                    {estimateData.shipToName || estimateData.customerName}
                  </div>
                  {estimateData.shipToAddress && (
                    <div>{estimateData.shipToAddress}</div>
                  )}
                </div>
                <div className="space-y-1 text-right">
                  <div>
                    <strong>Packing Slip #:</strong>{" "}
                    {estimateData.estimateNumber}
                  </div>
                  {estimateData.estimateDate && (
                    <div>
                      <strong>Date:</strong> {estimateData.estimateDate}
                    </div>
                  )}
                  {(estimateData.poNumber ||
                    estimateData.lineItems[0]?.allValues[
                      "Custom Field.value"
                    ]) && (
                    <div>
                      <strong>PO Number:</strong>{" "}
                      {estimateData.poNumber ||
                        estimateData.lineItems[0]?.allValues[
                          "Custom Field.value"
                        ] ||
                        ""}
                    </div>
                  )}
                </div>
              </div>

              <Separator className="my-4" />

              {/* Line Items */}
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-center">Ordered</TableHead>
                    <TableHead className="text-center">Shipped</TableHead>
                    <TableHead className="text-center">Backorder</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {estimateData.lineItems
                    .filter((item) => shipQuantities[item.rowIndex] > 0)
                    .map((item) => {
                      const shippedNow = shipQuantities[item.rowIndex] || 0;
                      const totalShipped =
                        item.qtyPreviouslyShipped + shippedNow;
                      const backorder = item.qtyOrdered - totalShipped;
                      return (
                        <TableRow key={item.rowIndex}>
                          <TableCell className="font-medium">
                            {item.itemName || item.itemCode || "-"}
                          </TableCell>
                          <TableCell>{item.description || "-"}</TableCell>
                          <TableCell className="text-center">
                            {item.qtyOrdered}
                          </TableCell>
                          <TableCell className="text-center">
                            {shippedNow}
                          </TableCell>
                          <TableCell className="text-center">
                            {backorder > 0 ? backorder : 0}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell colSpan={3} className="text-right font-medium">
                      Total Items Shipped:
                    </TableCell>
                    <TableCell className="text-center font-bold">
                      {Object.entries(shipQuantities)
                        .filter(([, qty]) => qty > 0)
                        .reduce((sum, [, qty]) => sum + qty, 0)}
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableFooter>
              </Table>

              {/* Footer */}
              <div className="mt-12 pt-6 border-t text-sm text-gray-500">
                <div className="grid grid-cols-2">
                  <div>
                    <strong>Received By:</strong>{" "}
                    ______________________________
                  </div>
                  <div className="text-right">
                    <strong>Date:</strong> ______________________________
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Print styles */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .print\\:hidden {
            display: none !important;
          }
          [class*="bg-gray-50"] {
            background: white !important;
          }
          header,
          .print\\:hidden {
            display: none !important;
          }
        }
      `}</style>
    </div>
  );
}
