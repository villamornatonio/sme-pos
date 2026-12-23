import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { BULK_RESTOCK_HEADERS, createBulkRestockWorkbook, parseBulkRestock } from "@/lib/bulk-restock";

async function workbookBuffer(rows: unknown[][], headers: unknown[] = [...BULK_RESTOCK_HEADERS]) {
  const workbookRows = [headers, ...rows];
  const workbook = await createBulkRestockWorkbook([]);
  const files = unzipSync(workbook);
  const escape = (value: unknown) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;");
  const sheet = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${workbookRows.map((row, rowIndex) => `<row r="${rowIndex + 1}">${row.map((value, columnIndex) => value === "" || value == null ? "" : `<c r="${String.fromCharCode(65 + columnIndex)}${rowIndex + 1}" t="inlineStr"><is><t>${escape(value)}</t></is></c>`).join("")}</row>`).join("")}</sheetData></worksheet>`;
  files["xl/worksheets/sheet2.xml"] = new TextEncoder().encode(sheet);
  const { zipSync } = await import("fflate");
  return Buffer.from(zipSync(files));
}

describe("bulk restock workbook", () => {
  it("parses valid quantities and optional receiving details", async () => {
    const rows = await parseBulkRestock(await workbookBuffer([
      ["MILK-2L", "Milk", 10, 3.2, "Dairy Co", "PO-100", "Monthly delivery", "2026-12-24"],
      ["WATER-500", "Water", 5],
    ]));
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ sku: "MILK-2L", quantity: 10, unitCost: 3.2, supplier: "Dairy Co", reference: "PO-100", rowNumber: 2 });
    expect(rows[0].receivedAt.getFullYear()).toBe(2026);
  });

  it("rejects an invalid row before the caller can change stock", async () => {
    await expect(parseBulkRestock(await workbookBuffer([
      ["MILK-2L", "Milk", -2, 3.2],
    ]))).rejects.toThrow("Row 2: Quantity must be a positive whole number");
  });

  it("requires the exact template headings", async () => {
    await expect(parseBulkRestock(await workbookBuffer([], ["Product", "Quantity"]))).rejects.toThrow('Column 1 must be "SKU"');
  });

  it("creates an instruction sheet and a product-filled Restock template", async () => {
    const buffer = await createBulkRestockWorkbook([
      { name: "Full Cream Milk", sku: "MILK-2L", stock: 10, minimumStock: 5 },
    ]);
    const files = unzipSync(buffer);
    const workbookXml = strFromU8(files["xl/workbook.xml"]);
    const restockXml = strFromU8(files["xl/worksheets/sheet2.xml"]);
    expect(workbookXml).toContain('name="Instructions"');
    expect(workbookXml).toContain('name="Restock"');
    expect(restockXml).toContain("MILK-2L");
    expect(restockXml).toContain("Full Cream Milk");
  });
});
