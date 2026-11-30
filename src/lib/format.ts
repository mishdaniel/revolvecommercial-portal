// ============================================================================
// Formatters — ported verbatim from the prototype.
// ============================================================================

export const fmt0 = (n: number | null | undefined): string =>
  new Intl.NumberFormat("en-AU", { maximumFractionDigits: 0 }).format(n || 0);

export const fmtCurrency = (n: number | null | undefined): string =>
  "$" +
  new Intl.NumberFormat("en-AU", { maximumFractionDigits: 0 }).format(
    Math.round(n || 0),
  );

export const fmtPct = (n: number | null | undefined, d = 2): string =>
  ((n || 0) * 100).toFixed(d) + "%";

// Currency with the minus sign OUTSIDE the $, e.g. -$10,933 (Intl would give
// "$-10,933"). Used for the VIP cashflow column to match Mish's sheet.
export const fmtSignedCurrency = (n: number | null | undefined): string => {
  const v = Math.round(n || 0);
  return (v < 0 ? "-$" : "$") +
    new Intl.NumberFormat("en-AU", { maximumFractionDigits: 0 }).format(Math.abs(v));
};

// Indicative annual pre-tax cashflow shown on the member VIP list. Matches the
// assumptions in Mish's "Picks of the Month" sheet — 65% LVR, interest-only at
// 6.6% — reverse-engineered to reproduce the sheet exactly (e.g. price $1.7M,
// income $100k → $27,070; price $1.401M, income $49,170 → -$10,933):
//   cashflow = net income − (price × 65% × 6.6%)
export const VIP_LVR = 0.65;
export const VIP_INTEREST = 0.066;
export const estimateCashflow = (
  price: number | null | undefined,
  income: number | null | undefined,
): number => Math.round((income || 0) - (price || 0) * VIP_LVR * VIP_INTEREST);

// Format an ISO date (or any Date-parseable string) as e.g. "17 Jun 2026".
// Returns "—" for empty/unparseable input.
export const fmtDate = (s: string | null | undefined): string => {
  if (!s) return "—";
  const d = new Date(s.length <= 10 ? `${s}T00:00:00` : s);
  if (Number.isNaN(d.getTime())) return s;
  return new Intl.DateTimeFormat("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
};

// Format a 'YYYY-MM' VIP-list month as e.g. "July 2026". Falls back to the raw
// value if it isn't in the expected shape.
export const fmtMonth = (m: string | null | undefined): string => {
  if (!m || !/^\d{4}-\d{2}$/.test(m)) return m ?? "—";
  const [y, mo] = m.split("-").map(Number);
  return new Intl.DateTimeFormat("en-AU", { month: "long", year: "numeric" }).format(
    new Date(y, mo - 1, 1),
  );
};

// Only reliable street suffixes — ambiguous landscape words (glen, ridge, grove,
// gardens, rise, …) are excluded because suburbs are commonly named with them.
// Kept in sync with STREET_TYPES in scripts/import_properties.py.
const STREET_TYPES = new Set([
  "street", "st", "road", "rd", "avenue", "ave", "av", "drive", "dr", "lane",
  "ln", "court", "ct", "parade", "pde", "highway", "hwy", "place", "pl",
  "terrace", "tce", "way", "close", "cl", "crescent", "cres", "boulevard",
  "blvd", "esplanade", "esp", "circuit", "cct",
]);
const UNIT_WORDS = new Set([
  "unit", "lot", "shop", "suite", "level", "apartment", "apt", "villa", "site",
  "cnr", "corner", "u", "tenancy", "ten", "factory", "warehouse",
]);
const STATE_SET = new Set(["QLD", "NSW", "VIC", "SA", "WA", "TAS", "ACT", "NT"]);

/**
 * Derive a suburb name from an address when the parsed `suburb` is missing —
 * e.g. "14-laurel-street-toowoomba-city-qld-4350" → "Toowoomba City". The suburb
 * sits between the street suffix (or the leading unit/number run) and the state
 * token. Mirrors parse_address() in scripts/import_properties.py so re-imported
 * and legacy rows display consistently.
 */
export const suburbFromAddress = (
  address: string | null | undefined,
): string | null => {
  if (!address) return null;
  const tokens = address.toLowerCase().split(/[-\s,]+/).filter(Boolean);
  let stateI = -1;
  for (let i = 0; i < tokens.length; i++) {
    if (STATE_SET.has(tokens[i].toUpperCase())) {
      stateI = i;
      break;
    }
  }
  // Suburb ends at the state token, or (no state) before a trailing postcode.
  let end = stateI >= 0 ? stateI : tokens.length;
  if (stateI < 0 && tokens.length && /^\d{4}$/.test(tokens[tokens.length - 1])) {
    end -= 1;
  }
  if (end <= 0) return null;

  let firstStreet = -1;
  for (let i = 0; i < end; i++) {
    if (STREET_TYPES.has(tokens[i])) {
      firstStreet = i;
      break;
    }
  }
  let start: number;
  if (firstStreet >= 0) {
    start = firstStreet + 1;
  } else if (stateI >= 0) {
    start = 0;
    while (start < end && (UNIT_WORDS.has(tokens[start]) || /\d/.test(tokens[start]))) {
      start++;
    }
  } else {
    return null; // no street suffix and no state — can't locate the suburb
  }
  const sub = tokens.slice(start, end);
  if (!sub.length) return null;
  return sub.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
};

/** Derive the state from an address, e.g. "…-oxley-qld-4075" → "QLD". */
export const stateFromAddress = (
  address: string | null | undefined,
): string | null => {
  if (!address) return null;
  for (const t of address.split(/[-\s,]+/).filter(Boolean)) {
    const up = t.toUpperCase();
    if (STATE_SET.has(up)) return up;
  }
  return null;
};

/**
 * The location line for a property — "Oxley, QLD".
 *
 * Many sheet-imported rows have no parsed `suburb`/`state` (the address is a raw
 * slug like "198-200-douglas-street-oxley-qld-4075"), which used to render as a
 * bare ", ". Fall back to deriving both from the address; if neither can be
 * parsed, show the raw address rather than punctuation, and only "—" if there's
 * nothing at all.
 */
export const propertyLocation = (p: {
  suburb?: string | null;
  state?: string | null;
  address?: string | null;
}): string => {
  const suburb = p.suburb?.trim() || suburbFromAddress(p.address);
  const state = p.state?.trim()?.toUpperCase() || stateFromAddress(p.address);
  const line = [suburb, state].filter(Boolean).join(", ");
  if (line) return line;
  return p.address?.trim() || "—";
};
