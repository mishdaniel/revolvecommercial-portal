// ============================================================================
// Data repository — the single access point for the UI and API routes.
//
// Every function works in two modes:
//   • DEMO MODE (no Supabase configured): reads/writes the in-memory store.
//   • LIVE MODE (Supabase configured): reads/writes Postgres via the server client.
//
// Pages and API routes never touch Supabase or the demo store directly — they
// go through these functions, so flipping modes is purely an env-var change.
// ============================================================================

import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { suburbFromAddress, estimateCashflow } from "@/lib/format";
import { demoStore } from "./store";
import { redactLocation } from "@/lib/redact";
import { SEED_PROPERTIES } from "./seed";
import type {
  Property,
  IncomingListing,
  DecisionRecord,
  Decision,
  VipPublication,
  PropertyReport,
} from "@/lib/types";

export function isDemoMode(): boolean {
  return !isSupabaseConfigured();
}

// ---------------------------------------------------------------------------
// Properties (VIP Picks)
// ---------------------------------------------------------------------------
// The admin VIP Picks page reads the curated `properties` pool — rows enter it
// only by manual approval in the Approve queue (incoming_listings → approve →
// promoteToProperty). This is the "Approved" stage: what members actually see is
// the subset *published* to a month via vip_publications (getPublishedVipList).
/**
 * Attach each property's source-listing Opportunities (from incoming_listings)
 * so it can be shown in the member "Opportunities" column. Members/staff have no
 * RLS read access to `incoming_listings`, so we fetch it with the service-role
 * client (bypasses RLS, server-only) keyed by listing_id. If the service-role key
 * isn't configured (demo/local), it stays null. The value is attached to
 * `Property.description` (the field the member views read).
 */
async function withListingDescriptions(props: Property[]): Promise<Property[]> {
  const listingIds = props
    .map((p) => p.listing_id)
    .filter((id): id is string => Boolean(id));
  if (listingIds.length === 0) return props;
  const admin = await import("@/lib/supabase/admin").then((m) =>
    m.createAdminClient(),
  );
  if (!admin) return props;
  // web_url is the real listing page. `properties` only carries im_url (the
  // Information Memorandum), so the listing link has to come from here or the
  // member is shown a Drive file labelled "source listing".
  const { data: listings } = await admin
    .from("incoming_listings")
    .select("id, opportunities, web_url, source_url")
    .in("id", listingIds);
  type Row = {
    id: string;
    opportunities: string | null;
    web_url: string | null;
    source_url: string | null;
  };
  const byId = new Map((listings ?? []).map((l: Row) => [l.id, l]));
  return props.map((p) => {
    const l = p.listing_id ? byId.get(p.listing_id) : undefined;
    const link = l?.web_url || l?.source_url || null;
    return {
      ...p,
      description: l?.opportunities ?? null,
      // Synthetic source_urls from the importer aren't real pages.
      source_url: link && /^https?:\/\//i.test(link) ? link : null,
    };
  });
}

export async function getProperties(): Promise<Property[]> {
  if (isDemoMode()) {
    const store = demoStore();
    return store.properties.map((p) => ({
      ...p,
      description:
        store.incoming.find((l) => l.id === p.listing_id)?.opportunities ?? null,
    }));
  }

  const supabase = createClient()!;
  const { data, error } = await supabase
    .from("properties")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return withListingDescriptions((data ?? []) as Property[]);
}

export async function getPropertyByCode(code: string): Promise<Property | null> {
  if (isDemoMode()) {
    const p = demoStore().properties.find((x) => x.internal_code === code);
    if (!p) return null;
    return {
      ...p,
      description:
        demoStore().incoming.find((l) => l.id === p.listing_id)?.opportunities ?? null,
    };
  }
  const supabase = createClient()!;
  const { data } = await supabase
    .from("properties")
    .select("*")
    .eq("internal_code", code)
    .maybeSingle();
  if (!data) return null;
  // Attach the source listing's Opportunities (same as the list view).
  const [withOpp] = await withListingDescriptions([data as Property]);
  return withOpp ?? (data as Property);
}

/**
 * Edit the editorial fields on a property shown to VIP members — the Opportunity
 * blurb (`summary`) and the asset type. These aren't in the master sheet, so
 * they're written by the admin after approval. Manager-only (enforced by the route).
 */
export async function updateProperty(
  code: string,
  fields: { summary?: string | null; asset_class?: string | null },
): Promise<Property | null> {
  const patch: Record<string, string | null> = {};
  if (fields.summary !== undefined) patch.summary = fields.summary;
  if (fields.asset_class !== undefined) patch.asset_class = fields.asset_class;
  if (Object.keys(patch).length === 0) return null;

  if (isDemoMode()) {
    const p = demoStore().properties.find((x) => x.internal_code === code);
    if (!p) return null;
    Object.assign(p, patch);
    return p;
  }
  const supabase = createClient()!;
  const { data, error } = await supabase
    .from("properties")
    .update(patch)
    .eq("internal_code", code)
    .select("*")
    .single();
  if (error) throw error;
  return data as Property;
}

