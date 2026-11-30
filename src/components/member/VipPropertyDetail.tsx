"use client";

// Elite member property detail — the real property data from the sheet + source
// link, and the Due-Diligence report + Executive Summary, generated on demand.
//
// The "Numbers Report" (loan/paydown model) was REMOVED (2026-07-12): only price
// and income came from the sheet — LVR 65%, 6% interest, 5% management, 18%
// outgoings and 3% rent growth were all hard-coded assumptions, never tuned, so
// the stats and the 10-year Year/Rent/Interest/Cashflow/Debt table were modelled
// figures presented as data (and rendered as zeros for the rows whose sheet
// price/income are 0).
import React, { useState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, Sparkles, FileText } from "lucide-react";
import { SmallCaps, Rule, Stat } from "@/components/ui/primitives";
import { Markdown } from "@/components/ui/Markdown";
import { AnalysisOffer } from "@/components/member/AnalysisOffer";
import { AnalysisBridge } from "@/components/member/AnalysisBridge";
import { fmtCurrency, fmtPct } from "@/lib/format";
import {
  ink,
  cream,
  paper,
  gold,
  rule,
  muted,
  good,
  fontDisplay,
  fontBody,
} from "@/lib/design/tokens";
import type { Property, PropertyReport } from "@/lib/types";

