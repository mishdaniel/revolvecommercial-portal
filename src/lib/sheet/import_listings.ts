// ============================================================================
// Node port of scripts/import_properties.py — used by the nightly Trigger.dev
// sync (src/trigger/sync_listings.ts) so the sheet -> Supabase import runs in
// the cloud without a Python host.
//
// Reads the monthly "commercial live sale" curated picks sheet (link-shared on
// Google Drive, so a plain fetch works): one tab, header on row 2, columns
// Price · Income · Yield · Cashflow · Property Type · Region · Opportunities ·
// Code · Web · IM · Comments. Upserts into `incoming_listings` keyed on
// `source_url` (merge-duplicates) so re-syncing never undoes an approve/reject
// decision. `status` is intentionally NOT written — new rows fall back to the DB
// default ('pending'); existing rows keep their status.
//
// Each month is a NEW sheet (new DRIVE_FILE_ID). Kept in behavioural parity with
// the Python importer; if you change one, change the other.
// ============================================================================

import ExcelJS from "exceljs";
import { createAdminClient } from "@/lib/supabase/admin";
import { estimateCashflow } from "@/lib/format";

// (sheet tab name, short prefix used for synthetic source_urls). Only the clean
// "commercial live sale" tab is imported — "Sheet1" is a formula working copy.
const TABS: [string, string][] = [["commercial live sale", "live"]];
// Row 1 is the "<MONTH> <YEAR>" title; row 2 is the header; data starts row 3.
const HEADER_ROW = 2;

// Column indexes (1-based) from the header row.
const C_PRICE = 1,
  C_NETINC = 2,
  C_YIELD = 3,
  C_CASHFLOW = 4,
  C_ASSET = 5, // PROPERTY TYPE
  C_REGION = 6, // state (VIC/QLD/…)
  C_OPPORTUNITIES = 7,
  C_CODE = 8,
  C_WEB = 9,
  C_IM = 10,
  C_COMMENTS = 11;

// The current month's picks sheet (link-shared). A new file each month, so this
// is re-pointed via DRIVE_FILE_ID — this default is just the latest known.
export const DEFAULT_DRIVE_FILE_ID = "1DnRGvLffQzR2CoPPUKAo8gycWHCRGCBB";

type CellValue = ExcelJS.CellValue;

// Extract the display scalar from an ExcelJS cell value (string/number/Date), or
// null. Mirrors the Python `cell()` (data_only): trims strings, resolves formula
// results, hyperlink text and rich text to their plain text.
function scalar(v: CellValue): string | number | Date | null {
  if (v === null || v === undefined) return null;
  if (v instanceof Date) return v;
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const s = v.trim();
    return s || null;
  }
  if (typeof v === "object") {
    const o = v as unknown as Record<string, unknown>;
    if ("result" in o) return scalar(o.result as CellValue); // formula
    if ("text" in o) return scalar(o.text as CellValue); // hyperlink
    if ("richText" in o && Array.isArray(o.richText)) {
      const t = (o.richText as { text?: string }[]).map((r) => r.text ?? "").join("");
      return t.trim() || null;
    }
  }
  return null;
}

function cell(row: ExcelJS.Row, idx: number): string | number | Date | null {
  return scalar(row.getCell(idx).value);
}

function asNum(v: string | number | Date | null): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function text(v: string | number | Date | null): string | null {
  if (v === null) return null;
  if (v instanceof Date) return v.toISOString();
  return String(v);
}

// Resolve the best URL for a link cell. The "Link webpage"/"Link IM" columns are
// usually hyperlinks whose VISIBLE text is a listing title, with the real URL in
// the hyperlink target — so trust the displayed value only when it is itself a
// URL, otherwise fall back to the hyperlink target. Mirrors Python cell_url().
function cellUrl(cell: ExcelJS.Cell): string | null {
  if (!cell) return null;
  const v = cell.value as CellValue;
  const disp = scalar(v);
  if (typeof disp === "string" && /^https?:/i.test(disp.trim())) return disp.trim();
  let target: unknown = null;
  if (v && typeof v === "object" && "hyperlink" in (v as object)) {
    target = (v as { hyperlink?: unknown }).hyperlink;
  }
  if (!target && cell.hyperlink) target = cell.hyperlink;
  if (typeof target === "string" && /^https?:/i.test(target)) return target;
  return null;
}

// Extract a 4-digit AU postcode: the token after the state, else a trailing one.
function postcodeFromAddress(address: string | null): string | null {
  if (!address) return null;
  const tokens = address.toLowerCase().split(/[-\s,]+/).filter(Boolean);
  const states = new Set(["qld", "nsw", "vic", "sa", "wa", "tas", "act", "nt"]);
  for (let i = 0; i < tokens.length; i++) {
    if (states.has(tokens[i]) && i + 1 < tokens.length && /^\d{4}$/.test(tokens[i + 1])) {
      return tokens[i + 1];
    }
  }
  const last = tokens[tokens.length - 1];
  return last && /^\d{4}$/.test(last) ? last : null;
}