export async function toggleConfirm(
  code: string,
  userId?: string,
): Promise<Property | null> {
  if (isDemoMode()) {
    const store = demoStore();
    const p = store.properties.find((x) => x.internal_code === code);
    if (!p) return null;
    p.confirmed = !p.confirmed;
    p.confirmed_at = p.confirmed ? new Date().toISOString() : null;
    return p;
  }
  const supabase = createClient()!;
  const current = await getPropertyByCode(code);
  if (!current) return null;
  const next = !current.confirmed;
  const { data, error } = await supabase
    .from("properties")
    .update({
      confirmed: next,
      confirmed_by: next ? userId ?? null : null,
      confirmed_at: next ? new Date().toISOString() : null,
    })
    .eq("internal_code", code)
    .select("*")
    .single();
  if (error) throw error;
  await writeAudit("property", (data as Property).id, next ? "confirmed" : "unconfirmed", userId);
  return data as Property;
}

// ---------------------------------------------------------------------------
// Incoming listings (Approve queue)
// ---------------------------------------------------------------------------
export type ListingStatus = "pending" | "approved" | "rejected";

export interface IncomingPage {
  rows: IncomingListing[];
  total: number; // total rows in the selected status (after search filters)
  counts: { pending: number; approved: number; rejected: number };
}

/**
 * Search filters for the Approve queue (meeting 2026-06-28 follow-up): by code,
 * by listing-date range, by raw sheet status, and by suburb/town & state. All
 * are combined with AND so they progressively narrow the queue; the per-status
 * counts reflect the same filters so the tab badges stay honest.
 */
export interface ListingFilters {
  code?: string; // matches code / source_ref (partial)
  place?: string; // suburb / town / state (matches suburb, state, address)
  sourceStatus?: string; // raw sheet status (VIP, ASKING, …)
  dateFrom?: string; // ISO yyyy-mm-dd, inclusive
  dateTo?: string; // ISO yyyy-mm-dd, inclusive
  month?: string; // listing_month ('YYYY-MM') — the month the property belongs to
}

function hasFilters(f?: ListingFilters): boolean {
  return Boolean(
    f &&
      (f.code || f.place || f.sourceStatus || f.dateFrom || f.dateTo || f.month),
  );
}

// Strip characters that would break PostgREST's .or()/.ilike() filter grammar
// (commas and parentheses are separators) before wrapping the term as a LIKE.
function likeTerm(raw: string): string {
  const cleaned = raw.replace(/[,()*]/g, " ").trim();
  return `%${cleaned}%`;
}

// Apply the search filters to a Supabase query builder for incoming_listings.
// Used for both the page query and the per-status count queries so they agree.
function applyListingFilters<T>(query: T, f?: ListingFilters): T {
  if (!f) return query;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let q = query as any;
  if (f.code?.trim()) {
    const t = likeTerm(f.code);
    q = q.or(`code.ilike.${t},source_ref.ilike.${t}`);
  }
  if (f.place?.trim()) {
    const t = likeTerm(f.place);
    q = q.or(`suburb.ilike.${t},state.ilike.${t},address.ilike.${t}`);
  }
  if (f.sourceStatus?.trim()) {
    q = q.ilike("source_status", likeTerm(f.sourceStatus));
  }
  if (f.month?.trim()) q = q.eq("listing_month", f.month.trim());
  if (f.dateFrom?.trim()) q = q.gte("listing_date", f.dateFrom.trim());
  if (f.dateTo?.trim()) q = q.lte("listing_date", f.dateTo.trim());
  return q as T;
}

// Demo-mode equivalent of applyListingFilters — same semantics, in memory.
function matchesFilters(l: IncomingListing, f?: ListingFilters): boolean {
  if (!f) return true;
  const has = (hay: string | null | undefined, needle: string) =>
    (hay ?? "").toLowerCase().includes(needle.toLowerCase());
  if (f.code?.trim()) {
    const t = f.code.trim();
    if (!has(l.code, t) && !has(l.source_ref, t)) return false;
  }
  if (f.place?.trim()) {
    const t = f.place.trim();
    if (!has(l.suburb, t) && !has(l.state, t) && !has(l.address, t)) return false;
  }
  if (f.sourceStatus?.trim() && !has(l.source_status, f.sourceStatus.trim())) {
    return false;
  }
  if (f.month?.trim() && l.listing_month !== f.month.trim()) return false;
  if (f.dateFrom?.trim() && (!l.listing_date || l.listing_date < f.dateFrom.trim())) {
    return false;
  }
  if (f.dateTo?.trim() && (!l.listing_date || l.listing_date > f.dateTo.trim())) {
    return false;
  }
  return true;
}

/**
 * One page of the approval queue, filtered by status (brief 4.3 / 8) and the
 * optional search filters. Paginates at 50/page via .range(); returns per-status
 * totals (search-filtered) so the tabs and stat cards stay accurate regardless
 * of which page is shown.
 */
