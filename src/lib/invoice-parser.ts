export type ParsedInvoiceItem = {
  productName: string;
  quantity: number;
  unitCost: number;
};

export type ParsedInvoice = {
  supplierName: string | null;
  invoiceDate: string | null; // ISO yyyy-mm-dd
  items: ParsedInvoiceItem[];
};

const DATE_PATTERNS = [
  /\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})\b/, // dd/mm/yyyy
  /\b(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})\b/, // yyyy-mm-dd
  /\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2})\b/, // dd/mm/yy
];

const SUPPLIER_KEYWORDS =
  /(proveedor|raz[oó]n social|se[ñn]or(?:es)?|empresa|comercio)\s*[:\-]\s*(.+)/i;

const IGNORE_LINE = /^(factura|recibo|invoice|nit|ruc|ci|c\.i\.|total|subtotal|iva|fecha)\b/i;

function parseNumber(raw: string): number {
  const cleaned = raw.replace(/[^\d.,]/g, "");
  const hasComma = cleaned.includes(",");
  const hasDot = cleaned.includes(".");

  let normalized = cleaned;
  if (hasComma && hasDot) {
    // El último separador es el decimal; el otro son miles.
    const lastComma = cleaned.lastIndexOf(",");
    const lastDot = cleaned.lastIndexOf(".");
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = cleaned.replace(/,/g, "");
    }
  } else if (hasComma) {
    normalized = cleaned.replace(",", ".");
  }

  const value = parseFloat(normalized);
  return Number.isFinite(value) ? value : 0;
}

function extractDate(text: string): string | null {
  for (const pattern of DATE_PATTERNS) {
    const match = text.match(pattern);
    if (!match) continue;

    let year: number, month: number, day: number;
    if (match[1].length === 4) {
      [, year, month, day] = match.map(Number) as unknown as number[];
    } else {
      [, day, month, year] = match.map(Number) as unknown as number[];
      if (year < 100) year += 2000;
    }

    if (month < 1 || month > 12 || day < 1 || day > 31) continue;

    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  return null;
}

function extractSupplier(lines: string[]): string | null {
  for (const line of lines) {
    const match = line.match(SUPPLIER_KEYWORDS);
    if (match?.[2]?.trim()) return match[2].trim();
  }

  const candidate = lines.find(
    (l) => l.trim().length > 3 && !IGNORE_LINE.test(l.trim()) && !/^\d+$/.test(l.trim())
  );
  return candidate?.trim() ?? null;
}

// Coincide con líneas tipo: "Descripción del producto   3   12.50   37.50"
const ITEM_LINE = /^(.+?)\s+(\d+(?:[.,]\d+)?)\s+([\d.,]+)\s+([\d.,]+)$/;
// Coincide con líneas tipo: "Descripción del producto   3   37.50" (sin precio unitario)
const ITEM_LINE_SHORT = /^(.+?)\s+(\d+(?:[.,]\d+)?)\s+([\d.,]+)$/;

function extractItems(lines: string[]): ParsedInvoiceItem[] {
  const items: ParsedInvoiceItem[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.length < 4 || IGNORE_LINE.test(line)) continue;

    const full = line.match(ITEM_LINE);
    if (full) {
      const [, description, qty, unitCost] = full;
      const quantity = parseNumber(qty);
      const cost = parseNumber(unitCost);
      if (quantity > 0 && description.trim().length > 1) {
        items.push({ productName: description.trim(), quantity, unitCost: cost });
      }
      continue;
    }

    const short = line.match(ITEM_LINE_SHORT);
    if (short) {
      const [, description, qty, subtotal] = short;
      const quantity = parseNumber(qty);
      const total = parseNumber(subtotal);
      if (quantity > 0 && description.trim().length > 1) {
        items.push({
          productName: description.trim(),
          quantity,
          unitCost: Number((total / quantity).toFixed(2)),
        });
      }
    }
  }

  return items;
}

export function parseInvoiceText(text: string): ParsedInvoice {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  return {
    supplierName: extractSupplier(lines),
    invoiceDate: extractDate(text),
    items: extractItems(lines),
  };
}
