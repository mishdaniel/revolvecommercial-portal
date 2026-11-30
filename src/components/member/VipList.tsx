"use client";

// Member-facing VIP "Pick of the Month" list — columns mirror Mish's monthly
// "Picks of the Month" sheet: Price · Income · Yield · Cashflow · Property Type ·
// Region · Opportunities · Code. Free members see the curated list with no links;
// Elite members get clickable rows into the full detail + report view.
import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Search,
  X,
  BookOpen,
  Lock,
  Download,
  ArrowDown,
  FileCheck,
} from "lucide-react";
import { SmallCaps, Rule } from "@/components/ui/primitives";
import {
  fmtCurrency,
  fmtPct,
  fmtMonth,
  fmtSignedCurrency,
  estimateCashflow,
  stateFromAddress,
} from "@/lib/format";
import {
  ink,
  cream,
  cream2,
  paper,
  gold,
  rule,
  muted,
  good,
  fontDisplay,
  fontBody,
  fontMono,
} from "@/lib/design/tokens";
import type { Property } from "@/lib/types";
import type { ResourceListing } from "@/lib/resources";

export function VipList({
  properties,
  month,
  months,
  elite,
  upgradeUrl,
  canPreview = false,
  welcome = false,
  credits = 0,
  creditsExpireAt = null,
  resources = [],
  analysisReady = [],
}: {
  properties: Property[];
  month: string;
  months: string[];
  elite: boolean;
  upgradeUrl: string;
  canPreview?: boolean;
  /** Straight off the opt-in form — show the "you're in" confirmation. */
  welcome?: boolean;
  /** Paid analyses the member has not spent yet. */
  credits?: number;
  creditsExpireAt?: string | null;
  /** Plan documents, listed once below the whole list rather than per property. */
  resources?: ResourceListing[];
  /** Ids of properties that already have a finished due-diligence analysis. */
  analysisReady?: string[];
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const unlockedResources = resources.filter((r) => r.unlocked);
  const readySet = useMemo(() => new Set(analysisReady), [analysisReady]);

  // Column order: Code · Opportunities · Region · Price · Income · Yield ·
  // Cashflow · Property Type (+ the detail arrow for Elite).
  const cols =
    "96px 2.4fr 0.6fr 0.9fr 0.9fr 0.6fr 0.9fr 1.2fr 52px";
  const danger = "#B4472E";

  // Client-side search across code, opportunities, region and property type.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return properties;
    return properties.filter((p) => {
      const hay = [
        p.internal_code,
        p.description,
        p.state,
        p.asset_class,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [properties, query]);

  return (
    <div className="max-w-6xl mx-auto px-6 lg:px-10 py-8">
      {/* Paid analyses were invisible until a member happened to open a
          property, so someone who bought the pack could let credits lapse
          without ever being told they had them. */}
      {credits > 0 && (
        <div
          className="mb-6 flex items-start justify-between flex-wrap gap-4"
          style={{
            background: paper,
            border: `1px solid ${gold}`,
            padding: "18px 22px",
          }}
        >
          <div>
            <SmallCaps style={{ color: gold }}>Analyses remaining</SmallCaps>
            <div
              style={{
                fontFamily: fontDisplay,
                fontSize: "1.2rem",
                color: ink,
                fontWeight: 500,
                marginTop: 4,
              }}
            >
              You have {credits} paid {credits === 1 ? "analysis" : "analyses"} left to use
            </div>
            <p
              style={{
                fontFamily: fontBody,
                fontSize: "0.85rem",
                color: muted,
                marginTop: 6,
                lineHeight: 1.6,
                maxWidth: "44rem",
              }}
            >
              Select any property below and we&rsquo;ll prepare its report — no further
              payment.
              {creditsExpireAt && (
                <>
                  {" "}
                  Use {credits === 1 ? "it" : "them"} by{" "}
                  <strong style={{ color: ink }}>
                    {new Date(creditsExpireAt).toLocaleDateString("en-AU", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </strong>
                  .
                </>
              )}
            </p>
          </div>
        </div>
      )}

      {welcome && (
        <div
          className="mb-6"
          style={{ background: ink, color: cream, padding: "20px 24px" }}
        >
          <SmallCaps style={{ color: gold }}>You&rsquo;re in</SmallCaps>
          <div
            style={{
              fontFamily: fontDisplay,
              fontSize: "1.5rem",
              fontWeight: 500,
              marginTop: 4,
            }}
          >
            Welcome to the Revolve VIP list.
          </div>
          <p
            style={{
              fontFamily: fontBody,
              fontSize: "0.85rem",
              color: "rgba(245,241,234,0.78)",
              marginTop: 8,
              lineHeight: 1.6,
              maxWidth: "44rem",
            }}
          >
            Your first VIP list is ready — this month&rsquo;s hand-picked deals are
            below. Got your eye on a specific property already? Don&rsquo;t offer on it
            until you know the real numbers.
          </p>
          {/* Elite upsell, carried over from the Kartra thank-you page. */}
          {!elite && (
            <>
              <p
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.85rem",
                  color: "rgba(245,241,234,0.78)",
                  marginTop: 10,
                  lineHeight: 1.6,
                  maxWidth: "44rem",
                }}
              >
                While you&rsquo;re here, consider our Elite VIP membership: the full
                filtered list every month, plus discounted analyses of opportunities.
              </p>
              <a
                href={upgradeUrl}
                {...(upgradeUrl.startsWith("/")
                  ? {}
                  : { target: "_blank", rel: "noopener noreferrer" })}
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.8rem",
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  background: gold,
                  color: ink,
                  padding: "10px 18px",
                  marginTop: 16,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                See Elite VIP membership
                <ArrowRight size={14} strokeWidth={2} />
              </a>
            </>
          )}
        </div>
      )}
      {canPreview && (
        <div
          className="flex items-center gap-3 mb-5"
          style={{ background: cream2, border: `1px solid ${rule}`, padding: "8px 14px" }}
        >
          <SmallCaps style={{ color: muted }}>Admin preview · viewing as</SmallCaps>
          {(["free", "elite"] as const).map((tier) => {
            const active = tier === "elite" ? elite : !elite;
            return (
              <button
                key={tier}
                onClick={() => router.push(`/vip?month=${month}&preview=${tier}`)}
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.72rem",
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  padding: "4px 12px",
                  cursor: "pointer",
                  border: `1px solid ${active ? ink : rule}`,
                  background: active ? ink : "transparent",
                  color: active ? cream : ink,
                }}
              >
                {tier === "free" ? "Free VIP" : "Elite VIP"}
              </button>
            );
          })}
        </div>
      )}
      {unlockedResources.length > 0 && (
        <a
          href="#resources"
          className="mb-5 flex items-center gap-3"
          style={{
            background: paper,
            border: `1px solid ${rule}`,
            borderLeft: `3px solid ${gold}`,
            padding: "14px 18px",
            textDecoration: "none",
            color: ink,
          }}
        >
          <BookOpen size={16} style={{ color: gold, flexShrink: 0 }} />
          <span style={{ fontFamily: fontBody, fontSize: "0.9rem", lineHeight: 1.6 }}>
            Your membership includes the{" "}
            <strong>
              {unlockedResources.map((r) => r.title).join(" and the ")}
            </strong>{" "}
            — download {unlockedResources.length === 1 ? "it" : "them"} below the list.
          </span>
          <ArrowDown size={15} style={{ color: gold, marginLeft: "auto", flexShrink: 0 }} />
        </a>
      )}

      <div className="flex items-end justify-between flex-wrap gap-4 mb-5">
        <div>
          <SmallCaps style={{ color: gold }}>Revolve VIP · Pick of the Month</SmallCaps>
          <h1
            style={{
              fontFamily: fontDisplay,
              fontSize: "2.6rem",
              color: ink,
              lineHeight: 1.05,
              letterSpacing: "-0.025em",
              marginTop: 6,
              fontWeight: 500,
            }}
          >
            {elite ? "Elite VIP Picks" : "Free VIP Picks"} — {fmtMonth(month)}
          </h1>
          <p
            style={{
              fontFamily: fontDisplay,
              fontStyle: "italic",
              color: muted,
              fontSize: "1.02rem",
              marginTop: 6,
              maxWidth: "44rem",
            }}
          >
            {elite
              ? "Your full commercial property list for the month — open any property for full details and a due-diligence report."
              : "This month's hand-picked commercial opportunities. Want details on any property below? Reach out and we'll take it from there."}
          </p>
        </div>

        {months.length >= 1 && (
          <div className="flex items-center gap-3">
            <SmallCaps style={{ color: muted }}>Month</SmallCaps>
            <select
              value={month}
              onChange={(e) => router.push(`/vip?month=${e.target.value}`)}
              style={{
                fontFamily: fontBody,
                fontSize: "0.82rem",
                padding: "6px 12px",
                border: `1px solid ${rule}`,
                background: paper,
                color: ink,
              }}
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {fmtMonth(m)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <Rule style={{ marginBottom: 20 }} />

      {properties.length > 0 && (
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          <div
            className="flex items-center gap-2"
            style={{
              flex: "1 1 260px",
              maxWidth: 420,
              border: `1px solid ${rule}`,
              background: paper,
              padding: "8px 12px",
            }}
          >
            <Search size={15} strokeWidth={1.7} style={{ color: muted, flexShrink: 0 }} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by code, region, property type or opportunity…"
              aria-label="Search properties"
              style={{
                border: "none",
                outline: "none",
                background: "transparent",
                width: "100%",
                fontFamily: fontBody,
                fontSize: "0.86rem",
                color: ink,
              }}
            />
            {query && (
              <button
                onClick={() => setQuery("")}
                aria-label="Clear search"
                style={{ border: "none", background: "transparent", cursor: "pointer", color: muted, display: "inline-flex" }}
              >
                <X size={15} strokeWidth={1.7} />
              </button>
            )}
          </div>
          {query && (
            <span style={{ fontFamily: fontMono, fontSize: "0.76rem", color: muted }}>
              {filtered.length} match{filtered.length === 1 ? "" : "es"}
            </span>
          )}
        </div>
      )}

      {properties.length === 0 ? (
        <div
          style={{
            background: paper,
            border: `1px solid ${rule}`,
            padding: "40px 24px",
            textAlign: "center",
            fontFamily: fontBody,
            color: muted,
          }}
        >
          No properties have been published for {fmtMonth(month)} yet. Please check back soon.
        </div>
      ) : filtered.length === 0 ? (
        <div
          style={{
            background: paper,
            border: `1px solid ${rule}`,
            padding: "40px 24px",
            textAlign: "center",
            fontFamily: fontBody,
            color: muted,
          }}
        >
          No properties match “{query}”.
        </div>
      ) : (
        <div style={{ background: paper, border: `1px solid ${rule}`, overflowX: "auto" }}>
          <div style={{ minWidth: 1062 }}>
          <div
            className="grid items-center"
            style={{
              gridTemplateColumns: cols,
              padding: "12px 20px",
              borderBottom: `1px solid ${rule}`,
              background: cream2,
              gap: 12,
            }}
          >
            <SmallCaps style={{ color: muted }}>Code</SmallCaps>
            <SmallCaps style={{ color: muted }}>Opportunities</SmallCaps>
            <SmallCaps style={{ color: muted }}>Region</SmallCaps>
            <SmallCaps style={{ color: muted, textAlign: "right" }}>Price</SmallCaps>
            <SmallCaps style={{ color: muted, textAlign: "right" }}>Income</SmallCaps>
            <SmallCaps style={{ color: muted, textAlign: "right" }}>Yield</SmallCaps>
            <SmallCaps style={{ color: muted, textAlign: "right" }}>Cashflow</SmallCaps>
            <SmallCaps style={{ color: muted }}>Property Type</SmallCaps>
            <span />
          </div>

          {filtered.map((p, idx) => {
            const open = () => router.push(`/vip/${p.internal_code}`);
            const cashflow = estimateCashflow(p.price, p.income);
            const region = p.state ?? stateFromAddress(p.address) ?? "—";
            // The "Opportunities" column reads the source listing's OPPORTUNITIES
            // sheet column (via incoming_listings.description); empty renders empty.
            const opportunities = p.description ?? "";
            return (
              <div
                key={p.internal_code}
                onClick={open}
                className="grid items-center"
                style={{
                  gridTemplateColumns: cols,
                  padding: "18px 20px",
                  gap: 12,
                  borderBottom: idx === filtered.length - 1 ? "none" : `1px solid ${rule}`,
                  background: paper,
                  cursor: "pointer",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.background = cream)}
                onMouseLeave={(e) => (e.currentTarget.style.background = paper)}
              >
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6 }}>
                  <span style={{ fontFamily: fontMono, fontSize: "0.82rem", color: gold, fontWeight: 600 }}>
                    {p.internal_code}
                  </span>
                  {readySet.has(p.id) && (
                    <span
                      title="A due-diligence analysis is ready for this property"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        fontFamily: fontBody,
                        fontSize: "0.6rem",
                        fontWeight: 700,
                        letterSpacing: "0.04em",
                        textTransform: "uppercase",
                        color: good,
                        border: `1px solid ${good}`,
                        borderRadius: 4,
                        padding: "2px 6px",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <FileCheck size={10} /> Analysis
                    </span>
                  )}
                </div>

                <div
                  style={{
                    fontFamily: fontBody,
                    fontSize: "0.84rem",
                    color: opportunities ? ink : muted,
                    lineHeight: 1.45,
                    minWidth: 0,
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                  }}
                >
                  {opportunities}
                </div>

                <div style={{ fontFamily: fontBody, fontSize: "0.84rem", color: ink }}>
                  {region}
                </div>

                <div style={{ fontFamily: fontMono, fontSize: "0.95rem", color: ink, textAlign: "right", fontWeight: 500 }}>
                  {fmtCurrency(p.price)}
                </div>
                <div style={{ fontFamily: fontMono, fontSize: "0.9rem", color: ink, textAlign: "right" }}>
                  {fmtCurrency(p.income)}
                </div>
                <div
                  style={{
                    fontFamily: fontMono,
                    fontSize: "0.95rem",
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
                    fontSize: "0.9rem",
                    textAlign: "right",
                    color: cashflow < 0 ? danger : ink,
                  }}
                >
                  {fmtSignedCurrency(cashflow)}
                </div>

                <div style={{ fontFamily: fontBody, fontSize: "0.84rem", color: p.asset_class ? ink : muted, lineHeight: 1.35, minWidth: 0 }}>
                  {p.asset_class || "—"}
                </div>

                {/* Selecting a property is the first step of Mish's flow —
                    "they can look at the properties and we should let them
                    select the property there … and then get them to pay for it". */}
                <div className="flex justify-center">
                  {elite ? (
                    <ArrowRight size={18} strokeWidth={1.5} style={{ color: gold }} />
                  ) : (
                    <span
                      title="Analyse this property"
                      style={{
                        fontFamily: fontBody,
                        fontSize: "0.62rem",
                        fontWeight: 700,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        color: gold,
                        border: `1px solid ${gold}`,
                        borderRadius: 2,
                        padding: "4px 7px",
                        whiteSpace: "nowrap",
                      }}
                    >
                      Analyse
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          </div>
        </div>
      )}

      {resources.length > 0 && (
        <section
          id="resources"
          className="mt-8"
          style={{ background: paper, border: `1px solid ${rule}`, padding: "24px 26px" }}
        >
          <SmallCaps style={{ color: gold }}>Included with your membership</SmallCaps>
          <p
            style={{
              fontFamily: fontBody,
              fontSize: "0.9rem",
              color: muted,
              marginTop: 8,
              lineHeight: 1.7,
              maxWidth: "48rem",
            }}
          >
            Read these alongside any property above. Yours to keep, for as long as your
            plan runs — we have emailed them to you as well.
          </p>

          <div style={{ marginTop: 18 }}>
            {resources.map((res, i) => (
              <div
                key={res.slug}
                className="flex items-start justify-between flex-wrap gap-4"
                style={{
                  borderTop: i === 0 ? "none" : `1px solid ${rule}`,
                  paddingTop: i === 0 ? 0 : 18,
                  marginTop: i === 0 ? 0 : 18,
                  opacity: res.unlocked ? 1 : 0.55,
                }}
              >
                <div style={{ maxWidth: "36rem" }}>
                  <div
                    style={{
                      fontFamily: fontDisplay,
                      fontSize: "1.1rem",
                      color: ink,
                      fontWeight: 500,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    {res.unlocked ? (
                      <BookOpen size={15} style={{ color: gold }} />
                    ) : (
                      <Lock size={14} style={{ color: muted }} />
                    )}
                    {res.title}
                  </div>
                  <p
                    style={{
                      fontFamily: fontBody,
                      fontSize: "0.88rem",
                      color: muted,
                      marginTop: 6,
                      lineHeight: 1.7,
                    }}
                  >
                    {res.blurb}{" "}
                    <span style={{ whiteSpace: "nowrap" }}>PDF · {res.pages} pages</span>
                  </p>
                </div>

                {res.unlocked ? (
                  <a
                    href={`/api/resources/${res.slug}`}
                    style={{
                      fontFamily: fontBody,
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      letterSpacing: "0.03em",
                      background: gold,
                      color: "#FFFFFF",
                      borderRadius: 6,
                      padding: "11px 18px",
                      textDecoration: "none",
                      whiteSpace: "nowrap",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <Download size={14} /> Download
                  </a>
                ) : (
                  <span
                    style={{
                      fontFamily: fontBody,
                      fontSize: "0.82rem",
                      fontWeight: 600,
                      color: muted,
                      whiteSpace: "nowrap",
                      alignSelf: "center",
                    }}
                  >
                    Included with <span style={{ color: gold }}>{res.minPlan}</span>
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* "For more information" CTA — points to the landing page, not a payment page. */}
      <div
        className="mt-6 flex items-center justify-between flex-wrap gap-4"
        style={{ background: ink, color: cream, padding: "20px 24px" }}
      >
        <div style={{ maxWidth: "40rem" }}>
          <div style={{ fontFamily: fontDisplay, fontSize: "1.15rem", fontWeight: 500 }}>
            {elite ? "Want the full due-diligence report on a property?" : "Interested in a property above?"}
          </div>
          <div style={{ fontFamily: fontBody, fontSize: "0.84rem", color: "rgba(245,241,234,0.75)", marginTop: 4 }}>
            {elite
              ? "Open a property above to view links, the numbers and a full due-diligence report."
              : "Want the full picture on these opportunities? Find out how Elite membership works and what's included."}
          </div>
        </div>
        {elite ? (
          <span
            style={{
              fontFamily: fontBody,
              fontSize: "0.8rem",
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              color: "rgba(245,241,234,0.7)",
              whiteSpace: "nowrap",
            }}
          >
            Elite access active
          </span>
        ) : (
          <a
            href={upgradeUrl}
            {...(upgradeUrl.startsWith("/")
              ? {}
              : { target: "_blank", rel: "noopener noreferrer" })}
            style={{
              fontFamily: fontBody,
              fontSize: "0.8rem",
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              background: gold,
              color: ink,
              padding: "10px 18px",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              whiteSpace: "nowrap",
            }}
          >
            See Elite VIP membership
            <ArrowRight size={14} strokeWidth={2} />
          </a>
        )}
      </div>
    </div>
  );
}