export async function getIncomingListings(opts?: {
  status?: ListingStatus;
  page?: number;
  pageSize?: number;
  filters?: ListingFilters;
}): Promise<IncomingPage> {
  const status = opts?.status ?? "pending";
  const page = Math.max(1, opts?.page ?? 1);
  const pageSize = opts?.pageSize ?? 50;
  const from = (page - 1) * pageSize;
  const filters = hasFilters(opts?.filters) ? opts?.filters : undefined;

  if (isDemoMode()) {
    const all = demoStore().incoming.filter((l) => matchesFilters(l, filters));
    const counts = {
      pending: all.filter((l) => l.status === "pending").length,
      approved: all.filter((l) => l.status === "approved").length,
      rejected: all.filter((l) => l.status === "rejected").length,
    };
    const filtered = all.filter((l) => l.status === status);
    return {
      rows: filtered.slice(from, from + pageSize),
      total: filtered.length,
      counts,
    };
  }

  const supabase = createClient()!;
  const countFor = async (s: ListingStatus) =>
    (
      await applyListingFilters(
        supabase
          .from("incoming_listings")
          .select("*", { count: "exact", head: true })
          .eq("status", s),
        filters,
      )
    ).count ?? 0;

  const [pending, approved, rejected, { data, error }] = await Promise.all([
    countFor("pending"),
    countFor("approved"),
    countFor("rejected"),
    applyListingFilters(
      supabase
        .from("incoming_listings")
        .select("*")
        // Most-recent listing first. The bulk sheet import stamps every row with
        // the same scraped_at, so order by the sheet's own date (newest first,
        // undated last) with the code as a stable tiebreaker — this surfaces the
        // active, status-bearing listings (VIP/ASKING/…) instead of burying them.
        .eq("status", status)
        .order("listing_date", { ascending: false, nullsFirst: false })
        .order("code", { ascending: false, nullsFirst: false }),
      filters,
    ).range(from, from + pageSize - 1),
  ]);
  if (error) throw error;

  const counts = { pending, approved, rejected };
  return {
    rows: (data ?? []) as IncomingListing[],
    total: counts[status],
    counts,
  };
}

export async function getPendingCount(): Promise<number> {
  if (isDemoMode()) {
    return demoStore().incoming.filter((l) => l.status === "pending").length;
  }
  const supabase = createClient()!;
  const { count } = await supabase
    .from("incoming_listings")
    .select("*", { count: "exact", head: true })
    .eq("status", "pending");
  return count ?? 0;
}

/**
 * Record a decision on a listing. Mandatory `reason` (enforced by callers too).
 * Approving promotes the listing to a property; rejecting files it with reason.
 * Both paths log an outcome row for confidence tracking and an audit row.
 */
export async function decideOnListing(
  listingId: string,
  decision: Decision,
  reason?: string,
  userId?: string,
): Promise<void> {
  // Approval no longer requires a reason (meeting 2026-10-20) — listings are
  // added by hand and approved with a single click. Keep a short default so the
  // decision history row is never blank.
  const reasonText = reason?.trim() || "Approved via portal";

  if (isDemoMode()) {
    const store = demoStore();
    const listing = store.incoming.find((l) => l.id === listingId);
    if (!listing) return;
    listing.status = decision;
    listing.decision = { reason: reasonText, decidedAt: "just now", decision };

    store.decisions.unshift({
      id: listing.id,
      listing_id: listing.id,
      suburb: listing.suburb,
      asset_class: listing.property_type ?? null,
      type: listing.property_type ?? undefined,
      price: listing.price,
      yield: listing.stated_yield,
      decision,
      decided_at: "just now",
      reason: reasonText,
    });
    store.decisions = store.decisions.slice(0, 50);

    if (decision === "approved") promoteToPropertyDemo(listing);
    return;
  }

  const supabase = createClient()!;

  // 1. Flip the listing status.
  const { data: listing, error: upErr } = await supabase
    .from("incoming_listings")
    .update({ status: decision })
    .eq("id", listingId)
    .select("*")
    .single();
  if (upErr) throw upErr;

  // 2. Record the decision (approve/reject + reason) as history.
  await supabase.from("decisions").insert({
    listing_id: listingId,
    user_id: userId ?? null,
    decision,
    reason: reasonText,
  });

  // 3. Promote approved listings into the VIP pool.
  if (decision === "approved") {
    await promoteToProperty(listing as IncomingListing, userId);
  }

  await writeAudit("listing", listingId, decision, userId, { reason: reasonText });
}

/**
 * Edit the user-maintained fields on an incoming listing — the client name,
 * comments and other info captured in the Approve queue drill-down. Only the
 * keys provided are written (undefined = leave unchanged; null = clear).
 */
export async function updateListing(
  listingId: string,
  fields: {
    client_name?: string | null;
    comments?: string | null;
    other_info?: string | null;
  },
): Promise<IncomingListing | null> {
  const patch: Record<string, string | null> = {};
  if (fields.client_name !== undefined) patch.client_name = fields.client_name;
  if (fields.comments !== undefined) patch.comments = fields.comments;
  if (fields.other_info !== undefined) patch.other_info = fields.other_info;
  if (Object.keys(patch).length === 0) return null;

  if (isDemoMode()) {
    const l = demoStore().incoming.find((x) => x.id === listingId);
    if (!l) return null;
    Object.assign(l, patch);
    return l;
  }

  const supabase = createClient()!;
  const { data, error } = await supabase
    .from("incoming_listings")
    .update(patch)
    .eq("id", listingId)
    .select("*")
    .single();
  if (error) throw error;
  return data as IncomingListing;
}

