"use client";

// The member's account page: what they're on, what they hold, what they've been
// charged, and the controls to change it.
//
// Kept separate from /vip/elite, which is the sales page. Someone checking their
// renewal date should not land on a pitch, and someone deciding whether to
// subscribe should not wade through invoices.
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CreditCard, Loader2, Download, ArrowUpRight, Sparkles } from "lucide-react";
import { SmallCaps } from "@/components/ui/primitives";
import {
  ink,
  paper,
  gold,
  rule,
  muted,
  good,
  fontDisplay,
  fontBody,
  fontMono,
} from "@/lib/design/tokens";
import type { BillingSummary } from "@/lib/billing";

function money(cents: number | null, currency = "AUD"): string {
  if (cents == null) return "—";
  return `${currency === "AUD" ? "A$" : currency + " "}${(cents / 100).toFixed(2)}`;
}

function day(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function BillingView({ summary }: { summary: BillingSummary }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  // A subscription that one-off Premium has replaced is not what they are on,
  // and must not be offered back to them — resuming it would start charging
  // again on top of the three years they have already paid for.
  const superseded = summary.supersededSubscription;
  const sub = superseded ? null : summary.subscription;
  const outgoing = superseded ? summary.subscription : null;
  const nonRenewing = summary.nonRenewing;
  const cancelling = Boolean(sub?.cancelAtPeriodEnd) && !nonRenewing;
  // Premium is a single three-year payment, so there is no subscription to end.
  const oneOff = !sub && Boolean(summary.plan);

  async function portal() {
    setBusy("portal");
    setError(null);
    try {
      const res = await fetch("/api/stripe/portal", { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !body.url) throw new Error(body.error ?? "Could not open billing.");
      window.location.assign(body.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(null);
    }
  }

  async function setCancel(action: "cancel" | "resume") {
    setBusy(action);
    setError(null);
    try {
      const res = await fetch("/api/stripe/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error ?? "Could not update your subscription.");
      setConfirming(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(null);
    }
  }

  const card: React.CSSProperties = {
    background: paper,
    border: `1px solid ${rule}`,
    padding: "24px 26px",
  };

  const btn = (primary: boolean): React.CSSProperties => ({
    fontFamily: fontBody,
    fontSize: "0.82rem",
    letterSpacing: "0.03em",
    fontWeight: 600,
    background: primary ? gold : "transparent",
    color: primary ? "#FFFFFF" : ink,
    border: primary ? "none" : `1px solid ${rule}`,
    borderRadius: 6,
    padding: "12px 20px",
    cursor: busy ? "wait" : "pointer",
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
  });

  return (
    <div className="max-w-5xl mx-auto px-6 lg:px-10 py-10">
      <SmallCaps style={{ color: gold }}>Your account</SmallCaps>
      <h1
        style={{
          fontFamily: fontDisplay,
          fontSize: "2.1rem",
          color: ink,
          fontWeight: 500,
          marginTop: 6,
          letterSpacing: "-0.02em",
        }}
      >
        Billing &amp; membership
      </h1>

      {error && (
        <div
          role="alert"
          style={{
            background: "#FBEAE9",
            border: "1px solid #D99",
            color: "#8B2C2C",
            fontFamily: fontBody,
            fontSize: "0.85rem",
            padding: "12px 16px",
            marginTop: 18,
          }}
        >
          {error}
        </div>
      )}

      {/* ── Plan ─────────────────────────────────────────────────────── */}
      <section style={{ ...card, marginTop: 26 }}>
        <div className="flex items-start justify-between flex-wrap gap-5">
          <div>
            <SmallCaps style={{ color: muted }}>Current plan</SmallCaps>
            <div
              style={{
                fontFamily: fontDisplay,
                fontSize: "1.7rem",
                color: ink,
                fontWeight: 500,
                marginTop: 4,
              }}
            >
              {summary.plan ? `Elite VIP — ${summary.plan}` : "Free VIP"}
            </div>

            <div
              style={{
                fontFamily: fontBody,
                fontSize: "0.9rem",
                color: muted,
                marginTop: 10,
                lineHeight: 1.7,
              }}
            >
              {sub && nonRenewing ? (
                <>
                  Paid in full · Access until {day(sub.currentPeriodEnd)} · Does not
                  renew
                </>
              ) : sub ? (
                <>
                  {money(sub.amountCents, sub.currency)}
                  {sub.interval ? ` per ${sub.interval}` : ""} ·{" "}
                  {cancelling ? (
                    <span style={{ color: "#8B2C2C", fontWeight: 600 }}>
                      Ends {day(sub.currentPeriodEnd)}
                    </span>
                  ) : (
                    <>Renews {day(sub.currentPeriodEnd)}</>
                  )}
                </>
              ) : oneOff ? (
                summary.expiresAt ? (
                  <>Paid in full · Access until {day(summary.expiresAt)}</>
                ) : (
                  <>Paid in full · No end date on file</>
                )
              ) : (
                <>No paid membership on this account.</>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-3">
            {summary.manageable ? (
              <button onClick={portal} disabled={Boolean(busy)} style={btn(true)}>
                {busy === "portal" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <CreditCard size={14} />
                )}
                {busy === "portal" ? "Opening…" : "Change plan or card"}
              </button>
            ) : (
              <Link href="/vip/elite" style={{ ...btn(true), textDecoration: "none" }}>
                <ArrowUpRight size={14} /> See membership options
              </Link>
            )}
            {summary.manageable && (
              <span
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.95rem",
                  fontWeight: 600,
                  color: ink,
                }}
              >
                Switch between <span style={{ color: gold }}>Basic</span> or{" "}
                <span style={{ color: gold }}>Pro</span>, or update your card
              </span>
            )}
          </div>
        </div>

        {outgoing && (
          <p
            style={{
              fontFamily: fontBody,
              fontSize: "0.85rem",
              color: ink,
              background: "#F3EFE4",
              border: `1px solid ${rule}`,
              padding: "12px 16px",
              marginTop: 18,
            }}
          >
            Your earlier {money(outgoing.amountCents, outgoing.currency)}
            {outgoing.interval ? ` per ${outgoing.interval}` : ""} plan stops billing on{" "}
            {day(outgoing.currentPeriodEnd)} and will not renew. Your Premium access is
            unaffected.
          </p>
        )}

        {summary.plan !== "Premium" && (
          <div
            className="flex items-start justify-between flex-wrap gap-4"
            style={{ borderTop: `1px solid ${rule}`, marginTop: 20, paddingTop: 18 }}
          >
            <div>
              <SmallCaps style={{ color: muted }}>Premium</SmallCaps>
              <p
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.88rem",
                  color: ink,
                  marginTop: 6,
                  lineHeight: 1.7,
                  maxWidth: "34rem",
                }}
              >
                $1,190 once for three years — no renewal. Everything in Pro, plus the
                Due-Diligence Book and the Legal &amp; Conveyancing Book.
                {sub && " Your current plan stops billing at the end of the period you have paid for."}
              </p>
            </div>
            <a
              href="/api/stripe/checkout?plan=premium"
              style={{ ...btn(true), textDecoration: "none", whiteSpace: "nowrap" }}
            >
              <ArrowUpRight size={14} /> Go Premium
            </a>
          </div>
        )}

        {cancelling && sub && (
          <p
            style={{
              fontFamily: fontBody,
              fontSize: "0.85rem",
              color: ink,
              background: "#FBEAE9",
              border: "1px solid #E7C3C0",
              padding: "12px 16px",
              marginTop: 18,
            }}
          >
            Your membership is set to end on {day(sub.currentPeriodEnd)}. You keep full
            access until then.
          </p>
        )}
      </section>

      {/* ── Analyses ─────────────────────────────────────────────────── */}
      <section style={{ ...card, marginTop: 18 }}>
        <div className="flex items-start justify-between flex-wrap gap-5">
          <div>
            <SmallCaps style={{ color: muted }}>Property analyses</SmallCaps>
            <div
              style={{
                fontFamily: fontDisplay,
                fontSize: "1.7rem",
                color: summary.credits.remaining > 0 ? good : ink,
                fontWeight: 500,
                marginTop: 4,
              }}
            >
              {summary.credits.remaining} remaining
            </div>
            <div
              style={{
                fontFamily: fontBody,
                fontSize: "0.9rem",
                color: muted,
                marginTop: 8,
                lineHeight: 1.7,
              }}
            >
              {summary.credits.remaining > 0 ? (
                <>
                  Select any property to spend one — no further payment.
                  {summary.credits.expiresAt && (
                    <> They expire on {day(summary.credits.expiresAt)}.</>
                  )}
                </>
              ) : (
                <>Buy an analysis from any property in the VIP list.</>
              )}
            </div>
          </div>
          <Link href="/vip" style={{ ...btn(true), textDecoration: "none" }}>
            <Sparkles size={14} /> Browse properties
          </Link>
        </div>
      </section>

      {/* ── Invoices ─────────────────────────────────────────────────── */}
      <section style={{ ...card, marginTop: 18 }}>
        <SmallCaps style={{ color: muted }}>Invoices</SmallCaps>
        {summary.invoices.length === 0 ? (
          <p
            style={{
              fontFamily: fontBody,
              fontSize: "0.88rem",
              color: muted,
              marginTop: 12,
            }}
          >
            No invoices yet.
          </p>
        ) : (
          <div style={{ overflowX: "auto", marginTop: 14 }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontFamily: fontBody,
                fontSize: "0.88rem",
                minWidth: 460,
              }}
            >
              <thead>
                <tr>
                  {["Invoice", "Date", "Amount", "Status", ""].map((h) => (
                    <th
                      key={h}
                      style={{
                        textAlign: h === "Amount" ? "right" : "left",
                        fontSize: "0.68rem",
                        letterSpacing: "0.12em",
                        textTransform: "uppercase",
                        color: muted,
                        fontWeight: 500,
                        padding: "0 10px 10px 0",
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {summary.invoices.map((inv) => (
                  <tr key={inv.id} style={{ borderTop: `1px solid ${rule}` }}>
                    <td style={{ padding: "12px 10px 12px 0", fontFamily: fontMono, fontSize: "0.8rem" }}>
                      {inv.number ?? inv.id.slice(0, 14)}
                    </td>
                    <td style={{ padding: "12px 10px 12px 0", color: muted }}>{day(inv.date)}</td>
                    <td
                      style={{
                        padding: "12px 10px 12px 0",
                        textAlign: "right",
                        fontFamily: fontMono,
                        fontSize: "0.82rem",
                      }}
                    >
                      {money(inv.amountCents, inv.currency)}
                    </td>
                    <td style={{ padding: "12px 10px 12px 0" }}>
                      <span
                        style={{
                          fontSize: "0.72rem",
                          letterSpacing: "0.06em",
                          textTransform: "uppercase",
                          color: inv.status === "paid" ? good : muted,
                        }}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td style={{ padding: "12px 0", textAlign: "right" }}>
                      {inv.pdfUrl && (
                        <a
                          href={inv.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            color: good,
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          <Download size={13} /> PDF
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ── Cancel ───────────────────────────────────────────────────── */}
      {sub && !nonRenewing && (
        <section style={{ ...card, marginTop: 18, borderColor: cancelling ? rule : "#E7C3C0" }}>
          <SmallCaps style={{ color: muted }}>
            {cancelling ? "Cancellation scheduled" : "Cancel membership"}
          </SmallCaps>

          {cancelling ? (
            <>
              <p
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.88rem",
                  color: ink,
                  marginTop: 10,
                  lineHeight: 1.7,
                  maxWidth: "44rem",
                }}
              >
                Your membership ends on {day(sub.currentPeriodEnd)}. Change your mind and
                nothing is lost — resuming keeps it running on the same plan.
              </p>
              <button
                onClick={() => setCancel("resume")}
                disabled={Boolean(busy)}
                style={{ ...btn(true), marginTop: 16 }}
              >
                {busy === "resume" && <Loader2 size={14} className="animate-spin" />}
                {busy === "resume" ? "Resuming…" : "Resume membership"}
              </button>
            </>
          ) : !confirming ? (
            <>
              <p
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.88rem",
                  color: muted,
                  marginTop: 10,
                  lineHeight: 1.7,
                  maxWidth: "44rem",
                }}
              >
                You keep full access until {day(sub.currentPeriodEnd)}, the end of the period
                you have already paid for. Nothing further is charged.
              </p>
              <button
                onClick={() => setConfirming(true)}
                disabled={Boolean(busy)}
                style={{ ...btn(false), marginTop: 16, color: "#8B2C2C", borderColor: "#E7C3C0" }}
              >
                Cancel membership
              </button>
            </>
          ) : (
            <>
              <p
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.9rem",
                  color: ink,
                  marginTop: 10,
                  lineHeight: 1.7,
                  maxWidth: "44rem",
                }}
              >
                Cancel your {summary.plan ?? "Elite"} membership? Access continues until{" "}
                <strong>{day(sub.currentPeriodEnd)}</strong>.
                {summary.credits.remaining > 0 && (
                  <>
                    {" "}
                    You still have {summary.credits.remaining} paid{" "}
                    {summary.credits.remaining === 1 ? "analysis" : "analyses"} — use{" "}
                    {summary.credits.remaining === 1 ? "it" : "them"} first.
                  </>
                )}
              </p>
              <div className="flex items-center gap-3" style={{ marginTop: 16 }}>
                <button
                  onClick={() => setCancel("cancel")}
                  disabled={Boolean(busy)}
                  style={{ ...btn(true), background: "#8B2C2C" }}
                >
                  {busy === "cancel" && <Loader2 size={14} className="animate-spin" />}
                  {busy === "cancel" ? "Cancelling…" : "Yes, cancel"}
                </button>
                <button
                  onClick={() => setConfirming(false)}
                  disabled={Boolean(busy)}
                  style={btn(false)}
                >
                  Keep my membership
                </button>
              </div>
            </>
          )}
        </section>
      )}

      <p
        style={{
          fontFamily: fontBody,
          fontSize: "0.78rem",
          color: muted,
          marginTop: 22,
        }}
      >
        Questions about billing? Email us and we&rsquo;ll sort it out.
      </p>
    </div>
  );
}