// Normalise the sheet DATE cell to an ISO date (yyyy-mm-dd). Usually free text
// combining an initials prefix (MD/TS) + a day-first date, e.g. "TS.18.06.26." →
// 2026-06-18. Unparseable cells return null. Mirrors Python parse_date().
function parseDate(v: string | number | Date | null): string | null {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "string") {
    const m = v.match(/(\d{1,2})[.\-/ ](\d{1,2})[.\-/ ](\d{2,4})/);
    if (m) {
      let [, d, mo, y] = m.map((x) => x) as unknown as [string, string, string, string];
      let day = parseInt(d, 10),
        month = parseInt(mo, 10),
        year = parseInt(y, 10);
      if (year < 100) year += 2000;
      // Validate (reject e.g. month 13 / day 32) — build in UTC to avoid TZ drift.
      if (month < 1 || month > 12 || day < 1 || day > 31) return null;
      const dt = new Date(Date.UTC(year, month - 1, day));
      if (dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) return null;
      return dt.toISOString().slice(0, 10);
    }
  }
  return null;
}

export interface IncomingRecord {
  source_url: string;
  source_ref: string;
  code: string;
  listing_date: string | null;
  client_name: string | null;
  comments: string | null;
  other_info: string | null;
  opportunities: string | null;
  property_type: string | null;
  address: string | null;
  suburb: string | null;
  state: string | null;
  price: number | null;
  is_poa: boolean;
  stated_yield: number | null;
  nla: null;
  web_url: string | null;
  net_income: number | null;
  cashflow: number | null;
  im_url: string | null;
  source_status: string | null;
  listing_month: string | null;
}

const MONTH_NAMES = ["january","february","march","april","may","june","july",
  "august","september","october","november","december"];

// Derive the month from the sheet's "<MONTH> <YEAR>" title (row 1/2), e.g.
// "SEPTEMBER 2026" -> { month: "2026-09", label: "September 2026" }.
function parseSheetMonth(ws: ExcelJS.Worksheet): { month: string | null; label: string | null } {
  for (let r = 1; r <= 2; r++) {
    const row = ws.getRow(r);
    for (let c = 1; c <= 12; c++) {
      const v = scalar(row.getCell(c).value);
      if (typeof v !== "string") continue;
      const m = v.trim().match(/([A-Za-z]{3,})\s+(\d{4})/);
      if (!m) continue;
      const idx = MONTH_NAMES.indexOf(m[1].toLowerCase());
      if (idx < 0) continue;
      const mm = String(idx + 1).padStart(2, "0");
      const label = `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()} ${m[2]}`;
      return { month: `${m[2]}-${mm}`, label };
    }
  }
  return { month: null, label: null };
}

/** Download the .xlsx from Google Drive and validate it's a real workbook. */
async function downloadWorkbook(fileId: string): Promise<ExcelJS.Workbook> {
  const url = `https://drive.google.com/uc?export=download&id=${fileId}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Drive download failed: HTTP ${res.status}`);
  const ab = await res.arrayBuffer();
  const bytes = new Uint8Array(ab);
  // Real .xlsx files are ZIP archives (magic "PK"). If Drive served an HTML page
  // (sharing changed / an interstitial), bail rather than importing garbage.
  if (ab.byteLength < 100_000 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error(
      `Download is not a valid .xlsx (${ab.byteLength} bytes) — Drive sharing may have changed.`,
    );
  }
  const wb = new ExcelJS.Workbook();
  // Cast around the @types/node generic-Buffer vs exceljs plain-Buffer mismatch.
  await wb.xlsx.load(Buffer.from(ab) as unknown as Parameters<typeof wb.xlsx.load>[0]);
  return wb;
}