/**
 * Add a listing manually from the admin UI — now the ONLY intake path (the sheet
 * sync was retired 2026-10-20). Manually-added listings are APPROVED automatically
 * (meeting 2026-10-20): the row lands in the Approve queue as `approved` and is
 * promoted straight into the VIP pool. Every listing carries a `listing_month`
 * (defaulting to the current month) so the queue, VIP Picks and the member list
 * can be filtered by month (September / October / …); the month is registered in
 * `vip_months` so it shows up as a filter tab.
 */
export interface ManualListingInput {
  code?: string | null;
  address?: string | null;
  suburb?: string | null;
  state?: string | null;
  price?: number | null;
  stated_yield?: number | null; // decimal (0.06), not percent
  net_income?: number | null;
  asset_class?: string | null;
  source_status?: string | null;
  web_url?: string | null;
  im_url?: string | null;
  client_name?: string | null;
  opportunities?: string | null;
  listing_month?: string | null; // 'YYYY-MM'; defaults to the current month
}

// 'YYYY-MM' for the current month, used when a manual add doesn't specify one.
function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

// Pretty label for a 'YYYY-MM' month, e.g. '2026-10' → 'October 2026'.
function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return month;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-AU", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Register a month in vip_months if it isn't there yet (never clobbers an
 *  existing row's sheet/PDF). Best-effort — never blocks the add. */
async function registerMonthIfNew(month: string): Promise<void> {
  if (isDemoMode()) return;
  const supabase = createClient()!;
  await supabase
    .from("vip_months")
    .upsert(
      { month, label: monthLabel(month) },
      { onConflict: "month", ignoreDuplicates: true },
    );
}

