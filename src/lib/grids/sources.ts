/**
 * Readers for the original-format rate cards in ./raters. Nothing here is
 * pre-normalised: XLSX cells are read with their addresses and PDF text is read
 * with its page coordinates so every lookup can be cited.
 */
import fs from "fs";
import path from "path";
import * as XLSX from "xlsx";

export const RATERS_DIR = process.env.RATERS_DIR ?? path.join(process.cwd(), "raters");

export function raterPath(rel: string) {
  return path.join(RATERS_DIR, rel);
}

// ---------- XLSX ----------

export interface Sheet {
  name: string;
  ws: XLSX.WorkSheet;
  /** Cached value of a cell (formulas resolved to their saved result). */
  v(addr: string): unknown;
  /** Text value, trimmed. */
  s(addr: string): string;
  /** Last used row (1-based). */
  maxRow: number;
  /** Whether a row (1-based) is hidden in the workbook (e.g. by a saved filter). */
  hidden(row: number): boolean;
}

const wbCache = new Map<string, XLSX.WorkBook>();

export function loadWorkbook(rel: string): XLSX.WorkBook {
  let wb = wbCache.get(rel);
  if (!wb) {
    const buf = fs.readFileSync(raterPath(rel));
    wb = XLSX.read(buf, { type: "buffer", cellStyles: true, cellFormula: false });
    wbCache.set(rel, wb);
  }
  return wb;
}

export function sheet(rel: string, name: string): Sheet {
  const wb = loadWorkbook(rel);
  const ws = wb.Sheets[name];
  if (!ws) throw new Error(`Sheet "${name}" not found in ${rel}`);
  const range = XLSX.utils.decode_range(ws["!ref"] ?? "A1");
  const rows = (ws["!rows"] ?? []) as ({ hidden?: boolean } | undefined)[];
  return {
    name,
    ws,
    v: (addr) => ws[addr]?.v,
    s: (addr) => String(ws[addr]?.v ?? "").trim(),
    maxRow: range.e.r + 1,
    hidden: (row) => Boolean(rows[row - 1]?.hidden),
  };
}

export const col = (c: number) => XLSX.utils.encode_col(c); // 0-based → "A"
export const colIndex = (letters: string) => XLSX.utils.decode_col(letters);

// ---------- PDF ----------

export interface PdfItem {
  page: number;
  x: number;
  y: number;
  str: string;
}

const pdfCache = new Map<string, PdfItem[]>();

export async function loadPdfText(rel: string): Promise<PdfItem[]> {
  const hit = pdfCache.get(rel);
  if (hit) return hit;
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const data = new Uint8Array(fs.readFileSync(raterPath(rel)));
  const doc = await pdfjs.getDocument({ data, useSystemFonts: true, disableFontFace: true, verbosity: 0 }).promise;
  const items: PdfItem[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    for (const it of tc.items as { str: string; transform: number[] }[]) {
      if (!it.str || !it.str.trim()) continue;
      items.push({ page: p, x: Math.round(it.transform[4]), y: Math.round(it.transform[5]), str: it.str });
    }
  }
  pdfCache.set(rel, items);
  return items;
}

/** Group PDF items into visual lines (same page, y within tolerance), left→right. */
export function pdfLines(items: PdfItem[], tol = 3) {
  const lines: { page: number; y: number; items: PdfItem[] }[] = [];
  for (const it of [...items].sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x)) {
    const last = lines[lines.length - 1];
    if (last && last.page === it.page && Math.abs(last.y - it.y) <= tol) last.items.push(it);
    else lines.push({ page: it.page, y: it.y, items: [it] });
  }
  for (const l of lines) l.items.sort((a, b) => a.x - b.x);
  return lines;
}
