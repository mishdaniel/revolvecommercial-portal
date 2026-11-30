"use client";

// Property detail — hero + management confirm + financial calculator + area
// news + lease upload.
import React, { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  FileText,
  MapPin,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { SmallCaps, Rule, StatusChip } from "@/components/ui/primitives";
import { DocumentUpload } from "@/components/properties/DocumentUpload";
import { fmtCurrency, fmtPct, suburbFromAddress, stateFromAddress } from "@/lib/format";
import {
  ink,
  ink2,
  cream,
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
import type { Property, DocumentRecord } from "@/lib/types";

export function PropertyDetail({
  property,
  documents,
  canConfirm,
}: {
  property: Property;
  documents: DocumentRecord[];
  canConfirm: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [confirmed, setConfirmed] = useState(property.confirmed);

  // Warm the list route so "Back to VIP picks" navigates instantly.
  useEffect(() => {
    router.prefetch("/picks");
  }, [router]);

  // Many sheet-imported rows have no parsed suburb/state (the address is a raw
  // slug) — derive them so the hero never renders a bare ", ".
  const locSuburb = property.suburb?.trim() || suburbFromAddress(property.address);
  const locState = property.state?.trim()?.toUpperCase() || stateFromAddress(property.address);

  // Editable editorial fields shown to VIP members (not in the master sheet).
  const [summary, setSummary] = useState(property.summary ?? "");
  const [assetClass, setAssetClass] = useState(property.asset_class ?? "");
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsMsg, setDetailsMsg] = useState<string | null>(null);

  async function toggleConfirm() {
    setConfirmed((c) => !c); // optimistic
    await fetch(`/api/properties/${property.internal_code}/confirm`, { method: "POST" });
    startTransition(() => router.refresh());
  }

  async function saveDetails() {
    setSavingDetails(true);
    setDetailsMsg(null);
    const res = await fetch(`/api/properties/${property.internal_code}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ summary, asset_class: assetClass }),
    });
    setSavingDetails(false);
    if (!res.ok) {
      setDetailsMsg(res.status === 403 ? "You don't have permission." : "Couldn't save.");
      return;
    }
    setDetailsMsg("Saved");
    startTransition(() => router.refresh());
  }

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
      <button
        onClick={() => router.push("/picks")}
        className="inline-flex items-center gap-2 mb-6"
        style={{ fontFamily: fontBody, color: muted, fontSize: "0.85rem", background: "none", border: "none", cursor: "pointer" }}
      >
        <ArrowLeft size={14} strokeWidth={1.5} />
        <span style={{ borderBottom: `1px dotted ${muted}` }}>Back to VIP picks</span>
      </button>

      {/* Hero */}
      <div className="grid lg:grid-cols-3 gap-10 mb-10">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-3 mb-3 flex-wrap">
            {property.source_status && <StatusChip status={property.source_status} />}
            <span style={{ fontFamily: fontMono, fontSize: "0.78rem", color: muted }}>Code {property.internal_code}</span>
            <span style={{ color: rule }}>&middot;</span>
            <span style={{ fontFamily: fontBody, fontSize: "0.85rem", color: muted }}>{property.asset_class}</span>
          </div>

          <h1 style={{ fontFamily: fontDisplay, fontSize: "3rem", color: ink, lineHeight: 1.02, letterSpacing: "-0.025em", fontWeight: 500 }}>
            {locSuburb || locState ? (
              <>
                {locSuburb}
                {locSuburb && locState ? ", " : ""}
                {locState && <span style={{ fontStyle: "italic", color: gold }}>{locState}</span>}
              </>
            ) : (
              property.address ?? "—"
            )}
          </h1>

          <div className="flex items-center gap-2 mt-4" style={{ color: muted, fontFamily: fontBody, fontSize: "0.92rem" }}>
            <MapPin size={14} strokeWidth={1.5} />
            {property.address}
          </div>

          {property.summary && (
            <p style={{ fontFamily: fontDisplay, fontSize: "1.15rem", lineHeight: 1.55, color: ink2, marginTop: 24, maxWidth: "44rem", fontStyle: "italic" }}>
              {property.summary}
            </p>
          )}

          <div className="flex flex-wrap gap-3 mt-6">
            {property.im_url && (
              <a
                href={property.im_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2"
                style={{ fontFamily: fontBody, fontSize: "0.82rem", padding: "9px 16px", border: `1px solid ${ink}`, color: ink, fontWeight: 500 }}
              >
                <FileText size={14} strokeWidth={1.5} />
                View Listing on RealCommercial
                <ArrowUpRight size={13} strokeWidth={1.5} />
              </a>
            )}
          </div>
        </div>

        {/* Headline figures */}
        <div style={{ background: ink, color: cream, padding: "28px 26px" }}>
          <SmallCaps style={{ color: goldLight }}>Headline figures</SmallCaps>
          <div className="mt-4 space-y-4">
            <div>
              <FigureLabel>Asking price</FigureLabel>
              <div style={{ fontFamily: fontMono, fontSize: "1.6rem", color: cream, fontWeight: 500, marginTop: 2 }}>{fmtCurrency(property.price)}</div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <FigureLabel>Yield</FigureLabel>
                <div style={{ fontFamily: fontMono, fontSize: "1.25rem", color: goldLight, fontWeight: 500, marginTop: 2 }}>{fmtPct(property.yield)}</div>
              </div>
              <div>
                <FigureLabel>Income p.a.</FigureLabel>
                <div style={{ fontFamily: fontMono, fontSize: "1.25rem", color: cream, fontWeight: 500, marginTop: 2 }}>{fmtCurrency(property.income)}</div>
              </div>
              <div>
                <FigureLabel>State</FigureLabel>
                <div style={{ fontFamily: fontMono, fontSize: "1.25rem", color: cream, fontWeight: 500, marginTop: 2 }}>{property.state}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Rule />

      {/* Management & documents */}
      <section className="py-10">
        <div className="grid lg:grid-cols-3 gap-10">
          <div>
            <SmallCaps style={{ color: gold }}>Section I</SmallCaps>
            <h2 style={{ fontFamily: fontDisplay, fontSize: "2rem", color: ink, lineHeight: 1.1, marginTop: 6, fontWeight: 500, letterSpacing: "-0.02em" }}>
              Management
            </h2>
            <p style={{ fontFamily: fontBody, color: muted, fontSize: "0.92rem", marginTop: 12, lineHeight: 1.55 }}>
              Confirm this property once you&rsquo;re happy with it, then attach any supporting documents.
            </p>

            {/* Admin confirmation */}
            <div className="mt-8 p-4" style={{ border: `1px dashed ${rule}`, background: paper }}>
              <SmallCaps style={{ color: muted }}>Management confirmation</SmallCaps>
              <button
                onClick={canConfirm ? toggleConfirm : undefined}
                disabled={!canConfirm}
                className="flex items-center gap-3 mt-3"
                style={{ background: "none", border: "none", cursor: canConfirm ? "pointer" : "not-allowed", padding: 0, opacity: canConfirm ? 1 : 0.6 }}
              >
                {confirmed ? (
                  <CheckCircle2 size={20} strokeWidth={1.5} style={{ color: good }} />
                ) : (
                  <Circle size={20} strokeWidth={1.5} style={{ color: rule }} />
                )}
                <span style={{ fontFamily: fontBody, fontSize: "0.9rem", color: ink }}>
                  {confirmed ? "Confirmed by management" : "Confirm property"}
                </span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-2">
            {/* Opportunity + asset type — the editorial fields VIP members see.
                Not in the master sheet, so entered here after approval. */}
            <SmallCaps style={{ color: gold }}>Opportunity — shown to VIP members</SmallCaps>
            <p style={{ fontFamily: fontBody, color: muted, fontSize: "0.82rem", marginTop: 8, lineHeight: 1.5 }}>
              This is the description members see on the VIP list. It isn&rsquo;t imported from the
              spreadsheet, so write it here.
            </p>

            <div className="mt-4" style={{ opacity: canConfirm ? 1 : 0.6 }}>
              <EditLabel>Asset type</EditLabel>
              <input
                value={assetClass}
                onChange={(e) => setAssetClass(e.target.value)}
                disabled={!canConfirm}
                placeholder="e.g. Warehouse, Factory & Industrial"
                style={editInput}
              />
              <div className="mt-3">
                <EditLabel>Opportunity blurb</EditLabel>
                <textarea
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  disabled={!canConfirm}
                  rows={4}
                  placeholder="e.g. Fully leased industrial investment in a tightly held precinct with strong tenant covenants and long lease term…"
                  style={{ ...editInput, resize: "vertical" }}
                />
              </div>
              {canConfirm && (
                <div className="flex items-center gap-3 mt-3">
                  <button
                    onClick={saveDetails}
                    disabled={savingDetails}
                    style={{ background: ink, color: cream, padding: "8px 16px", border: "none", fontFamily: fontBody, fontSize: "0.82rem", fontWeight: 500, cursor: "pointer", opacity: savingDetails ? 0.6 : 1 }}
                  >
                    {savingDetails ? "Saving…" : "Save opportunity"}
                  </button>
                  {detailsMsg && (
                    <span style={{ fontFamily: fontBody, fontSize: "0.82rem", color: detailsMsg === "Saved" ? good : "#9B2C2C" }}>
                      {detailsMsg}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="mt-8">
              <SmallCaps style={{ color: muted }}>Supporting documents</SmallCaps>
              <DocumentUpload code={property.internal_code} documents={documents} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

const FigureLabel = ({ children }: { children: React.ReactNode }) => (
  <div style={{ fontFamily: fontBody, fontSize: "0.72rem", color: "#EDE6D8", opacity: 0.7, textTransform: "uppercase", letterSpacing: "0.12em" }}>
    {children}
  </div>
);

const EditLabel = ({ children }: { children: React.ReactNode }) => (
  <div style={{ fontFamily: fontBody, fontSize: "0.68rem", color: muted, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 5 }}>
    {children}
  </div>
);

const editInput: React.CSSProperties = {
  width: "100%",
  padding: "9px 12px",
  border: `1px solid ${rule}`,
  background: cream,
  fontFamily: fontBody,
  fontSize: "0.88rem",
  color: ink,
  outline: "none",
};
