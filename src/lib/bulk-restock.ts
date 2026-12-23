import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { XMLParser } from "fast-xml-parser";
import { z } from "zod";

export const BULK_RESTOCK_HEADERS = [
  "SKU",
  "Product name",
  "Quantity received",
  "Cost per unit",
  "Supplier",
  "Reference",
  "Notes",
  "Date received",
] as const;

const rowSchema = z.object({
  sku: z.string().trim().min(1, "SKU is required"),
  quantity: z.coerce.number().int().positive("Quantity must be a positive whole number"),
  unitCost: z.coerce.number().nonnegative("Cost per unit cannot be negative").optional(),
  supplier: z.string().trim().max(150).optional(),
  reference: z.string().trim().max(150).optional(),
  notes: z.string().trim().max(500).optional(),
  receivedAt: z.date(),
});

export type BulkRestockRow = z.infer<typeof rowSchema> & { rowNumber: number };
type XmlNode = Record<string, unknown>;

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: false,
});

function xmlObject(value: unknown): XmlNode | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as XmlNode : undefined;
}

function xmlArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : value === undefined ? [] : [value];
}

function xmlText(value: unknown): string {
  if (value == null) return "";
  if (typeof value !== "object") return String(value);
  const object = xmlObject(value);
  if (!object) return "";
  if ("#text" in object) return String(object["#text"]);
  return Object.entries(object)
    .filter(([key]) => !key.startsWith("@_"))
    .map(([, child]) => xmlArray(child).map(xmlText).join(""))
    .join("");
}

function excelColumn(reference: string) {
  const letters = reference.match(/^[A-Z]+/i)?.[0] ?? "";
  return letters.split("").reduce((value, letter) => value * 26 + letter.toUpperCase().charCodeAt(0) - 64, 0);
}

function receivedDate(value: string) {
  const text = value.trim();
  if (!text) return new Date();
  const date = /^\d{4}-\d{2}-\d{2}/.test(text) ? new Date(`${text.slice(0, 10)}T12:00:00`) : new Date(text);
  if (Number.isNaN(date.getTime())) throw new Error("Date received must be a valid Excel date or YYYY-MM-DD value.");
  return date;
}

function isDateStyle(index: number, styles: XmlNode | undefined) {
  if (!styles) return false;
  const styleSheet = xmlObject(styles.styleSheet);
  const cellXfs = xmlObject(styleSheet?.cellXfs);
  const formats = xmlArray(cellXfs?.xf);
  const format = xmlObject(formats[index]);
  const formatId = Number(format?.["@_numFmtId"] ?? 0);
  if ((formatId >= 14 && formatId <= 22) || (formatId >= 27 && formatId <= 36) || (formatId >= 45 && formatId <= 47) || (formatId >= 50 && formatId <= 58)) return true;
  const numFmts = xmlObject(styleSheet?.numFmts);
  const customFormat = xmlArray(numFmts?.numFmt).find((item) => Number(xmlObject(item)?.["@_numFmtId"]) === formatId);
  const code = String(xmlObject(customFormat)?.["@_formatCode"] ?? "").toLowerCase();
  return /(^|[^a-z])[ymdh](\/|:|[^a-z]|$)/.test(code);
}

function cellValue(cell: XmlNode, sharedStrings: string[], styles: XmlNode | undefined) {
  const type = String(cell["@_t"] ?? "n");
  const raw = cell.v;
  if (type === "inlineStr") return xmlText(cell.is);
  if (type === "s") return sharedStrings[Number(xmlText(raw))] ?? "";
  if (type === "b") return xmlText(raw) === "1" ? "true" : "false";
  const value = xmlText(raw);
  if (type === "n" && value && isDateStyle(Number(cell["@_s"] ?? 0), styles)) {
    const serial = Number(value);
    if (Number.isFinite(serial)) return new Date(Math.round((serial - 25569) * 86400000)).toISOString();
  }
  return value;
}

