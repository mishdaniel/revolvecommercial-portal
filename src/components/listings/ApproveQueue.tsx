"use client";

// Approve Listings — full-width, spreadsheet-style intake view (meeting
// 2026-06-28). The data mirrors the master spreadsheet: Code, Date, Address,
// Status, Price, Net income, Webpage link and Client spread across the row;
// Comments / Other info / Client / the IM link live in the drill-down, where
// the editable fields can be entered. Wired to /api/decisions (approve/reject)
// and /api/listings/[id] (field edits).
import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  ChevronDown,
  ExternalLink,
  FileText,
  ThumbsUp,
  Trash2,
  Search,
  X,
} from "lucide-react";
import type { ListingFilters } from "@/lib/data/repository";
import { SmallCaps, Rule, Stat, StatusChip } from "@/components/ui/primitives";
import { fmt0, fmtCurrency, fmtPct, fmtDate, fmtSignedCurrency, suburbFromAddress } from "@/lib/format";
import {
  ink,
  cream,
  paper,
  cream2,
  gold,
  goldLight,
  rule,
  ink2,
  muted,
  good,
  danger,
  fontDisplay,
  fontBody,
  fontMono,
} from "@/lib/design/tokens";
import type { IncomingListing } from "@/lib/types";

// Best public link for a listing's webpage column (the IM link is shown in the
// drill-down instead, per the meeting).
function webpageLink(l: IncomingListing): string | null {
  if (l.web_url) return l.web_url;
  if (l.source_url && /^https?:/i.test(l.source_url)) return l.source_url;
  return null;
}

function listingName(l: IncomingListing): string {
  const sub = l.suburb || suburbFromAddress(l.address);
  if (sub && l.state) return `${sub}, ${l.state}`;
  if (sub) return sub;
  return l.state || l.address || "Untitled listing";
}

type Status = "pending" | "approved" | "rejected";

// One shared grid template for the header and every row so columns line up.
// Wrapped in an overflow-x-auto container with a min-width for small screens.
const COLS =
  "32px 74px 90px minmax(160px, 1.8fr) 120px minmax(150px, 1.5fr) 116px 100px 104px 58px 60px minmax(110px, 1fr) 24px";

// Empty search draft used to seed/clear the search bar.
const EMPTY_DRAFT = {
  code: "",
  place: "",
  sourceStatus: "",
  dateFrom: "",
  dateTo: "",
};