export function VipPropertyDetail({
  property,
  report,
  entitled = false,
  credits = 0,
  creditsExpireAt = null,
  pricing,
  offerMode = "portal",
  provider = "stripe",
}: {
  property: Property;
  report: PropertyReport | null;
  /** Has this member paid for an analysis of this property? */
  entitled?: boolean;
  /** Unused analyses left over from the pack. */
  credits?: number;
  creditsExpireAt?: string | null;
  pricing?: { single: string; pack: string; packSaving: string };
  /** "kartra" sends them to Mish's sales page; "portal" shows the offer here. */
  offerMode?: "kartra" | "portal";
  provider?: "stripe" | "kartra";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  async function generate() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/properties/${property.internal_code}/report`, {
        method: "POST",
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        async?: boolean;
        message?: string;
      };
      if (!res.ok) {
        throw new Error(body.error ?? "Report generation failed.");
      }
      if (body.async) {
        // Generating in the background — the member will be emailed when ready.
        setNotice(body.message ?? "Thank you — we're preparing your report and will email it to you when it's ready.");
        startTransition(() => router.refresh());
      } else {
        // Synchronous: the report is ready now.
        startTransition(() => router.refresh());
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  // Paid gate. Either they've bought this property, or they hold a credit from
  // the pack that can be spent on it — otherwise they see the offer.
  const canGenerate = entitled || credits > 0;
  const complete = report?.status === "complete";
  // Background generation in progress (requested but not yet complete/failed).
  const pending = notice != null || report?.status === "generating";

  // Generation takes a minute or two in the background, and the page is
  // server-rendered — so without this it sits on "being prepared" until the
  // member happens to reload, even though the report is ready and the email
  // has already gone out. Poll while it is running and refresh when it lands.
  useEffect(() => {
    if (!pending || complete) return;

    let stopped = false;
    // Generation runs ~30-90s; give up after 10 minutes rather than polling a
    // stuck job forever.
    const deadline = Date.now() + 10 * 60 * 1000;

    async function check() {
      if (stopped || Date.now() > deadline) return;
      try {
        const res = await fetch(`/api/properties/${property.internal_code}/report`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const body = (await res.json()) as { report?: { status?: string } | null };
        const status = body.report?.status;
        if (status === "complete" || status === "failed") {
          stopped = true;
          window.clearInterval(timer);
          setNotice(null);
          startTransition(() => router.refresh());
        }
      } catch {
        // Offline or a blip — the next tick tries again.
      }
    }

    const timer = window.setInterval(check, 8000);
    check();
    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [pending, complete, property.internal_code, router, startTransition]);
  // Mish: "once they select the property in there, they should be directed
  // straight to the payment". For anyone who hasn't paid, the offer leads —
  // above the property facts, not buried under them.
  const showOffer = !complete && !pending && !canGenerate;
  const offer =
    offerMode === "portal" ? (
      <AnalysisOffer
        propertyCode={property.internal_code}
        propertyLabel={property.internal_code}
        provider={provider}
        singlePrice={pricing?.single ?? "$324.50"}
        packPrice={pricing?.pack ?? "$764.50"}
        packSaving={pricing?.packSaving ?? "save $209"}
      />
    ) : (
      <AnalysisBridge
        propertyCode={property.internal_code}
        propertyLabel={property.internal_code}
      />
    );

  return (
    <div className="max-w-5xl mx-auto px-6 lg:px-10 py-8">
      <button
        onClick={() => router.push("/vip")}
        className="flex items-center gap-2 mb-6"
        style={{ background: "none", border: "none", cursor: "pointer", color: muted, fontFamily: fontBody, fontSize: "0.8rem" }}
      >
        <ArrowLeft size={14} /> Back to VIP list
      </button>

      {/* Hero */}
      <SmallCaps style={{ color: gold }}>{property.internal_code} · {property.asset_class}</SmallCaps>
      <h1
        style={{
          fontFamily: fontDisplay,
          fontSize: "2.3rem",
          color: ink,
          lineHeight: 1.1,
          letterSpacing: "-0.02em",
          marginTop: 6,
          fontWeight: 500,
        }}
      >
        {property.address ?? `${property.suburb ?? ""}, ${property.state ?? ""}`}
      </h1>
      {/* Two different things, and they were previously conflated: im_url is the
          Information Memorandum (usually a Drive file) while the actual listing
          page lives on the source listing's web_url. Labelling the IM "View
          source listing" sent members to a PDF expecting realcommercial. */}
      <div className="flex items-center gap-5 flex-wrap mt-3">
        {property.source_url && (
          <a
            href={property.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2"
            style={{ fontFamily: fontBody, fontSize: "0.82rem", color: good }}
          >
            <ExternalLink size={14} /> View source listing
          </a>
        )}
        {property.im_url && (
          <a
            href={property.im_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2"
            style={{ fontFamily: fontBody, fontSize: "0.82rem", color: good }}
          >
            <FileText size={14} /> Information memorandum
          </a>
        )}
      </div>

      {showOffer && <div className="mt-6">{offer}</div>}

      <div className="grid grid-cols-3 gap-6 mt-6">
        <Stat label="Price" value={fmtCurrency(property.price)} />
        <Stat label="Net income" value={fmtCurrency(property.income)} />
        <Stat label="Yield" value={fmtPct(property.yield)} accent={property.yield >= 0.06 ? good : ink} />
      </div>

      {(property.description || property.summary) && (
        <div style={{ marginTop: 20, maxWidth: "48rem" }}>
          <SmallCaps style={{ color: muted }}>Opportunities</SmallCaps>
          <p style={{ fontFamily: fontBody, fontSize: "0.95rem", color: ink, lineHeight: 1.6, marginTop: 8, whiteSpace: "pre-wrap" }}>
            {property.description || property.summary}
          </p>
        </div>
      )}

      <Rule style={{ margin: "28px 0" }} />

      {/* Due-Diligence report. No "Regenerate" button for members (Mish,
          2026-07-07): once generated the report is fixed — members shouldn't be
          re-triggering generation. Reports are (re)generated admin-side only. */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <SmallCaps style={{ color: gold }}>Due-Diligence Report</SmallCaps>
      </div>

      {error && (
        <div role="alert" style={{ background: "#FBEAE9", border: "1px solid #D99", color: "#8B2C2C", fontFamily: fontBody, fontSize: "0.82rem", padding: "10px 16px", marginTop: 12 }}>
          {error}
        </div>
      )}

      {!complete && pending ? (
        <div style={{ background: paper, border: `1px solid ${rule}`, padding: "32px 24px", textAlign: "center", marginTop: 14 }}>
          <FileText size={26} strokeWidth={1.5} style={{ color: gold, margin: "0 auto 10px" }} />
          <div style={{ fontFamily: fontDisplay, fontSize: "1.15rem", color: ink, fontWeight: 500 }}>
            Your report is being prepared
          </div>
          <p style={{ fontFamily: fontBody, fontSize: "0.86rem", color: muted, maxWidth: "34rem", margin: "8px auto 0" }}>
            {notice ??
              "This property's due-diligence report is being prepared. We'll email it to you as soon as it's ready."}
          </p>
          <p style={{ fontFamily: fontBody, fontSize: "0.78rem", color: muted, marginTop: 10 }}>
            This page updates on its own when the report is ready — no need to refresh.
          </p>
        </div>
      ) : !complete && !canGenerate ? (
        // The offer already sits above the property facts.
        <div style={{ fontFamily: fontBody, fontSize: "0.86rem", color: muted, marginTop: 12 }}>
          Purchase an analysis to have this report prepared for you.
        </div>
      ) : !complete ? (
        <div style={{ background: paper, border: `1px solid ${rule}`, padding: "32px 24px", textAlign: "center", marginTop: 14 }}>
          <FileText size={26} strokeWidth={1.5} style={{ color: gold, margin: "0 auto 10px" }} />
          <div style={{ fontFamily: fontDisplay, fontSize: "1.15rem", color: ink, fontWeight: 500 }}>
            {entitled ? "Your analysis is ready to prepare" : "Use one of your remaining analyses"}
          </div>
          <p style={{ fontFamily: fontBody, fontSize: "0.86rem", color: muted, maxWidth: "34rem", margin: "8px auto 18px" }}>
            A full property due-diligence review — title &amp; ownership, tenancy, planning &amp; zoning, rates &amp; taxes, flood &amp; hazard, the sale process and a due-diligence checklist, plus an executive summary. It takes a little time to prepare; we'll email it to you when it's ready.
            {!entitled && credits > 0 && (
              <>
                {" "}
                <strong style={{ color: ink }}>
                  This will use 1 of your {credits} remaining {credits === 1 ? "analysis" : "analyses"}
                  {creditsExpireAt
                    ? `, which expire on ${new Date(creditsExpireAt).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}`
                    : ""}
                  .
                </strong>
              </>
            )}
          </p>
          <button
            onClick={generate}
            disabled={busy}
            style={{ fontFamily: fontBody, fontSize: "0.8rem", letterSpacing: "0.04em", textTransform: "uppercase", background: busy ? muted : ink, color: cream, padding: "11px 22px", border: "none", cursor: busy ? "wait" : "pointer", display: "inline-flex", alignItems: "center", gap: 8 }}
          >
            <Sparkles size={14} /> {busy ? "Requesting…" : "Request report"}
          </button>
          {report?.status === "failed" && report.error && (
            <div style={{ fontFamily: fontBody, fontSize: "0.78rem", color: "#9B2C2C", marginTop: 12 }}>
              Last attempt failed: {report.error}
            </div>
          )}
        </div>
      ) : (
        <div className="mt-4">
          {report?.executive_summary && (
            <div style={{ background: ink, color: cream, padding: "20px 24px", marginBottom: 22 }}>
              <SmallCaps style={{ color: gold }}>Executive Summary</SmallCaps>
              <div className="mt-2">
                <Markdown source={report.executive_summary} tone="light" />
              </div>
            </div>
          )}

          {report?.due_diligence && (
            <div style={{ background: paper, border: `1px solid ${rule}`, padding: "22px 26px" }}>
              <Markdown source={report.due_diligence} />
            </div>
          )}

          <p style={{ fontFamily: fontBody, fontSize: "0.72rem", color: muted, fontStyle: "italic", marginTop: 12 }}>
            Prepared by Revolve Commercial · revolvecommercial.com.au
          </p>
        </div>
      )}
    </div>
  );
}
