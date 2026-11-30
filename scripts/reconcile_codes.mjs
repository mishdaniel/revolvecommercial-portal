// Reconcile properties.internal_code with the source incoming_listings.code.
//
// Properties promoted BEFORE the "reuse sheet code" fix (commit c581db23) got a
// generated A#### internal_code that doesn't match the code shown in the Approve
// queue. This script joins each property back to its source listing and reports
// (dry run) or fixes (--apply) any internal_code that differs from the listing's
// sheet code, skipping cases where the target code is already taken.
//
//   node scripts/reconcile_codes.mjs           # dry run (no writes)
//   node scripts/reconcile_codes.mjs --apply   # apply the updates
//
// Requires NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env.local.

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

// Minimal .env.local loader (avoid adding a dotenv dep).
for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const APPLY = process.argv.includes("--apply");
const db = createClient(url, key, { auth: { persistSession: false } });

const { data: props, error: pErr } = await db
  .from("properties")
  .select("id, internal_code, listing_id, address");
if (pErr) throw pErr;

// All internal_codes currently in use — a target is only free if nothing holds it.
const taken = new Set(props.map((p) => p.internal_code));

const listingIds = props.map((p) => p.listing_id).filter(Boolean);
const { data: listings, error: lErr } = await db
  .from("incoming_listings")
  .select("id, code, source_ref")
  .in("id", listingIds);
if (lErr) throw lErr;
const byId = new Map(listings.map((l) => [l.id, l]));

const mismatches = [];
const blocked = [];
for (const p of props) {
  if (!p.listing_id) continue; // manually/seeded property with no source row
  const l = byId.get(p.listing_id);
  const sheetCode = (l?.code ?? "").trim();
  if (!sheetCode) continue; // source has no code — nothing to match to
  if (p.internal_code === sheetCode) continue; // already correct
  // The target code must not already belong to a DIFFERENT property.
  if (taken.has(sheetCode)) {
    blocked.push({ ...p, sheetCode });
    continue;
  }
  mismatches.push({ ...p, sheetCode });
}

console.log(`Properties: ${props.length}  |  with source listing: ${listingIds.length}`);
console.log(`Mismatched & fixable: ${mismatches.length}  |  blocked (target code taken): ${blocked.length}\n`);

for (const m of mismatches) {
  console.log(`  ${m.internal_code}  ->  ${m.sheetCode}   ${m.address ?? ""}`);
}
if (blocked.length) {
  console.log(`\nBlocked (sheet code already used by another property — needs manual review):`);
  for (const b of blocked) console.log(`  ${b.internal_code}  (wants ${b.sheetCode})   ${b.address ?? ""}`);
}

if (!APPLY) {
  console.log(`\nDRY RUN — no changes written. Re-run with --apply to update.`);
  process.exit(0);
}

let ok = 0;
for (const m of mismatches) {
  const { error } = await db
    .from("properties")
    .update({ internal_code: m.sheetCode })
    .eq("id", m.id);
  if (error) {
    console.error(`  FAILED ${m.internal_code} -> ${m.sheetCode}: ${error.message}`);
  } else {
    ok++;
  }
}
console.log(`\nApplied ${ok}/${mismatches.length} updates.`);
