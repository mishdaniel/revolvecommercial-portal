// Paid VIP Elite offer page (Funnel 1 Page 3 — Kartra /page/pvip brought into
// the portal). Pure presentation: the plan CTAs point at whatever checkout is
// configured, so payment can stay in Kartra today and move to Stripe later
// without touching this file.
//
// Copy is Mish's, with one correction: the Kartra page's hero says "Every Deal,
// Every Week" while its own bullet list says "monthly". Mish settled this on the
// 2026-09-09 call ("It's not weekly, it should be monthly") — so monthly it is.
import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Star, HardDrive, CalendarDays } from "lucide-react";
import { SmallCaps } from "@/components/ui/primitives";
import {
  ink,
  ink2,
  cream,
  gold,
  goldLight,
  muted,
  fontDisplay,
  fontBody,
  fontMono,
} from "@/lib/design/tokens";

export type ElitePlan = {
  name: string;
  tagline: string;
  price: string;
  gst: string;
  term: string;
  who: string;
  includes: string;
  checkoutUrl: string;
  /** Which Stripe price this plan buys, when payment runs through Stripe. */
  stripePlan?: "basic" | "pro" | "premium";
  featured?: boolean;
};

const MEMBER_BENEFITS = [
  "The full filtered deal list, monthly",
  "Discounted financial analysis on any of these properties",
  "First access to off-market deals",
  "Cancel anytime",
];

const DEAL_FACTS: { label: string; value: string }[] = [
  { label: "Location", value: "10 Strathaird Rd, Bundall QLD 4217, Australia" },
  { label: "Type", value: "Warehouse, Factory & Industrial" },
  { label: "Total Area", value: "1841 m²" },
  { label: "Floor Area", value: "1158 m²" },
  { label: "Car Spaces", value: "26" },
];

const DEAL_NUMBERS: { label: string; value: string; accent?: boolean }[] = [
  { label: "Purchase price", value: "$2,225,000.00" },
  { label: "Starting Net Rental Return", value: "$122,375.00" },
  { label: "Projected Net Income", value: "$109,500.00" },
  { label: "New Value", value: "$3,268,000.00", accent: true },
  { label: "Purchase Cap Rate", value: "5.50%" },
];

const TESTIMONIALS: { name: string; quote: string }[] = [
  {
    name: "Foong KB.",
    quote:
      "Fist in the air! Thank you Mish for making this transaction come true. Settled our 1st commercial property today. Close to $40k cashflow positive this year after all outgoings and interest payments.",
  },
  {
    name: "Andrej",
    quote:
      "Yesterday we signed a 10-year lease with two 5-year options with a medical centre. We achieved amazing results, both an increase in the value of the property and a very healthy cash flow. Your help was priceless.",
  },
  {
    name: "Paul S.",
    quote:
      "Mish presented me with several potential commercial properties based on her analysis of my position. The one I pursued was in Brisbane, selling on a 10% yield, and I was eventually able to negotiate to an amazing 11% yield. Mish helped me every step of the way.",
  },
  {
    name: "Kevin L.",
    quote:
      "The depth of due diligence is outstanding and she always listens to her clients' concerns. I'm very happy with my purchase and will be a recurring client.",
  },
  {
    name: "Peter G.",
    quote:
      "Mish started coaching us mid-May and within a month we had an offer accepted, another month to go unconditional, and we settle next month. Professional, approachable and meticulous.",
  },
  {
    name: "Andre I.",
    quote:
      "Her knowledge is priceless. A great coach, pointing out the weaknesses and strengths of the deals we are looking at.",
  },
];

/** Mish's page gives each tier an icon; the featured plan carries a teal ring. */
const PLAN_ICON: Record<string, typeof Star> = {
  Basic: HardDrive,
  Pro: CalendarDays,
  Premium: Star,
};
const FEATURED_RING = "#3AAFA9";

