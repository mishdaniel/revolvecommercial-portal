"use client";

// VIP Picks dashboard — ported from the prototype's Dashboard, wired to props
// + API routes. Filter/sort are client state; confirm toggles hit the API.
import React, { useState, useMemo, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Filter,
  ChevronDown,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { SmallCaps, Rule, StatusChip } from "@/components/ui/primitives";
import { fmtCurrency, fmtPct, fmtMonth, propertyLocation } from "@/lib/format";
import {
  ink,
  cream,
  cream2,
  paper,
  gold,
  goldLight,
  rule,
  muted,
  good,
  fontDisplay,
  fontBody,
  fontMono,
} from "@/lib/design/tokens";
import type { Property } from "@/lib/types";

export function Dashboard({
  properties,
  month,
  months,
  publishedIds,
}: {
  properties: Property[];
  month: string;
  months: string[];
  publishedIds: string[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "confirmed" | "pending">("all");
  const [sort, setSort] = useState("yield");
  const [, startTransition] = useTransition();
  // Optimistic overrides keyed by internal_code so the tick flips instantly,
  // before the server round-trip + refresh lands. Cleared on a failed request.
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});
  // Same pattern for the per-month VIP publish toggle.
  const [pubOptimistic, setPubOptimistic] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const publishedSet = useMemo(() => new Set(publishedIds), [publishedIds]);

  // Drop the optimistic overrides once fresh server state lands, so the toggles
  // always settle on the truth. Without this a publish that didn't persist would
  // keep showing as "On list" indefinitely.
  useEffect(() => {
    setPubOptimistic({});
  }, [publishedIds]);
  const isConfirmed = (p: Property) =>
    p.internal_code in optimistic ? optimistic[p.internal_code] : p.confirmed;
  const isPublished = (p: Property) =>
    p.internal_code in pubOptimistic ? pubOptimistic[p.internal_code] : publishedSet.has(p.id);

  const publishedCount = properties.filter((p) => isPublished(p)).length;

  async function togglePublish(p: Property) {
    const next = !isPublished(p);
    setError(null);
    setPubOptimistic((o) => ({ ...o, [p.internal_code]: next }));
    try {
      const res = await fetch(`/api/vip/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: p.internal_code, month, publish: next }),
      });
      if (!res.ok) {
        throw new Error(
          res.status === 403
            ? "You don't have permission to publish."
            : "Couldn't update the VIP list. Please try again.",
        );
      }
      startTransition(() => router.refresh());
    } catch (e) {
      setPubOptimistic((o) => {
        const { [p.internal_code]: _drop, ...rest } = o;
        return rest;
      });
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  const filtered = useMemo(() => {
    let list = [...properties];
    if (filter === "confirmed") list = list.filter((p) => isConfirmed(p));
    if (filter === "pending") list = list.filter((p) => !isConfirmed(p));
    if (sort === "yield") list.sort((a, b) => b.yield - a.yield);
    if (sort === "price-asc") list.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") list.sort((a, b) => b.price - a.price);
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [properties, filter, sort, optimistic]);

  async function toggleConfirm(code: string, current: boolean) {
    const next = !current;
    setError(null);
    setOptimistic((o) => ({ ...o, [code]: next })); // flip immediately
    try {
      const res = await fetch(`/api/properties/${code}/confirm`, {
        method: "POST",
      });
      if (!res.ok) {
        const msg =
          res.status === 403
            ? "You don't have permission to confirm listings."
            : res.status === 401
              ? "Your session has expired — please sign in again."
              : "Couldn't update confirmation. Please try again.";
        throw new Error(msg);
      }
      const body = (await res.json()) as { confirmed: boolean };
      // Reconcile against the server's truth, then refresh server data.
      setOptimistic((o) => ({ ...o, [code]: body.confirmed }));
      startTransition(() => router.refresh());
    } catch (e) {
      // Roll the tick back and tell the user why nothing changed.
      setOptimistic((o) => {
        const { [code]: _drop, ...rest } = o;
        return rest;
      });
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
      <div className="flex items-end justify-between flex-wrap gap-4 mb-6">
        <div>
          <SmallCaps style={{ color: gold }}>
            Volume IX &middot; Issue IV
          </SmallCaps>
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
            VIP Picks of the Month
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
            Hand-curated commercial property intelligence for Queensland and New
            South Wales, hand-curated and confirmed by management.
          </p>
        </div>
      </div>

      <Rule style={{ marginBottom: 24 }} />

      {/* Monthly VIP publishing (call 2026-06-29): select the ~10–20 properties
          that go on a given month's member-facing list. */}
      <div
        className="flex flex-wrap items-center gap-4 mb-6"
        style={{ background: ink, color: cream, padding: "14px 20px" }}
      >
        <SmallCaps style={{ color: goldLight }}>Publish to VIP list</SmallCaps>
        <div className="relative">
          <select
            value={month}
            onChange={(e) => router.push(`/picks?month=${e.target.value}`)}
            style={{
              fontFamily: fontBody,
              fontSize: "0.82rem",
              padding: "5px 28px 5px 12px",
              border: `1px solid rgba(245,241,234,0.3)`,
              background: "transparent",
              color: cream,
              appearance: "none",
            }}
          >
            {months.map((m) => (
              <option key={m} value={m} style={{ color: ink }}>
                {fmtMonth(m)}
              </option>
            ))}
          </select>
          <ChevronDown
            size={12}
            style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: cream }}
          />
        </div>
        <span style={{ fontFamily: fontBody, fontSize: "0.8rem", color: "rgba(245,241,234,0.8)" }}>
          {publishedCount} {publishedCount === 1 ? "property" : "properties"} on the {fmtMonth(month)} list
        </span>
        <span
          className="ml-auto"
          style={{ fontFamily: fontBody, fontSize: "0.74rem", fontStyle: "italic", color: "rgba(245,241,234,0.7)" }}
        >
          Toggle the right-hand column to add/remove a property from this month.
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-6 mb-8">
        <div className="flex items-center gap-3">
          <Filter size={14} strokeWidth={1.5} style={{ color: muted }} />
          <SmallCaps style={{ color: muted }}>View</SmallCaps>
          <div className="flex gap-1">
            {[
              { id: "all", label: "All" },
              { id: "confirmed", label: "Confirmed" },
              { id: "pending", label: "Pending review" },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setFilter(opt.id as typeof filter)}
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.78rem",
                  padding: "5px 12px",
                  border: `1px solid ${filter === opt.id ? ink : rule}`,
                  background: filter === opt.id ? ink : "transparent",
                  color: filter === opt.id ? cream : ink,
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <SmallCaps style={{ color: muted }}>Sort by</SmallCaps>
          <div className="relative">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              style={{
                fontFamily: fontBody,
                fontSize: "0.78rem",
                padding: "5px 28px 5px 12px",
                border: `1px solid ${rule}`,
                background: "transparent",
                color: ink,
                appearance: "none",
              }}
            >
              <option value="yield">Yield (high to low)</option>
              <option value="price-asc">Price (low to high)</option>
              <option value="price-desc">Price (high to low)</option>
            </select>
            <ChevronDown
              size={12}
              style={{
                position: "absolute",
                right: 8,
                top: "50%",
                transform: "translateY(-50%)",
                pointerEvents: "none",
                color: muted,
              }}
            />
          </div>
        </div>

        <div
          className="ml-auto"
          style={{ fontFamily: fontMono, fontSize: "0.78rem", color: muted }}
        >
          {filtered.length} of {properties.length} listings
        </div>
      </div>

      {error && (
        <div
          role="alert"
          style={{
            background: "#FBEAE9",
            border: "1px solid #D99",
            color: "#8B2C2C",
            fontFamily: fontBody,
            fontSize: "0.82rem",
            padding: "10px 16px",
            marginBottom: 16,
          }}
        >
          {error}
        </div>
      )}

      <div style={{ background: paper, border: `1px solid ${rule}` }}>
        <div
          className="hidden md:grid items-center"
          style={{
            gridTemplateColumns:
              "84px minmax(0, 1.8fr) minmax(0, 1.6fr) 1fr 1fr 0.9fr 84px 96px",
            padding: "12px 20px",
            borderBottom: `1px solid ${rule}`,
            background: cream2,
          }}
        >
          <SmallCaps style={{ color: muted }}>Code</SmallCaps>
          <SmallCaps style={{ color: muted }}>Region</SmallCaps>
          <SmallCaps style={{ color: muted }}>Opportunities</SmallCaps>
          <SmallCaps style={{ color: muted, textAlign: "right" }}>
            Price
          </SmallCaps>
          <SmallCaps style={{ color: muted, textAlign: "right" }}>
            Yield
          </SmallCaps>
          <SmallCaps style={{ color: muted, textAlign: "right" }}>
            Income
          </SmallCaps>
          <SmallCaps style={{ color: muted, textAlign: "center" }}>
            Confirm
          </SmallCaps>
          <SmallCaps style={{ color: muted, textAlign: "center" }}>
            VIP {month.slice(5)}
          </SmallCaps>
        </div>

        {filtered.map((p, idx) => (
          <div
            key={p.internal_code}
            onClick={() => router.push(`/properties/${p.internal_code}`)}
            className="grid items-center cursor-pointer transition-colors"
            style={{
              gridTemplateColumns:
                "84px minmax(0, 1.8fr) minmax(0, 1.6fr) 1fr 1fr 0.9fr 84px 96px",
              padding: "20px",
              borderBottom:
                idx === filtered.length - 1 ? "none" : `1px solid ${rule}`,
              background: paper,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = cream;
              // Warm the detail route so the click navigates near-instantly.
              router.prefetch(`/properties/${p.internal_code}`);
            }}
            onMouseLeave={(e) => (e.currentTarget.style.background = paper)}
          >
            <div
              style={{
                fontFamily: fontMono,
                fontSize: "0.82rem",
                color: gold,
                fontWeight: 600,
              }}
            >
              {p.internal_code}
            </div>

            <div style={{ minWidth: 0 }}>
              {p.source_status && (
                <div className="mb-1">
                  <StatusChip status={p.source_status} />
                </div>
              )}
              <div
                style={{
                  fontFamily: fontDisplay,
                  fontSize: "1.15rem",
                  color: ink,
                  lineHeight: 1.2,
                  fontWeight: 500,
                }}
              >
                {propertyLocation(p)}
              </div>
              <div
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.82rem",
                  color: muted,
                  marginTop: 2,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {p.asset_class}
              </div>
            </div>

            {/* Opportunities (the source listing's OPPORTUNITIES column, via incoming_listings.description) */}
            <div
              style={{
                fontFamily: fontBody,
                fontSize: "0.82rem",
                color: p.description ? ink : muted,
                lineHeight: 1.4,
                display: "-webkit-box",
                WebkitLineClamp: 3,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {p.description || "—"}
            </div>

            <div
              style={{
                fontFamily: fontMono,
                fontSize: "1rem",
                color: ink,
                textAlign: "right",
                fontWeight: 500,
              }}
            >
              {fmtCurrency(p.price)}
            </div>
            <div
              style={{
                fontFamily: fontMono,
                fontSize: "1rem",
                textAlign: "right",
                color: p.yield >= 0.06 ? good : ink,
                fontWeight: 500,
              }}
            >
              {fmtPct(p.yield)}
            </div>
            <div
              style={{
                fontFamily: fontMono,
                fontSize: "0.95rem",
                textAlign: "right",
                color: ink,
              }}
            >
              {fmtCurrency(p.income)}
            </div>

            <div
              className="flex justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => toggleConfirm(p.internal_code, isConfirmed(p))}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  padding: 4,
                }}
                aria-label="Confirm AI rating"
                aria-pressed={isConfirmed(p)}
              >
                {isConfirmed(p) ? (
                  <CheckCircle2
                    size={22}
                    strokeWidth={1.5}
                    style={{ color: good }}
                  />
                ) : (
                  <Circle size={22} strokeWidth={1.5} style={{ color: rule }} />
                )}
              </button>
            </div>

            <div
              className="flex justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                onClick={() => togglePublish(p)}
                aria-pressed={isPublished(p)}
                title={isPublished(p) ? `On the ${fmtMonth(month)} VIP list` : `Add to the ${fmtMonth(month)} VIP list`}
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.66rem",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  padding: "5px 10px",
                  cursor: "pointer",
                  border: `1px solid ${isPublished(p) ? gold : rule}`,
                  background: isPublished(p) ? gold : "transparent",
                  color: isPublished(p) ? cream : muted,
                  whiteSpace: "nowrap",
                }}
              >
                {isPublished(p) ? "On list" : "Publish"}
              </button>
            </div>
          </div>
        ))}
      </div>

      <div
        className="mt-6 flex items-start gap-3"
        style={{ color: muted, fontFamily: fontBody, fontSize: "0.78rem" }}
      >
        <span style={{ fontStyle: "italic", maxWidth: "60rem" }}>
          Each listing is researched and confirmed by management before it is
          published to a month&rsquo;s VIP list.
        </span>
      </div>
    </div>
  );
}
