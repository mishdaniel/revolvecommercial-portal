// ============================================================================
// Normalised listing record + parse helpers. Automated scraping was removed
// (ReadmeV2 — data now comes from the spreadsheet import); this type and the
// parsers below are still used by the manual Open Graph URL importer.
// ============================================================================

import type { Photo } from "@/lib/types";

/** One normalised listing record (maps onto incoming_listings columns). */
export interface ScrapedListing {
  source: string; // 'realcommercial' | 'commercialrealestate'
  source_url: string;
  source_ref: string | null;
  address: string | null;
  suburb: string | null;
  state: string | null;
  postcode: string | null;
  title: string | null;
  description: string | null;
  price: number | null;
  is_poa: boolean;
  stated_yield: number | null;
  asset_class: string | null;
  asset_subtypes: string[] | null;
  nla: number | null;
  land_area: number | null;
  photos: Photo[];
  im_url: string | null;
  agent_name: string | null;
  agent_email: string | null;
  agent_phone: string | null;
  date_listed: string | null;
  raw_payload: unknown;
}


/** Parse "$2,850,000" / "POA" / "Offers over $1.2M" into a number or null. */
export function parsePrice(raw: string | null | undefined): {
  price: number | null;
  is_poa: boolean;
} {
  if (!raw) return { price: null, is_poa: true };
  if (
    /poa|price on application|contact agent|offers/i.test(raw) &&
    !/\d/.test(raw)
  ) {
    return { price: null, is_poa: true };
  }
  const m = raw.replace(/,/g, "").match(/\$?\s*([\d.]+)\s*(m|million|k)?/i);
  if (!m) return { price: null, is_poa: true };
  let n = parseFloat(m[1]);
  const unit = (m[2] ?? "").toLowerCase();
  if (unit.startsWith("m")) n *= 1_000_000;
  else if (unit === "k") n *= 1_000;
  return { price: Number.isFinite(n) ? Math.round(n) : null, is_poa: false };
}

/** Parse "6.23%" / "6.23 %" into a fraction (0.0623). */
export function parseYield(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const m = raw.match(/([\d.]+)\s*%/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  return Number.isFinite(n) ? n / 100 : null;
}

/** Pull suburb/state/postcode out of a full AU address string. */
export function parseAddress(address: string | null): {
  suburb: string | null;
  state: string | null;
  postcode: string | null;
} {
  if (!address) return { suburb: null, state: null, postcode: null };
  // Handles both "Suburb STATE 4000" and "Suburb, STATE 4000" (RealCommercial's
  // SERP renders the locality line with a comma before the state).
  const m = address.match(
    /([A-Za-z][A-Za-z .'\-]*?)\s*,?\s*(QLD|NSW|VIC|SA|WA|TAS|ACT|NT)\s+(\d{4})\b/i,
  );
  if (!m) return { suburb: null, state: null, postcode: null };
  return { suburb: m[1].trim(), state: m[2].toUpperCase(), postcode: m[3] };
}