/** The CTA her page repeats above and below the benefits. */
function PassCta() {
  return (
    <a
      href="#plans"
      style={{
        display: "inline-block",
        marginTop: 26,
        background: gold,
        color: "#FFFFFF",
        borderRadius: 8,
        padding: "16px 30px",
        fontFamily: fontBody,
        fontSize: "1rem",
        fontWeight: 700,
        textDecoration: "none",
      }}
    >
      Yes! I Want The Elite VIP Access Pass!
    </a>
  );
}

export function EliteOffer({
  plans,
  strategyCallUrl,
  alreadyElite,
  manageUrl,
  membership,
  notice,
}: {
  plans: ElitePlan[];
  strategyCallUrl: string;
  /** Elite members see their status instead of being sold what they have. */
  alreadyElite: boolean;
  /** Where an existing member manages their billing (Stripe's portal). */
  manageUrl?: string;
  /** Current subscription, for members who already hold one. */
  membership?: {
    plan: string | null;
    expiresAt: string | null;
    billingSource: string | null;
    manageable: boolean;
  };
  /** A message redirected back from a billing action, shown rather than left in the URL. */
  notice?: string;
}) {
  return (
    <div style={{ background: ink, minHeight: "100vh" }}>
      {/* ── Hero ──────────────────────────────────────────────────────── */}
      <section className="max-w-5xl mx-auto px-6 lg:px-10 pt-10 pb-14">
        <Link
          href="/vip"
          style={{
            fontFamily: fontBody,
            fontSize: "0.78rem",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "rgba(245,241,234,0.6)",
            textDecoration: "none",
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <ArrowLeft size={14} strokeWidth={2} />
          Back to the VIP list
        </Link>

        {notice && (
          <div
            role="alert"
            style={{
              marginTop: 24,
              background: "rgba(240,169,160,0.12)",
              border: "1px solid rgba(240,169,160,0.5)",
              color: "#F0A9A0",
              fontFamily: fontBody,
              fontSize: "0.86rem",
              padding: "12px 18px",
              borderRadius: 4,
            }}
          >
            {notice}
          </div>
        )}

        <div style={{ marginTop: 34, textAlign: "center" }}>
          <SmallCaps style={{ color: goldLight }}>Elite VIP membership</SmallCaps>
          <h1
            style={{
              fontFamily: fontDisplay,
              fontSize: "clamp(2rem, 5vw, 3rem)",
              lineHeight: 1.14,
              color: cream,
              fontWeight: 500,
              marginTop: 12,
            }}
          >
            Stop Waiting. Get the{" "}
            <span style={{ fontStyle: "italic", color: goldLight }}>
              Full Filtered Deal List
            </span>
          </h1>
          <p
            style={{
              fontFamily: fontDisplay,
              fontStyle: "italic",
              fontSize: "1.1rem",
              color: "rgba(245,241,234,0.82)",
              marginTop: 16,
              lineHeight: 1.6,
              maxWidth: "40rem",
              marginLeft: "auto",
              marginRight: "auto",
            }}
          >
            Get Every Deal, Monthly! Deep discounts on deal analyses as well!
          </p>

          {/* Her page repeats this CTA above and below the benefits; both jump
              to the plans rather than leaving the portal. */}
          {!alreadyElite && <PassCta />}

          {alreadyElite && (
            <p
              style={{
                fontFamily: fontBody,
                fontSize: "0.9rem",
                color: "rgba(245,241,234,0.8)",
                marginTop: 24,
              }}
            >
              You&rsquo;re already a member
              {membership?.plan ? " on " + membership.plan : ""}.{" "}
              <Link href="/vip/billing" style={{ color: goldLight }}>
                Manage your billing
              </Link>
              .
            </p>
          )}
        </div>

        {/* Members get */}
        <h2
          style={{
            fontFamily: fontDisplay,
            fontSize: "1.35rem",
            color: cream,
            fontWeight: 500,
            textAlign: "center",
            marginTop: 46,
          }}
        >
          Members get:
        </h2>
        <ul
          style={{
            listStyle: "none",
            padding: 0,
            margin: "20px auto 0",
            maxWidth: "34rem",
            display: "grid",
            gap: 14,
          }}
        >
          {MEMBER_BENEFITS.map((b) => (
            <li
              key={b}
              style={{
                display: "flex",
                gap: 12,
                alignItems: "flex-start",
                fontFamily: fontBody,
                fontSize: "0.95rem",
                color: "rgba(245,241,234,0.82)",
                lineHeight: 1.5,
              }}
            >
              <span aria-hidden style={{ color: gold, flexShrink: 0, marginTop: 2 }}>
                <Check size={17} strokeWidth={2.5} />
              </span>
              {b}
            </li>
          ))}
        </ul>
      </section>

      {/* ── Plans ─────────────────────────────────────────────────────── */}
      {/* id is the target of the two "Access Pass" CTAs above. */}
      <section id="plans" style={{ background: ink2, scrollMarginTop: 24 }}>
        <div className="max-w-6xl mx-auto px-6 lg:px-10 py-16">
          <p
            style={{
              fontFamily: fontDisplay,
              fontStyle: "italic",
              fontSize: "1.05rem",
              color: "rgba(245,241,234,0.8)",
              textAlign: "center",
              maxWidth: "42rem",
              margin: "0 auto",
              lineHeight: 1.6,
            }}
          >
            Find a plan that&rsquo;s right for you. Each plan includes a variety of
            resources to support your success in commercial property ventures.
          </p>

          <div className="grid gap-6 md:grid-cols-3 mt-12">
            {plans.map((plan) => {
              const Icon = PLAN_ICON[plan.name] ?? Star;
              const current =
                alreadyElite &&
                (membership?.plan ?? "").toLowerCase().includes(plan.name.toLowerCase());
              // Only offer billing actions when there is something to manage.
              const canManage = Boolean(alreadyElite && manageUrl && membership?.manageable);
              // Stripe's billing portal only switches between RECURRING plans,
              // so it can never sell Premium: a member sent there to buy it
              // lands on a page listing Basic and Pro and nothing else. Premium
              // always goes through our own one-off checkout, member or not.
              const oneOff = plan.stripePlan === "premium";
              const href =
                alreadyElite && !oneOff ? (manageUrl ?? plan.checkoutUrl) : plan.checkoutUrl;
              return (
                <div
                  key={plan.name}
                  style={{
                    background: "#FFFFFF",
                    borderRadius: 14,
                    border: plan.featured ? `2px solid ${FEATURED_RING}` : "1px solid #E6E0D2",
                    padding: "30px 28px",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontFamily: fontDisplay,
                          fontSize: "2rem",
                          color: ink,
                          fontWeight: 600,
                          lineHeight: 1,
                        }}
                      >
                        {plan.name}
                      </div>
                      <div
                        style={{
                          fontFamily: fontBody,
                          fontSize: "0.92rem",
                          color: ink,
                          marginTop: 8,
                        }}
                      >
                        <strong style={{ fontWeight: 600 }}>{plan.tagline.split(" ")[0]}</strong>{" "}
                        {plan.tagline.split(" ").slice(1).join(" ")}
                      </div>
                    </div>
                    <Icon size={26} strokeWidth={1.6} style={{ color: gold, flexShrink: 0 }} />
                  </div>

                  <div
                    style={{
                      fontFamily: fontDisplay,
                      fontSize: "3rem",
                      color: gold,
                      fontWeight: 600,
                      marginTop: 26,
                      lineHeight: 1,
                    }}
                  >
                    {plan.price}
                  </div>
                  <div
                    style={{
                      fontFamily: fontBody,
                      fontStyle: "italic",
                      fontSize: "0.82rem",
                      color: muted,
                      marginTop: 10,
                    }}
                  >
                    {plan.gst}
                  </div>
                  <div
                    style={{
                      fontFamily: fontBody,
                      fontSize: "0.92rem",
                      color: ink,
                      fontWeight: 600,
                      marginTop: 2,
                    }}
                  >
                    {plan.term}
                  </div>

                  <div style={{ height: 1, background: "#E6E0D2", margin: "22px 0 20px" }} />

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "20px 1fr",
                      gap: 10,
                      alignItems: "start",
                    }}
                  >
                    <Check size={15} strokeWidth={2.5} style={{ color: gold, marginTop: 3 }} />
                    <div>
                      <div
                        style={{
                          fontFamily: fontBody,
                          fontSize: "0.95rem",
                          color: ink,
                          fontWeight: 600,
                        }}
                      >
                        {plan.who}
                      </div>
                      <p
                        style={{
                          fontFamily: fontBody,
                          fontStyle: "italic",
                          fontSize: "0.9rem",
                          color: ink,
                          lineHeight: 1.6,
                          marginTop: 12,
                        }}
                      >
                        {plan.includes}
                      </p>
                    </div>
                  </div>

                  <div style={{ flex: 1 }} />

                  {current ? (
                    <div
                      style={{
                        textAlign: "center",
                        marginTop: 28,
                        padding: "16px",
                        borderRadius: 8,
                        border: `2px solid ${FEATURED_RING}`,
                        fontFamily: fontBody,
                        fontSize: "1.05rem",
                        fontWeight: 600,
                        color: ink,
                      }}
                    >
                      Your current plan
                    </div>
                  ) : alreadyElite && !canManage && !oneOff ? (
                    <Link
                      href="/vip/billing"
                      style={{
                        display: "block",
                        textAlign: "center",
                        marginTop: 28,
                        padding: "16px",
                        borderRadius: 8,
                        border: "1px solid #E6E0D2",
                        fontFamily: fontBody,
                        fontSize: "0.95rem",
                        fontWeight: 600,
                        color: ink,
                        textDecoration: "none",
                      }}
                    >
                      Manage in billing
                    </Link>
                  ) : (
                    <a
                      // An existing member must NOT be sent back to checkout —
                      // that would start a second subscription alongside the one
                      // they're already paying for.
                      href={href}
                      // Our own routes navigate in place; only external links
                      // open in a new tab.
                      {...(href.startsWith("/")
                        ? {}
                        : { target: "_blank", rel: "noopener noreferrer" })}
                      style={{
                        display: "block",
                        textAlign: "center",
                        marginTop: 28,
                        background: gold,
                        color: "#FFFFFF",
                        borderRadius: 8,
                        padding: "16px",
                        fontFamily: fontBody,
                        fontSize: "1.05rem",
                        fontWeight: 600,
                        textDecoration: "none",
                      }}
                    >
                      {!alreadyElite
                        ? "Subscribe Now"
                        : oneOff
                          ? "Go Premium"
                          : `Switch to ${plan.name}`}
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Example deal ──────────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-6 lg:px-10 py-16">
        <div style={{ textAlign: "center" }}>
          <SmallCaps style={{ color: gold }}>Sample</SmallCaps>
          <h2
            style={{
              fontFamily: fontDisplay,
              fontSize: "clamp(1.5rem, 3.5vw, 2.1rem)",
              color: cream,
              fontWeight: 500,
              marginTop: 8,
            }}
          >
            Here&rsquo;s the kind of deal our picks surface
          </h2>
        </div>

        <div className="grid gap-8 lg:grid-cols-2 mt-12">
          <dl style={{ margin: 0 }}>
            {DEAL_FACTS.map((f) => (
              <div
                key={f.label}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 20,
                  padding: "14px 0",
                  borderBottom: "1px solid rgba(217,207,184,0.16)",
                }}
              >
                <dt
                  style={{
                    fontFamily: fontBody,
                    fontSize: "0.72rem",
                    letterSpacing: "0.14em",
                    textTransform: "uppercase",
                    color: "rgba(245,241,234,0.5)",
                  }}
                >
                  {f.label}
                </dt>
                <dd
                  style={{
                    fontFamily: fontBody,
                    fontSize: "0.9rem",
                    color: cream,
                    margin: 0,
                    textAlign: "right",
                  }}
                >
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>

          <div style={{ border: `1px solid ${gold}`, padding: "24px 26px" }}>
            <SmallCaps style={{ color: goldLight }}>Transaction summary</SmallCaps>
            <dl style={{ marginTop: 16 }}>
              {DEAL_NUMBERS.map((n) => (
                <div
                  key={n.label}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    gap: 16,
                    padding: "12px 0",
                    borderBottom: "1px solid rgba(217,207,184,0.16)",
                  }}
                >
                  <dt
                    style={{
                      fontFamily: fontBody,
                      fontSize: "0.82rem",
                      color: "rgba(245,241,234,0.68)",
                    }}
                  >
                    {n.label}
                  </dt>
                  <dd
                    style={{
                      fontFamily: fontMono,
                      fontSize: n.accent ? "1.15rem" : "0.95rem",
                      color: n.accent ? goldLight : cream,
                      margin: 0,
                      fontWeight: n.accent ? 600 : 400,
                    }}
                  >
                    {n.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* ── Strategy call ─────────────────────────────────────────────── */}
      <section style={{ background: ink2 }}>
        <div className="max-w-3xl mx-auto px-6 lg:px-10 py-16" style={{ textAlign: "center" }}>
          <h2
            style={{
              fontFamily: fontDisplay,
              fontSize: "clamp(1.4rem, 3.2vw, 1.9rem)",
              color: cream,
              fontWeight: 500,
            }}
          >
            Want a result like this?
          </h2>
          <p
            style={{
              fontFamily: fontBody,
              fontSize: "0.95rem",
              color: "rgba(245,241,234,0.72)",
              marginTop: 12,
              lineHeight: 1.7,
            }}
          >
            Book a strategy session and we&rsquo;ll map out what&rsquo;s possible for your
            situation.
          </p>
          <a
            href={strategyCallUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              marginTop: 24,
              color: goldLight,
              border: `1px solid ${gold}`,
              padding: "16px 34px",
              fontFamily: fontBody,
              fontSize: "0.82rem",
              fontWeight: 600,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              textDecoration: "none",
            }}
          >
            Book a free strategy call
            <ArrowRight size={14} strokeWidth={2} />
          </a>
        </div>
      </section>

      {/* ── Testimonials ──────────────────────────────────────────────── */}
      <section className="max-w-6xl mx-auto px-6 lg:px-10 py-16">
        <div style={{ textAlign: "center" }}>
          <SmallCaps style={{ color: gold }}>Testimonials</SmallCaps>
          <h2
            style={{
              fontFamily: fontDisplay,
              fontSize: "clamp(1.5rem, 3.5vw, 2.1rem)",
              color: cream,
              fontWeight: 500,
              marginTop: 8,
            }}
          >
            What Customers Say About Us
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 mt-12">
          {TESTIMONIALS.map((t) => (
            <figure
              key={t.name}
              style={{
                background: ink2,
                border: "1px solid rgba(217,207,184,0.16)",
                padding: "26px 24px",
                margin: 0,
                display: "flex",
                flexDirection: "column",
              }}
            >
              <span
                aria-hidden
                style={{ fontFamily: fontDisplay, fontSize: "2rem", color: gold, lineHeight: 1 }}
              >
                &ldquo;
              </span>
              <blockquote
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.88rem",
                  color: "rgba(245,241,234,0.75)",
                  lineHeight: 1.7,
                  margin: "10px 0 0",
                  flex: 1,
                }}
              >
                {t.quote}
              </blockquote>
              <figcaption
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.75rem",
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  color: goldLight,
                  marginTop: 18,
                }}
              >
                {t.name}
              </figcaption>
            </figure>
          ))}
        </div>
      </section>

      <footer style={{ borderTop: "1px solid rgba(217,207,184,0.16)" }}>
        <div
          className="max-w-6xl mx-auto px-6 lg:px-10 py-8"
          style={{ fontFamily: fontBody, fontSize: "0.78rem", color: muted, textAlign: "center" }}
        >
          © Copyrights by Revolve Commercial
        </div>
      </footer>
    </div>
  );
}
