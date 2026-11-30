"use client";

// The analysis offer, shown once a member has selected a property.
//
// COPY IS MISH'S, taken verbatim from her live pages so the portal and the
// Kartra checkout say the same thing:
//   /page/property-analysis        — the $295 + GST analysis and what it includes
//   /page/property-analysis-3pack  — "Yes, add 2 more analyses for $400 + GST"
//
// ⚠️ Her list promises a full financial model and a loan/paydown projection.
// The portal's generated report does NOT produce those — that engine was
// removed in July because every figure in it was an assumption. So this copy
// only holds if Mish completes each analysis by hand. Flagged, kept as written
// on instruction (Ilong, 2026-09-20).
//
// Checkout is Stripe, in the portal (Jan and Nissan, 2026-09-21). The session
// carries the Supabase user id and the property id, so a payment identifies
// itself and can never be orphaned. Under PAYMENTS_PROVIDER=kartra it instead
// records the selection first (/api/analysis/intent), because a Kartra checkout
// URL is identical for every buyer and carries no property.
import React, { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { SmallCaps } from "@/components/ui/primitives";
import { ink, cream, paper, gold, rule, muted, fontDisplay, fontBody } from "@/lib/design/tokens";

export type AnalysisChoice = "single" | "pack";

/** Verbatim from /page/property-analysis. */
const INCLUDED = [
  "Full financial model: true net yield and cash flow after all costs",
  "Loan + paydown projection (using our CRE loan calculator)",
  "Lease and tenant risk review",
  "Our 25-point commercial due-diligence check",
  "A plain-English verdict: pursue, renegotiate, or walk away",
  "Delivered as a clear one-page summary + the full workings",
];

export function AnalysisOffer({
  propertyCode,
  propertyLabel,
  provider = "stripe",
}: {
  propertyCode: string;
  propertyLabel: string;
  /** "stripe" checks out in the portal; "kartra" hands off to Mish's checkout. */
  provider?: "stripe" | "kartra";
  /** Kept for callers that still pass display prices; Mish's own figures are used. */
  singlePrice?: string;
  packPrice?: string;
  packSaving?: string;
}) {
  const [busy, setBusy] = useState<AnalysisChoice | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function go(kind: AnalysisChoice) {
    setBusy(kind);
    setError(null);
    try {
      // Stripe: create a Checkout Session carrying the user id and property id,
      // so the payment identifies itself. Kartra: record the selection first,
      // because its checkout URL cannot carry either.
      const res =
        provider === "stripe"
          ? await fetch("/api/stripe/checkout", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ kind: "analysis", analysis: kind, propertyCode }),
            })
          : await fetch("/api/analysis/intent", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ propertyCode, kind }),
            });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !body.url) throw new Error(body.error ?? "Could not open checkout.");
      window.location.assign(body.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(null);
    }
  }

  return (
    <div style={{ background: paper, border: `1px solid ${rule}`, padding: "30px 26px" }}>
      <div style={{ textAlign: "center" }}>
        <SmallCaps style={{ color: gold }}>Commercial property financial analysis</SmallCaps>
        <div
          style={{
            fontFamily: fontDisplay,
            fontSize: "1.45rem",
            color: ink,
            fontWeight: 500,
            marginTop: 8,
            lineHeight: 1.25,
          }}
        >
          Know the real numbers on {propertyLabel} before you offer
        </div>
        <div
          style={{
            fontFamily: fontDisplay,
            fontSize: "2rem",
            color: ink,
            fontWeight: 500,
            marginTop: 14,
          }}
        >
          AUD $295.00 <span style={{ fontSize: "1rem", color: muted }}>+ GST</span>
        </div>
        <div
          style={{
            fontFamily: fontBody,
            fontSize: "0.82rem",
            color: muted,
            marginTop: 4,
          }}
        >
          $324.50 including GST — the amount you&rsquo;ll be charged
        </div>
      </div>

      <ul
        style={{
          listStyle: "none",
          padding: 0,
          margin: "22px auto 0",
          maxWidth: "36rem",
          display: "grid",
          gap: 9,
        }}
      >
        {INCLUDED.map((item) => (
          <li
            key={item}
            style={{
              display: "grid",
              gridTemplateColumns: "18px 1fr",
              gap: 10,
              fontFamily: fontBody,
              fontSize: "0.88rem",
              color: ink,
              lineHeight: 1.5,
            }}
          >
            <Check size={14} style={{ color: gold, marginTop: 4 }} />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <p
        style={{
          fontFamily: fontBody,
          fontSize: "0.82rem",
          color: muted,
          textAlign: "center",
          marginTop: 18,
        }}
      >
        It will be available to you immediately.
      </p>

      {error && (
        <div
          role="alert"
          style={{
            fontFamily: fontBody,
            fontSize: "0.82rem",
            color: "#8B2C2C",
            marginTop: 14,
            textAlign: "center",
          }}
        >
          {error}
        </div>
      )}

      <div style={{ textAlign: "center", marginTop: 20 }}>
        <button
          onClick={() => go("single")}
          disabled={busy !== null}
          style={{
            fontFamily: fontBody,
            fontSize: "0.82rem",
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            fontWeight: 600,
            background: gold,
            color: "#FFFFFF",
            padding: "14px 32px",
            border: "none",
            cursor: busy ? "wait" : "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          {busy === "single" && <Loader2 size={14} className="animate-spin" />}
          {busy === "single" ? "Opening checkout…" : "Analyse My Property"}
        </button>
      </div>

      {/* The upsell, in Mish's words. On Kartra this appears after the single is
          paid for; she asked on the call for it to come BEFORE payment. */}
      <div
        style={{
          marginTop: 26,
          paddingTop: 22,
          borderTop: `1px solid ${rule}`,
          textAlign: "center",
        }}
      >
        <SmallCaps style={{ color: gold }}>Looking at more than one?</SmallCaps>
        <p
          style={{
            fontFamily: fontBody,
            fontSize: "0.88rem",
            color: ink,
            maxWidth: "34rem",
            margin: "10px auto 0",
            lineHeight: 1.6,
          }}
        >
          Regular price <strong>AUD $295.00 each = $590</strong>.{" "}
          <strong style={{ color: ink }}>Add two more analyses for $400 + GST only</strong> — no
          pressure, use them whenever a deal appears.
        </p>
        <p
          style={{
            fontFamily: fontBody,
            fontSize: "0.78rem",
            color: muted,
            marginTop: 8,
          }}
        >
          Within the next 30 days, you need to give us the two more properties.
        </p>
        <button
          onClick={() => go("pack")}
          disabled={busy !== null}
          style={{
            fontFamily: fontBody,
            fontSize: "0.8rem",
            letterSpacing: "0.03em",
            fontWeight: 700,
            background: ink,
            color: cream,
            padding: "14px 30px",
            border: `1px solid ${ink}`,
            cursor: busy ? "wait" : "pointer",
            marginTop: 16,
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          {busy === "pack" && <Loader2 size={14} className="animate-spin" />}
          {busy === "pack"
            ? "Opening checkout…"
            : "Yes, add 2 more analyses for $400 + GST"}
        </button>
        <p
          style={{
            fontFamily: fontBody,
            fontSize: "0.78rem",
            color: muted,
            marginTop: 10,
          }}
        >
          <strong style={{ color: ink }}>$440.00</strong> including GST, covering all three
          analyses. Bought one at a time they would cost $973.50.
        </p>
      </div>

      <p
        style={{
          fontFamily: fontBody,
          fontSize: "0.72rem",
          color: muted,
          marginTop: 20,
          textAlign: "center",
        }}
      >
        Secure checkout. We&rsquo;ll start on {propertyLabel} as soon as your payment clears.
      </p>
    </div>
  );
}