export function ApproveQueue({
  rows,
  counts,
  total,
  status,
  page,
  pageSize,
  filters,
  months = [],
}: {
  rows: IncomingListing[];
  counts: { pending: number; approved: number; rejected: number };
  total: number;
  status: Status;
  page: number;
  pageSize: number;
  filters: ListingFilters;
  months?: { month: string; label: string }[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search draft, seeded from the active (URL) filters so the inputs reflect the
  // current query and survive refreshes.
  const [draft, setDraft] = useState({
    code: filters.code ?? "",
    place: filters.place ?? "",
    sourceStatus: filters.sourceStatus ?? "",
    dateFrom: filters.dateFrom ?? "",
    dateTo: filters.dateTo ?? "",
  });
  const activeFilterCount = [
    filters.code,
    filters.place,
    filters.sourceStatus,
    filters.dateFrom,
    filters.dateTo,
  ].filter((v) => v && v.trim()).length;

  // Single place that builds the URL: status + page + the search filters. By
  // default it preserves the active filters (tab switches and pagination keep
  // the search); pass `f` to apply a new search.
  function pushParams(next: {
    status?: Status;
    page?: number;
    f?: typeof EMPTY_DRAFT;
    month?: string | null;
  }) {
    const params = new URLSearchParams();
    params.set("status", next.status ?? status);
    const p = next.page ?? 1;
    if (p > 1) params.set("page", String(p));
    // Preserve the active month across tab/page/search changes unless overridden
    // (pass null to clear it back to "All months").
    const month = next.month === undefined ? filters.month : next.month;
    if (month) params.set("month", month);
    const f =
      next.f ??
      ({
        code: filters.code ?? "",
        place: filters.place ?? "",
        sourceStatus: filters.sourceStatus ?? "",
        dateFrom: filters.dateFrom ?? "",
        dateTo: filters.dateTo ?? "",
      } as typeof EMPTY_DRAFT);
    for (const [k, v] of Object.entries(f)) {
      if (v && v.trim()) params.set(k, v.trim());
    }
    setSelected(new Set());
    setConfirmingDelete(false);
    setExpandedId(null);
    startTransition(() => router.push(`/approve?${params.toString()}`));
  }

  // Tab switches and pagination preserve the active search.
  function goTo(next: { status?: Status; page?: number }) {
    pushParams(next);
  }

  function goToMonth(month: string | null) {
    pushParams({ page: 1, month });
  }

  function applySearch() {
    pushParams({ page: 1, f: draft });
  }

  function clearSearch() {
    setDraft(EMPTY_DRAFT);
    pushParams({ page: 1, f: EMPTY_DRAFT });
  }

  const visible = rows;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  function handleExpand(listing: IncomingListing) {
    const opening = expandedId !== listing.id;
    setExpandedId(opening ? listing.id : null);
    setError(null);
  }

  // Approve one or more listings into the VIP pool (one click — no reason).
  async function approve(listingIds: string[]) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/decisions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingIds, decision: "approved" }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Something went wrong.");
      return;
    }
    setExpandedId(null);
    setSelected(new Set());
    startTransition(() => router.refresh());
  }

  // Permanently delete the selected listings (and anything promoted from them).
  async function deleteSelected() {
    const ids = [...selected];
    if (ids.length === 0) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/listings/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingIds: ids }),
    });
    setBusy(false);
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Couldn't delete.");
      return;
    }
    setExpandedId(null);
    setSelected(new Set());
    setConfirmingDelete(false);
    startTransition(() => router.refresh());
  }

  function toggleSelect(id: string) {
    setConfirmingDelete(false);
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
      <div className="flex items-end justify-between flex-wrap gap-4 mb-6">
        <div>
          <SmallCaps style={{ color: gold }}>Daily Intake</SmallCaps>
          <h1
            style={{
              fontFamily: fontDisplay,
              fontSize: "3rem",
              color: ink,
              lineHeight: 1.05,
              letterSpacing: "-0.025em",
              marginTop: 6,
              fontWeight: 500,
            }}
          >
            Approve Listings
          </h1>
          <p
            style={{
              fontFamily: fontDisplay,
              fontStyle: "italic",
              color: muted,
              fontSize: "1.05rem",
              marginTop: 6,
              maxWidth: "44rem",
            }}
          >
            Properties added manually. Added listings are approved automatically
            into the VIP pool; select any to delete.
          </p>
        </div>
      </div>

      <Rule style={{ marginBottom: 24 }} />

      <div className="grid grid-cols-2 gap-x-8 mb-8" style={{ borderBottom: `1px solid ${rule}` }}>
        <Stat label="Pending" value={counts.pending} accent={counts.pending > 0 ? gold : ink} sub="awaiting approval" />
        <Stat label="Approved" value={counts.approved} sub="live in the VIP pool" />
      </div>

      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <SmallCaps style={{ color: muted, marginRight: 6 }}>View</SmallCaps>
        {[
          { id: "pending", label: "Pending", count: counts.pending },
          { id: "approved", label: "Approved", count: counts.approved },
        ].map((opt) => (
          <button
            key={opt.id}
            onClick={() => goTo({ status: opt.id as Status, page: 1 })}
            style={{
              fontFamily: fontBody,
              fontSize: "0.78rem",
              padding: "5px 12px",
              border: `1px solid ${status === opt.id ? ink : rule}`,
              background: status === opt.id ? ink : "transparent",
              color: status === opt.id ? cream : ink,
            }}
          >
            {opt.label} {opt.count > 0 && <span style={{ opacity: 0.6, marginLeft: 4 }}>{opt.count}</span>}
          </button>
        ))}
      </div>

      {/* Month filter — each month is its own curated sheet. */}
      {months.length > 0 && (
        <div className="flex items-center gap-2 mb-4 flex-wrap">
          <SmallCaps style={{ color: muted, marginRight: 6 }}>Month</SmallCaps>
          <div className="relative">
            <select
              value={filters.month ?? ""}
              onChange={(e) => goToMonth(e.target.value || null)}
              style={{
                fontFamily: fontBody,
                fontSize: "0.82rem",
                padding: "7px 30px 7px 12px",
                border: `1px solid ${filters.month ? gold : rule}`,
                background: cream,
                color: ink,
                appearance: "none",
                cursor: "pointer",
                minWidth: 170,
              }}
            >
              <option value="">All months</option>
              {months.map((m) => (
                <option key={m.month} value={m.month}>
                  {m.label}
                </option>
              ))}
            </select>
            <ChevronDown
              size={14}
              style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: muted }}
            />
          </div>
        </div>
      )}

      {/* Search facility — code · date range · status · suburb/town & state */}
      <div
        style={{
          background: paper,
          border: `1px solid ${rule}`,
          padding: "16px 18px",
          marginBottom: 16,
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") applySearch();
        }}
      >
        <div className="flex items-center justify-between mb-3">
          <SmallCaps style={{ color: gold }}>
            <span className="inline-flex items-center gap-2">
              <Search size={13} strokeWidth={1.7} /> Search listings
            </span>
          </SmallCaps>
          {activeFilterCount > 0 && (
            <span style={{ fontFamily: fontMono, fontSize: "0.72rem", color: muted }}>
              {activeFilterCount} filter{activeFilterCount > 1 ? "s" : ""} active · {total} match
              {total === 1 ? "" : "es"}
            </span>
          )}
        </div>

        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <SearchField label="Code">
            <input
              value={draft.code}
              onChange={(e) => setDraft((d) => ({ ...d, code: e.target.value }))}
              placeholder="e.g. A00-123"
              style={searchInputStyle}
            />
          </SearchField>
          <SearchField label="Suburb / town & state">
            <input
              value={draft.place}
              onChange={(e) => setDraft((d) => ({ ...d, place: e.target.value }))}
              placeholder="e.g. Toowoomba, QLD"
              style={searchInputStyle}
            />
          </SearchField>
          <SearchField label="Status">
            <input
              value={draft.sourceStatus}
              onChange={(e) => setDraft((d) => ({ ...d, sourceStatus: e.target.value }))}
              placeholder="e.g. VIP, ASKING"
              style={searchInputStyle}
            />
          </SearchField>
          <SearchField label="Date range">
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={draft.dateFrom}
                onChange={(e) => setDraft((d) => ({ ...d, dateFrom: e.target.value }))}
                aria-label="Date from"
                style={searchInputStyle}
              />
              <span style={{ color: muted, fontFamily: fontBody, fontSize: "0.8rem" }}>–</span>
              <input
                type="date"
                value={draft.dateTo}
                onChange={(e) => setDraft((d) => ({ ...d, dateTo: e.target.value }))}
                aria-label="Date to"
                style={searchInputStyle}
              />
            </div>
          </SearchField>
        </div>

        <div className="flex items-center gap-2 mt-4">
          <button
            onClick={applySearch}
            className="inline-flex items-center gap-2"
            style={{ background: ink, color: cream, padding: "8px 18px", border: "none", fontFamily: fontBody, fontSize: "0.82rem", fontWeight: 500, cursor: "pointer" }}
          >
            <Search size={14} strokeWidth={1.5} /> Search
          </button>
          {activeFilterCount > 0 && (
            <button
              onClick={clearSearch}
              className="inline-flex items-center gap-2"
              style={{ background: "transparent", color: ink, padding: "8px 16px", border: `1px solid ${rule}`, fontFamily: fontBody, fontSize: "0.82rem", cursor: "pointer" }}
            >
              <X size={14} strokeWidth={1.5} /> Clear
            </button>
          )}
        </div>
      </div>

      {error && (
        <div
          style={{
            background: paper,
            border: `1px solid ${danger}`,
            color: danger,
            padding: "10px 14px",
            fontFamily: fontBody,
            fontSize: "0.82rem",
            marginBottom: 12,
          }}
        >
          {error}
        </div>
      )}

      {/* Bulk action bar — when items are selected. Approve (pending only) and
          Delete (any view). Delete is two-step (click → confirm). */}
      {selected.size > 0 && (
        <div style={{ background: ink, color: cream, padding: "14px 16px", marginBottom: 12 }}>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <SmallCaps style={{ color: goldLight }}>{selected.size} selected</SmallCaps>
            <button
              onClick={() => { setSelected(new Set()); setConfirmingDelete(false); }}
              style={{ background: "none", border: "none", color: cream, fontFamily: fontBody, fontSize: "0.78rem", cursor: "pointer", textDecoration: "underline" }}
            >
              Clear
            </button>
          </div>
          <div className="flex gap-2 mt-3 flex-wrap items-center">
            {status === "pending" && (
              <button disabled={busy} onClick={() => approve([...selected])} className="inline-flex items-center gap-2" style={{ background: good, color: cream, padding: "9px 16px", border: "none", fontFamily: fontBody, fontSize: "0.82rem", fontWeight: 500, cursor: "pointer", opacity: busy ? 0.6 : 1 }}>
                <ThumbsUp size={14} strokeWidth={1.5} /> Approve {selected.size}
              </button>
            )}
            {confirmingDelete ? (
              <>
                <button disabled={busy} onClick={deleteSelected} className="inline-flex items-center gap-2" style={{ background: danger, color: cream, padding: "9px 16px", border: "none", fontFamily: fontBody, fontSize: "0.82rem", fontWeight: 500, cursor: "pointer", opacity: busy ? 0.6 : 1 }}>
                  <Trash2 size={14} strokeWidth={1.5} /> {busy ? "Deleting…" : `Confirm delete ${selected.size}`}
                </button>
                <button disabled={busy} onClick={() => setConfirmingDelete(false)} style={{ background: "transparent", color: cream, padding: "9px 14px", border: `1px solid ${ink2}`, fontFamily: fontBody, fontSize: "0.82rem", cursor: "pointer" }}>
                  Cancel
                </button>
                <span style={{ fontFamily: fontBody, fontSize: "0.76rem", color: goldLight }}>
                  This permanently removes {selected.size === 1 ? "it" : "them"} from the VIP pool too.
                </span>
              </>
            ) : (
              <button disabled={busy} onClick={() => setConfirmingDelete(true)} className="inline-flex items-center gap-2" style={{ background: "transparent", color: goldLight, padding: "9px 16px", border: `1px solid ${goldLight}`, fontFamily: fontBody, fontSize: "0.82rem", fontWeight: 500, cursor: "pointer", opacity: busy ? 0.6 : 1 }}>
                <Trash2 size={14} strokeWidth={1.5} /> Delete {selected.size}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Full-width spreadsheet-style table */}
      <div style={{ background: paper, border: `1px solid ${rule}`, overflowX: "auto" }}>
        <div style={{ minWidth: 1400 }}>
          {/* Header row */}
          <div
            className="items-center"
            style={{
              display: "grid",
              gridTemplateColumns: COLS,
              gap: 12,
              padding: "12px 20px",
              borderBottom: `1px solid ${rule}`,
              background: cream2,
            }}
          >
            <span />
            <SmallCaps style={{ color: muted }}>Code</SmallCaps>
            <SmallCaps style={{ color: muted }}>Date</SmallCaps>
            <SmallCaps style={{ color: muted }}>Property</SmallCaps>
            <SmallCaps style={{ color: muted }}>Property Type</SmallCaps>
            <SmallCaps style={{ color: muted }}>Opportunities</SmallCaps>
            <SmallCaps style={{ color: muted }}>Status</SmallCaps>
            <SmallCaps style={{ color: muted, textAlign: "right" }}>Price</SmallCaps>
            <SmallCaps style={{ color: muted, textAlign: "right" }}>Net income</SmallCaps>
            <SmallCaps style={{ color: muted, textAlign: "right" }}>Yield</SmallCaps>
            <SmallCaps style={{ color: muted, textAlign: "center" }}>Web</SmallCaps>
            <SmallCaps style={{ color: muted }}>Client</SmallCaps>
            <span />
          </div>

          {visible.length === 0 && (
            <div style={{ padding: "60px 20px", textAlign: "center", color: muted, fontFamily: fontDisplay, fontStyle: "italic" }}>
              No listings in this view.
            </div>
          )}

          {visible.map((listing, idx) => {
            const isExpanded = expandedId === listing.id;
            const isDecided = listing.status !== "pending";
            const isSelected = selected.has(listing.id);
            const link = webpageLink(listing);
            const netIncome = listing.net_income ?? (listing.price ?? 0) * (listing.stated_yield ?? 0);
            return (
              <div key={listing.id} style={{ borderBottom: idx === visible.length - 1 ? "none" : `1px solid ${rule}` }}>
                <div
                  onClick={() => handleExpand(listing)}
                  className="items-center cursor-pointer"
                  style={{
                    display: "grid",
                    gridTemplateColumns: COLS,
                    gap: 12,
                    padding: "16px 20px",
                    background: isExpanded ? cream : paper,
                  }}
                  onMouseEnter={(e) => { if (!isExpanded) e.currentTarget.style.background = cream; }}
                  onMouseLeave={(e) => { if (!isExpanded) e.currentTarget.style.background = paper; }}
                >
                  {/* Select — for bulk approve (pending) / delete (any view) */}
                  <div onClick={(e) => e.stopPropagation()} className="flex items-center">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(listing.id)}
                      style={{ accentColor: gold, width: 16, height: 16, cursor: "pointer" }}
                      aria-label="Select for bulk action"
                    />
                  </div>

                  {/* Code */}
                  <div style={{ fontFamily: fontMono, fontSize: "0.78rem", color: ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {listing.code ?? listing.source_ref ?? "—"}
                  </div>

                  {/* Date */}
                  <div style={{ fontFamily: fontMono, fontSize: "0.78rem", color: muted, whiteSpace: "nowrap" }}>
                    {fmtDate(listing.listing_date)}
                  </div>

                  {/* Property: name + asset (+ workflow badge once decided) */}
                  <div style={{ minWidth: 0 }}>
                    {isDecided && (
                      <span style={{ fontFamily: fontBody, fontSize: "0.7rem", color: listing.status === "approved" ? good : danger, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.1em" }}>
                        {listing.status} by you
                      </span>
                    )}
                    <div style={{ fontFamily: fontDisplay, fontSize: "1.05rem", color: ink, fontWeight: 500, lineHeight: 1.2, marginTop: isDecided ? 2 : 0 }}>
                      {listingName(listing)}
                    </div>
                    <div style={{ fontFamily: fontBody, fontSize: "0.78rem", color: muted, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {listing.address || "—"}
                    </div>
                  </div>

                  {/* Property Type (the sheet's "asset class" column) */}
                  <div style={{ fontFamily: fontBody, fontSize: "0.82rem", color: listing.property_type ? ink : muted, lineHeight: 1.35, overflow: "hidden", textOverflow: "ellipsis" }}>
                    {listing.property_type ?? "—"}
                  </div>

                  {/* Opportunities (the sheet's OPPORTUNITIES column, usually empty) */}
                  <div
                    style={{
                      fontFamily: fontBody,
                      fontSize: "0.82rem",
                      color: listing.opportunities ? ink : muted,
                      lineHeight: 1.4,
                      display: "-webkit-box",
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {listing.opportunities ?? "—"}
                  </div>

                  {/* Status (raw sheet status: VIP / ASSUME / ASKING / ACTUAL / AUCTION / …) */}
                  <div className="flex items-center">
                    {listing.source_status ? (
                      <StatusChip status={listing.source_status} />
                    ) : (
                      <span style={{ color: rule }}>—</span>
                    )}
                  </div>

                  {/* Price */}
                  <div style={{ fontFamily: fontMono, fontSize: "0.95rem", color: ink, textAlign: "right", fontWeight: 500 }}>
                    {listing.is_poa ? "POA" : fmtCurrency(listing.price)}
                  </div>

                  {/* Net income */}
                  <div style={{ fontFamily: fontMono, fontSize: "0.9rem", color: ink, textAlign: "right" }}>
                    {netIncome ? fmtCurrency(netIncome) : "—"}
                  </div>

                  {/* Yield */}
                  <div style={{ fontFamily: fontMono, fontSize: "0.9rem", textAlign: "right", color: (listing.stated_yield ?? 0) >= 0.06 ? good : muted }}>
                    {listing.stated_yield ? fmtPct(listing.stated_yield) : "—"}
                  </div>

                  {/* Web link */}
                  <div className="flex justify-center" onClick={(e) => e.stopPropagation()}>
                    {link ? (
                      <a href={link} target="_blank" rel="noreferrer" aria-label="Open listing webpage" style={{ color: gold, display: "inline-flex" }}>
                        <ExternalLink size={15} strokeWidth={1.5} />
                      </a>
                    ) : (
                      <span style={{ color: rule }}>—</span>
                    )}
                  </div>

                  {/* Client */}
                  <div style={{ fontFamily: fontBody, fontSize: "0.82rem", color: listing.client_name ? ink : muted, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {listing.client_name || "—"}
                  </div>

                  {/* Chevron */}
                  <ChevronRight
                    size={18}
                    strokeWidth={1.5}
                    style={{ color: muted, transform: isExpanded ? "rotate(90deg)" : "none", transition: "transform 0.15s", justifySelf: "end" }}
                  />
                </div>

                {isExpanded && (
                  <div style={{ padding: "0 20px 24px", background: cream, borderTop: `1px solid ${rule}` }}>
                    <div className="grid lg:grid-cols-2 gap-8 pt-6">
                      {/* Left: details + editable fields */}
                      <div>
                        <SmallCaps style={{ color: muted }}>Opportunities</SmallCaps>
                        <p style={{ fontFamily: fontBody, fontSize: "0.9rem", color: ink, lineHeight: 1.55, marginTop: 8 }}>
                          {listing.opportunities || <span style={{ color: muted, fontStyle: "italic" }}>No opportunities noted.</span>}
                        </p>

                        <div className="grid grid-cols-3 gap-x-4 gap-y-5 mt-5" style={{ borderTop: `1px solid ${rule}`, paddingTop: 16 }}>
                          <Detail label="Code">{listing.code ?? listing.source_ref ?? "—"}</Detail>
                          <Detail label="Date">{fmtDate(listing.listing_date)}</Detail>
                          <Detail label="Property type">{listing.property_type ?? "—"}</Detail>
                          <Detail label="Status">
                            {listing.source_status ? <StatusChip status={listing.source_status} /> : "—"}
                          </Detail>
                          <Detail label="NLA">{fmt0(listing.nla ?? 0)} m²</Detail>
                          <Detail label="Net income">
                            {netIncome ? fmtCurrency(netIncome) : "—"}
                          </Detail>
                          <Detail label="Cashflow">
                            {listing.cashflow != null ? fmtSignedCurrency(listing.cashflow) : "—"}
                          </Detail>
                          <Detail label="Webpage">
                            {link ? (
                              <a href={link} target="_blank" rel="noreferrer" style={{ color: gold, display: "inline-flex", alignItems: "center", gap: 4 }}>
                                Open <ExternalLink size={12} strokeWidth={1.5} />
                              </a>
                            ) : "—"}
                          </Detail>
                          <Detail label="IM link">
                            {listing.im_url ? (
                              <a href={listing.im_url} target="_blank" rel="noreferrer" style={{ color: gold, display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <FileText size={12} strokeWidth={1.5} /> View IM
                              </a>
                            ) : "—"}
                          </Detail>
                        </div>
                      </div>

                      {/* Right: approve (pending) / status (approved) */}
                      <div onClick={(e) => e.stopPropagation()}>
                        {isDecided ? (
                          <div className="mt-5 pt-5" style={{ borderTop: `1px solid ${rule}` }}>
                            <SmallCaps style={{ color: good }}>Approved</SmallCaps>
                            <p style={{ fontFamily: fontBody, fontSize: "0.85rem", color: muted, marginTop: 8, lineHeight: 1.5 }}>
                              In the VIP pool. Publish it to a month on VIP Picks to show it to members.
                            </p>
                          </div>
                        ) : (
                          <div className="mt-5 pt-5" style={{ borderTop: `1px solid ${rule}` }}>
                            <SmallCaps style={{ color: muted }}>Approve this listing</SmallCaps>
                            <p style={{ fontFamily: fontBody, fontSize: "0.82rem", color: muted, marginTop: 8, lineHeight: 1.5 }}>
                              One click adds it to the VIP pool — no reason needed.
                            </p>
                            <button
                              disabled={busy}
                              onClick={() => approve([listing.id])}
                              className="inline-flex items-center gap-2 justify-center"
                              style={{ marginTop: 12, background: good, color: cream, padding: "10px 20px", fontFamily: fontBody, fontSize: "0.85rem", fontWeight: 500, border: "none", cursor: "pointer", opacity: busy ? 0.6 : 1 }}
                            >
                              <ThumbsUp size={14} strokeWidth={1.5} /> Approve to VIP
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {totalPages > 1 && (
        <div
          className="flex items-center justify-between mt-4"
          style={{ fontFamily: fontBody, fontSize: "0.8rem", color: muted }}
        >
          <button
            disabled={page <= 1}
            onClick={() => goTo({ page: page - 1 })}
            style={{ padding: "6px 14px", border: `1px solid ${rule}`, background: page <= 1 ? "transparent" : paper, color: ink, cursor: page <= 1 ? "default" : "pointer", opacity: page <= 1 ? 0.4 : 1 }}
          >
            ← Prev
          </button>
          <span style={{ fontFamily: fontMono }}>
            Page {page} of {totalPages} · {total} total
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => goTo({ page: page + 1 })}
            style={{ padding: "6px 14px", border: `1px solid ${rule}`, background: page >= totalPages ? "transparent" : paper, color: ink, cursor: page >= totalPages ? "default" : "pointer", opacity: page >= totalPages ? 0.4 : 1 }}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}

const searchInputStyle: React.CSSProperties = {
  width: "100%",
  padding: "8px 10px",
  border: `1px solid ${rule}`,
  background: cream,
  fontFamily: fontBody,
  fontSize: "0.85rem",
  color: ink,
  outline: "none",
};

const SearchField = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <div style={{ fontFamily: fontBody, fontSize: "0.68rem", color: muted, textTransform: "uppercase", letterSpacing: "0.12em", marginBottom: 6 }}>{label}</div>
    {children}
  </div>
);

const Detail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <div style={{ fontFamily: fontBody, fontSize: "0.68rem", color: muted, textTransform: "uppercase", letterSpacing: "0.12em" }}>{label}</div>
    <div style={{ fontFamily: fontMono, fontSize: "0.9rem", color: ink, marginTop: 4 }}>{children}</div>
  </div>
);