/** Parse both tabs into upsert-ready records. Mirrors Python build_records(). */
export function buildRecords(wb: ExcelJS.Workbook): {
  records: IncomingRecord[];
  skipped: number;
  month: string | null;
  label: string | null;
} {
  const now = new Date().toISOString();
  const seenUrls = new Set<string>();
  const records: IncomingRecord[] = [];
  let skipped = 0;
  let month: string | null = null;
  let label: string | null = null;

  for (const [tab, prefix] of TABS) {
    const ws = wb.getWorksheet(tab);
    if (!ws) throw new Error(`Sheet tab not found: "${tab}"`);
    if (month === null) ({ month, label } = parseSheetMonth(ws));
    ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
      if (rowNumber <= HEADER_ROW) return;

      const codeVal = cell(row, C_CODE);
      const priceRaw = asNum(cell(row, C_PRICE));
      // A real pick has a code and a price. This skips the "<MONTH> <YEAR>"
      // title row and the stray "FOR MORE INFORMATION" row, which carry neither.
      if (codeVal === null || priceRaw === null) {
        skipped++;
        return;
      }
      const code = String(codeVal).trim();

      // This sheet carries no street address — REGION gives the state directly.
      const state = text(cell(row, C_REGION));

      const webUrl = cellUrl(row.getCell(C_WEB));
      // The IM column is free text ("NO IM", "IM FOR A3345…"), occasionally a
      // URL. Keep a real URL as im_url; keep a meaningful note in other_info.
      const imUrl = cellUrl(row.getCell(C_IM));
      const imText = text(cell(row, C_IM));
      const otherInfo =
        !imUrl && imText && imText.trim().toUpperCase() !== "NO IM" ? imText : null;

      // Stable, unique source_url for idempotent re-imports.
      let url = webUrl || null;
      const synthetic = `spreadsheet://${prefix}/${code}`;
      if (!url || seenUrls.has(url)) url = synthetic;
      if (seenUrls.has(url)) url = `${synthetic}#${records.length}`;
      seenUrls.add(url);

      const comments = text(cell(row, C_COMMENTS));
      const opportunities = text(cell(row, C_OPPORTUNITIES));
      const propertyType = text(cell(row, C_ASSET));
      const price = Math.round(priceRaw);
      const netIncome = asNum(cell(row, C_NETINC));
      // CASHFLOW is given on this sheet; fall back to the member-list estimate
      // (65% LVR, 6.6%) only if a row leaves it blank.
      const cashflow =
        asNum(cell(row, C_CASHFLOW)) ?? estimateCashflow(price, netIncome);

      records.push({
        source_url: url,
        source_ref: code,
        code,
        listing_date: null,
        client_name: null,
        comments,
        other_info: otherInfo,
        opportunities,
        property_type: propertyType,
        address: null,
        suburb: null,
        state,
        price,
        is_poa: false,
        stated_yield: asNum(cell(row, C_YIELD)),
        nla: null,
        web_url: webUrl,
        net_income: netIncome,
        cashflow,
        im_url: imUrl,
        source_status: null,
        listing_month: month,
      });
    });
  }
  return { records, skipped, month, label };
}

export interface SyncResult {
  parsed: number;
  skipped: number;
  upserted: number;
  bands: { A: number; B: number };
}

/**
 * Full sync: download the sheet, parse both tabs, upsert into incoming_listings
 * via the service-role client (chunked, merge-duplicates on source_url).
 */
export async function syncListingsFromDrive(opts?: {
  fileId?: string;
}): Promise<SyncResult> {
  const fileId = opts?.fileId || process.env.DRIVE_FILE_ID || DEFAULT_DRIVE_FILE_ID;
  const supabase = createAdminClient();
  if (!supabase) throw new Error("Service-role Supabase not configured");

  const wb = await downloadWorkbook(fileId);
  const { records, skipped, month, label } = buildRecords(wb);

  // Register the month -> sheet URL so the app can offer it as a filter and
  // (next to the PDF) tie everything for that month together. Best-effort.
  if (month) {
    await supabase.from("vip_months").upsert(
      {
        month,
        label: label ?? month,
        sheet_url: `https://docs.google.com/spreadsheets/d/${fileId}/edit`,
      },
      { onConflict: "month", ignoreDuplicates: false },
    );
  }

  // Don't clobber Property Type (asset_class) / Opportunities (description) with
  // an EMPTY sheet cell. The master sheet's OPPORTUNITIES + asset-class columns
  // are being backfilled; until they hold values, these fields are populated
  // from the "Picks of the Month" sheet (or admin edits), and an empty master
  // cell must not wipe them. A non-empty sheet value still overwrites. (Read the
  // existing values, then merge them into records where the sheet cell is empty.)
  const existing = new Map<string, { property_type: string | null; opportunities: string | null }>();
  for (let from = 0; ; from += 1000) {
    const { data } = await supabase
      .from("incoming_listings")
      .select("source_url, property_type, opportunities")
      .range(from, from + 999);
    for (const r of data ?? [])
      existing.set(r.source_url as string, {
        property_type: (r.property_type as string) ?? null,
        opportunities: (r.opportunities as string) ?? null,
      });
    if (!data || data.length < 1000) break;
  }
  for (const r of records) {
    const ex = existing.get(r.source_url);
    if (!ex) continue;
    if (!r.property_type && ex.property_type) r.property_type = ex.property_type;
    if (!r.opportunities && ex.opportunities) r.opportunities = ex.opportunities;
  }

  let upserted = 0;
  for (let i = 0; i < records.length; i += 500) {
    const chunk = records.slice(i, i + 500);
    // merge-duplicates on source_url; `status` isn't in the payload so a re-sync
    // preserves existing approve/reject decisions.
    const { error } = await supabase
      .from("incoming_listings")
      .upsert(chunk, { onConflict: "source_url", ignoreDuplicates: false });
    if (error) throw new Error(`Upsert failed at chunk ${i}: ${error.message}`);
    upserted += chunk.length;
  }

  const bands = {
    A: records.filter((r) => r.code.toUpperCase().startsWith("A")).length,
    B: records.filter((r) => r.code.toUpperCase().startsWith("B")).length,
  };
  return { parsed: records.length, skipped, upserted, bands };
}