export async function addManualListing(
  input: ManualListingInput,
  userId?: string,
): Promise<IncomingListing> {
  const now = new Date().toISOString();
  const clean = (s?: string | null) => (s && s.trim() ? s.trim() : null);
  const code = clean(input.code);
  const address = clean(input.address);
  const suburb = clean(input.suburb) ?? (address ? suburbFromAddress(address) : null);
  const price = input.price != null && !Number.isNaN(input.price) ? Math.round(input.price) : null;
  const listing_month = clean(input.listing_month) ?? currentMonth();

  // Derive whichever of yield / net income wasn't supplied (if price is known).
  let stated_yield = input.stated_yield ?? null;
  let net_income = input.net_income ?? null;
  if (stated_yield == null && net_income != null && price) stated_yield = net_income / price;
  if (net_income == null && stated_yield != null && price) net_income = Math.round(price * stated_yield);

  // Unique source_url so the manual entry never collides with the unique index.
  const source_url = `manual://${code ?? "listing"}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  // Added by hand → approved on the spot (no separate review step).
  const base = {
    source_url,
    source_ref: code,
    code,
    listing_date: now.slice(0, 10),
    listing_month,
    client_name: clean(input.client_name),
    comments: null,
    other_info: null,
    opportunities: clean(input.opportunities),
    property_type: clean(input.asset_class),
    address,
    suburb,
    state: clean(input.state)?.toUpperCase() ?? null,
    price,
    is_poa: price == null,
    stated_yield,
    nla: null,
    web_url: clean(input.web_url),
    net_income,
    cashflow: price == null ? null : estimateCashflow(price, net_income),
    im_url: clean(input.im_url),
    source_status: clean(input.source_status),
    status: "approved" as const,
  };

  if (isDemoMode()) {
    const store = demoStore();
    const record = {
      id: `MAN-${store.incoming.length + 1}`,
      ...base,
      foundAt: "just now",
      decision: { reason: "Added manually", decidedAt: "just now", decision: "approved" as const },
    } as IncomingListing;
    store.incoming.unshift(record);
    promoteToPropertyDemo(record);
    return record;
  }

  const supabase = createClient()!;
  const { data, error } = await supabase
    .from("incoming_listings")
    .insert(base)
    .select("*")
    .single();
  if (error) throw error;

  const listing = data as IncomingListing;
  // Register the month (for the filter tabs) and promote straight into the pool.
  await registerMonthIfNew(listing_month);
  await promoteToProperty(listing, userId);
  await writeAudit("listing", listing.id, "manual_add_approved", userId, {
    month: listing_month,
  });
  return listing;
}

/**
 * Permanently delete listings and anything promoted from them. Removes the
 * promoted `properties` row (its vip_publications, reports and entitlements go
 * with it via `on delete cascade`) and the `incoming_listings` row itself.
 * Manager-gated at the route; uses the service-role client so the cascade isn't
 * blocked by RLS.
 */
export async function deleteListings(ids: string[], userId?: string): Promise<number> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return 0;

  if (isDemoMode()) {
    const store = demoStore();
    const propIds = store.properties
      .filter((p) => p.listing_id && unique.includes(p.listing_id))
      .map((p) => p.id);
    store.properties = store.properties.filter((p) => !propIds.includes(p.id));
    store.publications = store.publications.filter((pub) => !propIds.includes(pub.property_id));
    const before = store.incoming.length;
    store.incoming = store.incoming.filter((l) => !unique.includes(l.id));
    return before - store.incoming.length;
  }

  const admin =
    (await import("@/lib/supabase/admin").then((m) => m.createAdminClient())) ??
    createClient()!;
  // Delete the promoted properties first (cascades to publications/reports/
  // entitlements), then the listings themselves.
  await admin.from("properties").delete().in("listing_id", unique);
  const { error } = await admin.from("incoming_listings").delete().in("id", unique);
  if (error) throw error;
  await writeAudit("listing", unique.join(","), "deleted", userId, { count: unique.length });
  return unique.length;
}

/** Bulk decision with a single shared reason (brief 4.3). */
export async function bulkDecide(
  listingIds: string[],
  decision: Decision,
  reason?: string,
  userId?: string,
): Promise<void> {
  for (const id of listingIds) {
    await decideOnListing(id, decision, reason, userId);
  }
}

// ---------------------------------------------------------------------------
// Promotion: incoming_listing → property
// ---------------------------------------------------------------------------
function nextInternalCode(existing: Property[]): string {
  const nums = existing
    .map((p) => parseInt((p.internal_code || "").replace(/\D/g, ""), 10))
    .filter((n) => !Number.isNaN(n));
  const next = (nums.length ? Math.max(...nums) : 3100) + 1;
  return `A${next}`;
}

/**
 * The internal code a promoted listing should carry. We reuse the sheet's CODE
 * (e.g. A3189) so the property shows the SAME code in VIP Picks as it did in the
 * Approve queue. Only fall back to a generated A#### when the listing has no code
 * or that code already belongs to another property (internal_code is unique).
 */
function codeForListing(listing: IncomingListing, existing: Property[]): string {
  const sheetCode = listing.code?.trim();
  const taken = new Set(existing.map((p) => p.internal_code));
  if (sheetCode && !taken.has(sheetCode)) return sheetCode;
  return nextInternalCode(existing);
}

function promoteToPropertyDemo(listing: IncomingListing) {
  const store = demoStore();
  if (store.properties.some((p) => p.listing_id === listing.id)) return;
  const price = listing.price ?? 0;
  const yld = listing.stated_yield ?? 0;
  store.properties.unshift({
    id: `prop-${listing.id}`,
    listing_id: listing.id,
    internal_code: codeForListing(listing, store.properties),
    address: listing.address,
    suburb: listing.suburb,
    state: listing.state,
    price,
    yield: yld,
    income: Math.round(price * yld),
    nla: listing.nla,
    asset_class: listing.property_type ?? null,
    summary: listing.opportunities ?? null,
    im_url: listing.im_url,
    confirmed: false,
    // Approved into the pool, but not yet published to a month's VIP list.
    in_vip_list: false,
    vip_list_month: null,
    created_at: new Date().toISOString(),
  });
}

async function promoteToProperty(listing: IncomingListing, userId?: string) {
  const supabase = createClient()!;
  const existing = await getProperties();
  const price = listing.price ?? 0;
  const yld = listing.stated_yield ?? 0;
  const { data } = await supabase
    .from("properties")
    .insert({
      listing_id: listing.id,
      internal_code: codeForListing(listing, existing),
      address: listing.address,
      suburb: listing.suburb,
      state: listing.state,
      price,
      yield: yld,
      income: Math.round(price * yld),
      nla: listing.nla,
      asset_class: listing.property_type ?? null,
      summary: listing.opportunities ?? null,
      im_url: listing.im_url,
      // Approved into the pool, but not yet published to a month's VIP list.
      in_vip_list: false,
      vip_list_month: null,
      // The month of the sheet this listing came from — drives the VIP Picks
      // month filter (distinct from vip_list_month, the published month).
      source_month: listing.listing_month ?? null,
    })
    .select("id")
    .single();

  // (Promotion used to seed a `financial_inputs` row with the brief's default
  // assumptions. Nothing reads that table any more — see the note below — so we
  // no longer write to it.)
  void data;
  void userId;
}

// Financial inputs (getFinancialInputs / saveFinancialInputs) were REMOVED
// 2026-07-12 along with the financial engine: the loan/paydown model was built
// from hard-coded assumptions (65% LVR, 6% interest, 5% mgmt, 18% outgoings)
// rather than the sheet, so it was dropped from the admin page, the member
// detail and the AI report. The `financial_inputs` table is left in place in
// Supabase (unused, no migration) should the modelling ever be revived with
// real per-property inputs.

// ---------------------------------------------------------------------------
// Decision history reads
// ---------------------------------------------------------------------------
export async function getRecentDecisions(limit = 6): Promise<DecisionRecord[]> {
  if (isDemoMode()) return demoStore().decisions.slice(0, limit);

  const supabase = createClient()!;
  const { data } = await supabase
    .from("decisions")
    .select("*, incoming_listings(suburb, property_type, price, stated_yield)")
    .order("decided_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map((d: Record<string, unknown>) => {
    const l = (d.incoming_listings ?? {}) as Record<string, unknown>;
    return {
      id: String(d.id),
      listing_id: (d.listing_id as string) ?? null,
      suburb: (l.suburb as string) ?? null,
      asset_class: (l.property_type as string) ?? null,
      type: (l.property_type as string) ?? undefined,
      price: (l.price as number) ?? null,
      yield: (l.stated_yield as number) ?? null,
      decision: d.decision as Decision,
      decided_at: String(d.decided_at),
      reason: String(d.reason),
    };
  });
}


// ---------------------------------------------------------------------------
// Documents
// ---------------------------------------------------------------------------
export async function getDocuments(property: Property): Promise<import("@/lib/types").DocumentRecord[]> {
  if (isDemoMode()) {
    return demoStore().documents?.[property.internal_code] ?? [];
  }
  const supabase = createClient()!;
  const { data } = await supabase
    .from("documents")
    .select("*")
    .eq("property_id", property.id)
    .order("uploaded_at", { ascending: false });
  return (data ?? []) as import("@/lib/types").DocumentRecord[];
}

/**
 * Record an uploaded document. In live mode the file bytes are uploaded to
 * Supabase Storage by the caller and the storage_path is passed in. In demo
 * mode we attach a canned lease extraction so the UI shows the feature working.
 */
export async function addDocument(
  property: Property,
  doc: {
    type: string;
    filename: string;
    storage_path: string | null;
    uploaded_by?: string;
  },
): Promise<import("@/lib/types").DocumentRecord> {
  if (isDemoMode()) {
    const store = demoStore();
    const record: import("@/lib/types").DocumentRecord = {
      id: `doc-${Math.round(performance.now())}-${property.internal_code}`,
      property_id: property.id,
      type: doc.type,
      filename: doc.filename,
      storage_path: doc.storage_path,
      uploaded_at: new Date().toISOString(),
      extraction_status: "complete",
      extracted_at: new Date().toISOString(),
      extracted_data: DEMO_LEASE_EXTRACTION,
    };
    store.documents[property.internal_code] = [
      record,
      ...(store.documents[property.internal_code] ?? []),
    ];
    return record;
  }

  const supabase = createClient()!;
  const { data, error } = await supabase
    .from("documents")
    .insert({
      property_id: property.id,
      type: doc.type,
      filename: doc.filename,
      storage_path: doc.storage_path,
      uploaded_by: doc.uploaded_by ?? null,
      extraction_status: "pending",
    })
    .select("*")
    .single();
  if (error) throw error;
  return data as import("@/lib/types").DocumentRecord;
}

const DEMO_LEASE_EXTRACTION = {
  tenant_name: "MEGT Australia Ltd",
  lease_commencement: "2024-03-01",
  lease_expiry: "2029-02-28",
  wale_remaining: "2.9 years",
  rental_review_type: "fixed" as const,
  lease_structure: "net" as const,
  options_remaining: "1 × 5 years",
  make_good_summary: "Tenant to reinstate to base-building condition; fair wear and tear excepted.",
  security_details: "Bank guarantee equal to 3 months gross rent.",
};

// ---------------------------------------------------------------------------
// VIP publishing — the monthly member-facing list (call 2026-06-29)
//
// `properties` is the approved pool; a property only becomes visible to members
// once it's published to a month via vip_publications. Each month is a fresh
// curated selection (~10–20), and the same property may be re-featured later.
// ---------------------------------------------------------------------------
export function currentVipMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

/** Distinct months that have a published VIP list, newest first. */
export async function getVipMonths(): Promise<string[]> {
  if (isDemoMode()) {
    const months = new Set(demoStore().publications.map((p) => p.month));
    return Array.from(months).sort().reverse();
  }
  const supabase = createClient()!;
  const { data } = await supabase.from("vip_publications").select("month");
  const months = new Set((data ?? []).map((r: { month: string }) => r.month));
  return Array.from(months).sort().reverse();
}

/** Months registered in vip_months (each with its sheet + PDF), newest first. */
export async function getRegisteredMonths(): Promise<
  { month: string; label: string | null; sheet_url: string | null; pdf_url: string | null }[]
> {
  if (isDemoMode()) return [];
  const supabase = createClient()!;
  const { data } = await supabase
    .from("vip_months")
    .select("month, label, sheet_url, pdf_url")
    .order("month", { ascending: false });
  return (data ?? []) as {
    month: string;
    label: string | null;
    sheet_url: string | null;
    pdf_url: string | null;
  }[];
}

/** The Pick-of-the-Month PDF for a month (Free VIP), or null. SERVICE-ROLE so
 *  it works regardless of the caller's RLS view. */
export async function getMonthPdf(month: string): Promise<string | null> {
  if (isDemoMode()) return null;
  const admin = await import("@/lib/supabase/admin").then((m) => m.createAdminClient());
  if (!admin) return null;
  const { data } = await admin
    .from("vip_months")
    .select("pdf_url")
    .eq("month", month)
    .maybeSingle();
  return (data?.pdf_url as string) ?? null;
}

/** Property ids on a given month's VIP list (drives the admin publish toggles). */
export async function getPublishedIds(month: string): Promise<string[]> {
  if (isDemoMode()) {
    return demoStore()
      .publications.filter((p) => p.month === month)
      .map((p) => p.property_id);
  }
  const supabase = createClient()!;
  const { data } = await supabase
    .from("vip_publications")
    .select("property_id")
    .eq("month", month);
  return (data ?? []).map((r: { property_id: string }) => r.property_id);
}

/** Whether a property has ever been published (gates member detail access). */
export async function isPublished(propertyId: string): Promise<boolean> {
  if (isDemoMode()) {
    return demoStore().publications.some((p) => p.property_id === propertyId);
  }
  const supabase = createClient()!;
  const { count } = await supabase
    .from("vip_publications")
    .select("*", { count: "exact", head: true })
    .eq("property_id", propertyId);
  return (count ?? 0) > 0;
}

/**
 * Add or remove a SINGLE property from a month's VIP list.
 *
 * This touches exactly one row. It previously read the whole month's list,
 * deleted every row for the month and re-inserted the new set — so publishing
 * several properties in quick succession raced: each request read a stale set
 * and clobbered the rows the others had just inserted (publish 7 → only ~3
 * survive). The `unique (month, property_id)` constraint lets us upsert/delete
 * the one row instead, which is safe under concurrency.
 */
export async function setPublished(
  month: string,
  propertyId: string,
  publish: boolean,
  userId?: string,
): Promise<void> {
  if (isDemoMode()) {
    const store = demoStore();
    if (publish) {
      const exists = store.publications.some(
        (p) => p.month === month && p.property_id === propertyId,
      );
      if (!exists) {
        store.publications.push({
          id: `pub-${month}-${propertyId}`,
          month,
          property_id: propertyId,
          position: store.publications.filter((p) => p.month === month).length,
          published_by: userId ?? "demo-admin",
          published_at: new Date().toISOString(),
        });
      }
    } else {
      store.publications = store.publications.filter(
        (p) => !(p.month === month && p.property_id === propertyId),
      );
    }
    return;
  }

  const supabase = createClient()!;
  if (!publish) {
    const { error } = await supabase
      .from("vip_publications")
      .delete()
      .eq("month", month)
      .eq("property_id", propertyId);
    if (error) throw error;
    return;
  }

  // Append after the current highest position. (Using the row *count* here would
  // reuse a position after an unpublish — e.g. positions [1,2] + count 2 → a new
  // row also at 2 — giving duplicate positions and an ambiguous order. Order
  // matters: the member list is shown in publish-position order.)
  const { data: last } = await supabase
    .from("vip_publications")
    .select("position")
    .eq("month", month)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextPosition = ((last?.position as number | null) ?? -1) + 1;

  // ignoreDuplicates: re-publishing an already-published property is a no-op
  // rather than moving it to the end of the list.
  const { error } = await supabase.from("vip_publications").upsert(
    {
      month,
      property_id: propertyId,
      position: nextPosition,
      published_by: userId ?? null,
    },
    { onConflict: "month,property_id", ignoreDuplicates: true },
  );
  if (error) throw error;
}

/**
 * The member-facing list for a month.
 *
 * Both Free and Elite members see EVERY published property for the month (no cap
 * — meeting 2026-10-20). The difference is the projection: Free members get the
 * "Pick of the Month" teaser — no address/suburb and no links (they reach out
 * for more info, and competitors must not be handed the source listing) — while
 * Elite members get the FULL records incl. links, so they can open the detail
 * view and request a report.
 */
export async function getPublishedVipList(
  month: string,
  opts: { elite: boolean },
): Promise<Property[]> {
  let props: Property[];
  if (isDemoMode()) {
    const store = demoStore();
    const pubs = store.publications
      .filter((p) => p.month === month)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    props = pubs
      .map((pub) => store.properties.find((x) => x.id === pub.property_id))
      .filter((x): x is Property => Boolean(x))
      // Attach the source listing's Opportunities (member "Opportunities" column).
      .map((p) => ({
        ...p,
        description:
          store.incoming.find((l) => l.id === p.listing_id)?.opportunities ?? null,
      }));
  } else {
    const supabase = createClient()!;
    const { data } = await supabase
      .from("vip_publications")
      .select("position, properties(*)")
      .eq("month", month)
      .order("position", { ascending: true });
    // PostgREST returns the embedded `properties` relation; normalise the
    // join shape (object or single-element array) to a Property.
    props = (data ?? [])
      .map((r: Record<string, unknown>) => {
        const rel = r.properties;
        return (Array.isArray(rel) ? rel[0] : rel) as Property | null;
      })
      .filter((x): x is Property => Boolean(x));

    // The "Opportunities" column reads `incoming_listings.opportunities`, which
    // members can't read under RLS — attach it via the service-role client.
    props = await withListingDescriptions(props);
  }
  // Both tiers see the whole published list. Elite gets full records; Free gets
  // the same properties with location/links stripped (teaser projection).
  if (opts.elite) return props;
  return props.map(stripForFreeMember);
}

// Free-member projection (Mish, 2026-07-07 call): free members get ONLY a basic,
// "cloak and dagger" teaser — a short opportunity description and Price/Income/
// Yield, located to Queensland only. No address AND no suburb (either one lets
// them find the property via Google/Gemini and cut us out), no source link, no
// AI analysis. They also can't open the detail page / report (Elite-only).
function stripForFreeMember(p: Property): Property {
  return {
    ...p,
    address: null,
    suburb: null,
    im_url: null,
    // The listing page names the property outright — the whole point of the
    // free projection is that they cannot find it and go direct.
    source_url: null,
    // The opportunity blurb can name the suburb/street/landmark — scrub those
    // so a free member can't locate the property from the text either.
    summary: redactLocation(p.summary),
    description: redactLocation(p.description),
  };
}

// ---------------------------------------------------------------------------
// AI property reports (DD + Executive Summary; Numbers come from the engine)
// ---------------------------------------------------------------------------

/**
 * Of these properties, which already have a COMPLETE due-diligence report.
 *
 * Lets the VIP list mark which properties an analysis is ready for. Read with
 * the service-role client (same reason as withListingDescriptions): the list is
 * built with the cookie-scoped client, and property_reports is manager-only
 * under RLS — a free member can't read it at all, and we don't want the
 * indicator to depend on who is looking. Returns the subset of ids that have a
 * finished report.
 */
export async function getReportAvailability(propertyIds: string[]): Promise<string[]> {
  if (propertyIds.length === 0) return [];
  if (isDemoMode()) {
    const reports = demoStore().reports;
    return propertyIds.filter((id) => reports[id]?.status === "complete");
  }
  const admin = await import("@/lib/supabase/admin").then((m) =>
    m.createAdminClient(),
  );
  if (!admin) return [];
  const { data } = await admin
    .from("property_reports")
    .select("property_id")
    .in("property_id", propertyIds)
    .eq("status", "complete");
  return (data ?? []).map((r: { property_id: string }) => r.property_id);
}

export async function getReport(propertyId: string): Promise<PropertyReport | null> {
  if (isDemoMode()) return demoStore().reports[propertyId] ?? null;
  const supabase = createClient()!;
  const { data } = await supabase
    .from("property_reports")
    .select("*")
    .eq("property_id", propertyId)
    .maybeSingle();
  return (data as PropertyReport) ?? null;
}

/** Insert or update a property's report (one report per property). */
export async function upsertReport(
  propertyId: string,
  fields: Partial<Omit<PropertyReport, "id" | "property_id">>,
  userId?: string,
): Promise<PropertyReport> {
  if (isDemoMode()) {
    const store = demoStore();
    const existing = store.reports[propertyId];
    const record: PropertyReport = {
      id: existing?.id ?? `report-${propertyId}`,
      property_id: propertyId,
      status: fields.status ?? existing?.status ?? "pending",
      composite_score: fields.composite_score ?? existing?.composite_score ?? null,
      due_diligence: fields.due_diligence ?? existing?.due_diligence ?? null,
      executive_summary: fields.executive_summary ?? existing?.executive_summary ?? null,
      numbers: fields.numbers ?? existing?.numbers ?? null,
      model: fields.model ?? existing?.model ?? null,
      error: fields.error ?? existing?.error ?? null,
      requested_by: userId ?? existing?.requested_by ?? null,
      requested_at: existing?.requested_at ?? new Date().toISOString(),
      generated_at: fields.generated_at ?? existing?.generated_at ?? null,
    };
    store.reports[propertyId] = record;
    return record;
  }
  // Reports are written with the service-role client: an Elite member may
  // trigger generation, but property_reports is manager-only under RLS, so the
  // member's own session can't write. Requires SUPABASE_SERVICE_ROLE_KEY.
  const admin = await import("@/lib/supabase/admin").then((m) => m.createAdminClient());
  const supabase = admin ?? createClient()!;
  const { data, error } = await supabase
    .from("property_reports")
    .upsert(
      {
        property_id: propertyId,
        ...fields,
        ...(userId ? { requested_by: userId } : {}),
      },
      { onConflict: "property_id" },
    )
    .select("*")
    .single();
  if (error) throw error;
  return data as PropertyReport;
}

// ---------------------------------------------------------------------------
// Audit
// ---------------------------------------------------------------------------
async function writeAudit(
  entity: string,
  entityId: string,
  action: string,
  actorId?: string,
  detail?: Record<string, unknown>,
) {
  if (isDemoMode()) return;
  const supabase = createClient()!;
  await supabase
    .from("audit_log")
    .insert({ entity, entity_id: entityId, action, actor_id: actorId ?? null, detail: detail ?? null });
}