export async function parseBulkRestock(buffer: Buffer): Promise<BulkRestockRow[]> {
  let extractedBytes = 0;
  let files: ReturnType<typeof unzipSync>;
  try {
    files = unzipSync(new Uint8Array(buffer), {
      filter: (file) => {
        extractedBytes += file.originalSize;
        if (file.originalSize > 10 * 1024 * 1024 || extractedBytes > 20 * 1024 * 1024) {
          throw new Error("The Excel workbook expands beyond the 20 MB safety limit.");
        }
        return file.name.endsWith(".xml") || file.name.endsWith(".rels");
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("safety limit")) throw error;
    throw new Error("The file is not a readable Excel .xlsx workbook.");
  }
  const readXml = (name: string) => {
    const content = files[name];
    if (!content) return undefined;
    return xmlParser.parse(strFromU8(content)) as XmlNode;
  };
  const workbook = readXml("xl/workbook.xml");
  const relationships = readXml("xl/_rels/workbook.xml.rels");
  const sheets = xmlObject(xmlObject(workbook?.workbook)?.sheets);
  const sheet = xmlArray(sheets?.sheet).find((item) => xmlObject(item)?.["@_name"] === "Restock");
  const sheetObject = xmlObject(sheet);
  if (!sheetObject) throw new Error('The workbook must contain a "Restock" worksheet. Download the template to get started.');
  const relationshipList = xmlObject(xmlObject(relationships?.Relationships));
  const relationship = xmlArray(relationshipList?.Relationship).find((item) => xmlObject(item)?.["@_Id"] === sheetObject["@_id"]);
  const target = String(xmlObject(relationship)?.["@_Target"] ?? "");
  const sheetPath = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
  const worksheet = readXml(sheetPath);
  const worksheetRoot = xmlObject(worksheet?.worksheet);
  if (!worksheetRoot) throw new Error('The "Restock" worksheet is invalid or missing.');

  const sharedRoot = readXml("xl/sharedStrings.xml");
  const sharedItems = xmlArray(xmlObject(sharedRoot?.sst)?.si);
  const sharedStrings = sharedItems.map(xmlText);
  const styles = readXml("xl/styles.xml");
  const dataRows = xmlArray(xmlObject(worksheetRoot.sheetData)?.row);
  const values = new Map<number, Record<number, string>>();
  for (const rawRow of dataRows) {
    const row = xmlObject(rawRow);
    if (!row) continue;
    const rowNumber = Number(row["@_r"] ?? 0);
    const record: Record<number, string> = {};
    for (const rawCell of xmlArray(row.c)) {
      const cell = xmlObject(rawCell);
      if (!cell) continue;
      record[excelColumn(String(cell["@_r"] ?? ""))] = cellValue(cell, sharedStrings, styles);
    }
    values.set(rowNumber, record);
  }
  const header = values.get(1) ?? {};
  BULK_RESTOCK_HEADERS.forEach((expected, index) => {
    if ((header[index + 1] ?? "").trim() !== expected) {
      throw new Error(`Column ${index + 1} must be "${expected}". Download a fresh template to avoid format errors.`);
    }
  });
  if (values.size > 501) throw new Error("A bulk upload can contain at most 500 restock rows.");

  const rows: BulkRestockRow[] = [];
  const errors: string[] = [];
  for (const [rowNumber, record] of [...values.entries()].sort(([a], [b]) => a - b)) {
    if (rowNumber === 1 || BULK_RESTOCK_HEADERS.every((_, index) => !(record[index + 1] ?? "").trim())) continue;
    try {
      const parsed = rowSchema.safeParse({
        sku: record[1] ?? "",
        quantity: record[3] ?? "",
        unitCost: record[4]?.trim() || undefined,
        supplier: record[5]?.trim() || undefined,
        reference: record[6]?.trim() || undefined,
        notes: record[7]?.trim() || undefined,
        receivedAt: receivedDate(record[8] ?? ""),
      });
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid row.");
      rows.push({ ...parsed.data, rowNumber });
    } catch (error) {
      errors.push(`Row ${rowNumber}: ${error instanceof Error ? error.message : "Invalid row."}`);
    }
  }
  if (errors.length) throw new Error(errors.slice(0, 8).join("\n"));
  if (!rows.length) throw new Error("The worksheet has no restock rows. Enter a quantity received for at least one product.");
  return rows;
}

function escapeXml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function columnName(index: number) {
  let name = "";
  while (index > 0) {
    index--;
    name = String.fromCharCode(65 + (index % 26)) + name;
    index = Math.floor(index / 26);
  }
  return name;
}

function worksheetXml(rows: string[][], columns: number[], freeze = false) {
  const rowXml = rows.map((row, rowIndex) => {
    const cells = row.map((value, columnIndex) => {
      if (value === "") return "";
      const reference = `${columnName(columnIndex + 1)}${rowIndex + 1}`;
      const style = rowIndex === 0 ? ' s="1"' : "";
      return `<c r="${reference}" t="inlineStr"${style}><is><t xml:space="preserve">${escapeXml(String(value))}</t></is></c>`;
    }).join("");
    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join("");
  const cols = columns.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0">${freeze ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ""}</sheetView></sheetViews>
  <cols>${cols}</cols><sheetData>${rowXml}</sheetData>
</worksheet>`;
}

export async function createBulkRestockWorkbook(
  products: Array<{ name: string; sku: string; stock: number; minimumStock: number }>,
) {
  const instructions = [
    ["StorePOS bulk restock guide", ""],
    ["1. Use the Restock sheet", "Enter received stock only for products listed in this workbook."],
    ["2. Required fields", "SKU and Quantity received are required. Quantity must be a positive whole number."],
    ["3. Optional details", "Cost per unit, Supplier, Reference, Notes and Date received are optional."],
    ["4. Dates", "Use an Excel date or YYYY-MM-DD. A blank date uses today's date."],
    ["5. Upload", "Save as .xlsx, return to Inventory, then choose Upload and restock."],
    ["6. Safety", "The entire upload is validated first. Invalid workbooks make no inventory changes."],
  ];
  const restockRows = [
    [...BULK_RESTOCK_HEADERS],
    ...products.map((product) => [product.sku, product.name, "", "", "", "", "", ""]),
  ];
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Instructions" sheetId="1" r:id="rId1"/><sheet name="Restock" sheetId="2" r:id="rId2"/></sheets>
</workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    "xl/styles.xml": strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts>
  <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF16825D"/><bgColor indexed="64"/></patternFill></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>
</styleSheet>`),
    "xl/worksheets/sheet1.xml": strToU8(worksheetXml(instructions, [24, 90])),
    "xl/worksheets/sheet2.xml": strToU8(worksheetXml(restockRows, [20, 32, 20, 16, 24, 20, 40, 18], true)),
  };
  return zipSync(files, { level: 6 });
}
