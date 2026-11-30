"use client";

// The short step between selecting a property and Mish's own sales page.
//
// Default behaviour (ANALYSIS_OFFER_MODE=kartra). The full pitch lives on
// /page/property-analysis — her page, her copy, her funnel tracking — so the
// portal deliberately does NOT repeat it here. All this does is confirm which
// property they picked, since her page says "your property" and cannot know.
//
// The click records the selection before redirecting (/api/analysis/intent), so
// when Kartra's webhook arrives carrying only an email we still know which
// property was paid for. Set ANALYSIS_OFFER_MODE=portal to show the full offer
// in the portal instead (AnalysisOffer).
import React, { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { SmallCaps } from "@/components/ui/primitives";
import { ink, paper, gold, rule, muted, fontDisplay, fontBody } from "@/lib/design/tokens";

export function AnalysisBridge({
  propertyCode,
  propertyLabel,
}: {
  propertyCode: string;
  propertyLabel: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/analysis/intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyCode, kind: "single" }),
      });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !body.url) throw new Error(body.error ?? "Could not open the offer.");
      window.location.assign(body.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        background: paper,
        border: `1px solid ${rule}`,
        padding: "28px 26px",
        textAlign: "center",
      }}
    >
      <SmallCaps style={{ color: gold }}>Property analysis</SmallCaps>

      <div
        style={{
          fontFamily: fontDisplay,
          fontSize: "1.35rem",
          color: ink,
          fontWeight: 500,
          marginTop: 8,
          lineHeight: 1.3,
        }}
      >
        Know the real numbers on {propertyLabel} before you offer
      </div>

      <p
        style={{
          fontFamily: fontBody,
          fontSize: "0.88rem",
          color: muted,
          maxWidth: "34rem",
          margin: "12px auto 0",
          lineHeight: 1.6,
        }}
      >
        We&rsquo;ll take you through what the analysis covers and what it costs. Your
        selection is saved, so we know to analyse <strong style={{ color: ink }}>{propertyLabel}</strong>{" "}
        once payment clears.
      </p>

      {error && (
        <div
          role="alert"
          style={{
            fontFamily: fontBody,
            fontSize: "0.82rem",
            color: "#8B2C2C",
            marginTop: 14,
          }}
        >
          {error}
        </div>
      )}

      <button
        onClick={go}
        disabled={busy}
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
          marginTop: 20,
        }}
      >
        {busy ? <Loader2 size={14} className="animate-spin" /> : null}
        {busy ? "Taking you there…" : "Analyse this property"}
        {!busy && <ArrowRight size={14} />}
      </button>
    </div>
  );
}
