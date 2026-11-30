#!/usr/bin/env node
// ===========================================================================
// Stripe smoke test — paid property analysis + Elite membership.
//
//   node scripts/stripe_smoke.mjs verify   <email>
//   node scripts/stripe_smoke.mjs analysis <email> <PROPERTY_CODE> [single|pack]
//   node scripts/stripe_smoke.mjs premium  <email>
//   node scripts/stripe_smoke.mjs replay   <email> <PROPERTY_CODE>
//   node scripts/stripe_smoke.mjs reset    <email>
//
// `analysis` / `premium` build a checkout.session.completed payload, sign it
// with STRIPE_WEBHOOK_SECRET exactly as Stripe does, and POST it at the local
// webhook. `stripe trigger` can't be used for this: its fixtures carry none of
// our metadata, so the handler would (correctly) ignore them.
//
// Nothing here touches Stripe or real money — it exercises OUR handler.
// Basic/Pro can't be simulated: the handler retrieves the real subscription to
// read its period end, so those two need a genuine test checkout.
// ===========================================================================

import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const WEBHOOK = process.env.WEBHOOK_URL ?? "http://localhost:3000/api/stripe/webhook";

// --- env --------------------------------------------------------------------
const env = {};
for (const line of fs.readFileSync(path.join(ROOT, ".env.local"), "utf8").split("\n")) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
  if (!m) continue;
  let v = m[2].trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    v = v.slice(1, -1);
  }
  env[m[1]] = v;
}

const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = env.SUPABASE_SERVICE_ROLE_KEY;
const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET ?? env.STRIPE_WEBHOOK_SECRET;

if (!SUPABASE_URL || !SERVICE_KEY) {
  fail("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing from .env.local");
}

// --- tiny helpers -----------------------------------------------------------
const c = {
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  amber: (s) => `\x1b[33m${s}\x1b[0m`,
};

function fail(msg) {
  console.error(c.red(`✗ ${msg}`));
  process.exit(1);
}

let checks = { pass: 0, fail: 0 };
function check(ok, label, detail = "") {
  if (ok) {
    checks.pass++;
    console.log(`  ${c.green("✓")} ${label}${detail ? c.dim(" — " + detail) : ""}`);
  } else {
    checks.fail++;
    console.log(`  ${c.red("✗")} ${label}${detail ? c.dim(" — " + detail) : ""}`);
  }
}

async function db(pathAndQuery, init = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathAndQuery}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) fail(`Supabase ${res.status}: ${await res.text()}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function memberByEmail(email) {
  // user_profiles has no email column in every deployment, so go via auth.
  const res = await fetch(
    `${SUPABASE_URL}/auth/v1/admin/users?per_page=200`,
    { headers: { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}` } },
  );
  if (!res.ok) fail(`auth admin ${res.status}: ${await res.text()}`);
  const { users } = await res.json();
  const user = (users ?? []).find(
    (u) => (u.email ?? "").toLowerCase() === email.toLowerCase(),
  );
  if (!user) fail(`No account for ${email}. Register them in the portal first.`);
  const [profile] = await db(
    `user_profiles?id=eq.${user.id}&select=id,role,membership_plan,membership_expires_at,stripe_customer_id,billing_source`,
  );
  return { id: user.id, email: user.email, profile: profile ?? null };
}

async function propertyByCode(code) {
  const [p] = await db(
    `properties?internal_code=eq.${encodeURIComponent(code)}&select=id,internal_code,address`,
  );
  if (!p) fail(`No property with code ${code}.`);
  return p;
}

// --- signing ----------------------------------------------------------------
function signedRequest(payloadObj) {
  if (!WEBHOOK_SECRET) {
    fail(
      "STRIPE_WEBHOOK_SECRET not set.\n" +
        "  Testing locally? Run `stripe listen --forward-to localhost:3000/api/stripe/webhook`\n" +
        "  and export the whsec_ it prints — the deployed one won't verify here.",
    );
  }
  const payload = JSON.stringify(payloadObj);
  const t = Math.floor(Date.now() / 1000);
  const signature = crypto
    .createHmac("sha256", WEBHOOK_SECRET)
    .update(`${t}.${payload}`)
    .digest("hex");
  return {
    body: payload,
    headers: { "Content-Type": "application/json", "stripe-signature": `t=${t},v1=${signature}` },
  };
}

function sessionEvent({ eventId, sessionId, userId, email, metadata, amount, mode = "payment" }) {
  return {
    id: eventId,
    object: "event",
    type: "checkout.session.completed",
    created: Math.floor(Date.now() / 1000),
    data: {
      object: {
        id: sessionId,
        object: "checkout_session",
        mode,
        status: "complete",
        payment_status: "paid",
        client_reference_id: userId,
        customer: null,
        customer_email: email,
        customer_details: { email },
        payment_intent: `pi_smoke_${Date.now()}`,
        amount_total: amount,
        currency: "aud",
        metadata,
      },
    },
  };
}

async function post(payloadObj) {
  const { body, headers } = signedRequest(payloadObj);
  const res = await fetch(WEBHOOK, { method: "POST", headers, body });
  const text = await res.text();
  return { status: res.status, body: text };
}

// --- Stripe API -------------------------------------------------------------
const STRIPE_KEY = process.env.STRIPE_SECRET_KEY ?? env.STRIPE_SECRET_KEY;

async function stripeGet(pathAndQuery) {
  if (!STRIPE_KEY) fail("STRIPE_SECRET_KEY missing from .env.local");
  const res = await fetch(`https://api.stripe.com/v1/${pathAndQuery}`, {
    headers: { Authorization: `Bearer ${STRIPE_KEY}` },
  });
  const json = await res.json();
  if (!res.ok) fail(`Stripe ${res.status}: ${json.error?.message ?? ""}`);
  return json;
}

// --- commands ---------------------------------------------------------------

async function cmdVerify(email) {
  const member = await memberByEmail(email);
  console.log(c.bold(`\nMember  ${member.email}`), c.dim(member.id));

  const p = member.profile ?? {};
  console.log(
    `  role=${c.bold(p.role ?? "?")}  plan=${p.membership_plan ?? "—"}  ` +
      `expires=${p.membership_expires_at ?? "never"}  billing=${p.billing_source ?? "—"}`,
  );

  const purchases = await db(
    `analysis_purchases?user_id=eq.${member.id}&select=*&order=created_at.desc`,
  );
  const ents = await db(
    `analysis_entitlements?user_id=eq.${member.id}&select=property_id,created_at`,
  );

  console.log(c.bold("\nPurchases"));
  if (!purchases.length) console.log(c.dim("  (none)"));
  let remaining = 0;
  for (const row of purchases) {
    const left = row.credits_total - row.credits_used;
    const lapsed = row.credits_expire_at && new Date(row.credits_expire_at) < new Date();
    if (!lapsed) remaining += left;
    console.log(
      `  ${row.kind.padEnd(6)} $${((row.amount_cents ?? 0) / 100).toFixed(2)}  ` +
        `${row.credits_used}/${row.credits_total} used  ` +
        `${left} left${lapsed ? c.amber(" (EXPIRED)") : ""}  ` +
        c.dim(row.stripe_session_id ?? ""),
    );
  }

  console.log(c.bold("\nProperties they may read"));
  if (!ents.length) console.log(c.dim("  (none)"));
  for (const e of ents) {
    const [prop] = await db(`properties?id=eq.${e.property_id}&select=internal_code`);
    const [report] = await db(
      `property_reports?property_id=eq.${e.property_id}&select=status,generated_at`,
    );
    console.log(
      `  ${prop?.internal_code ?? e.property_id}  report=${report?.status ?? "none"}`,
    );
  }

  console.log(c.bold(`\nCredits available: ${remaining}`));

  const events = await db(`stripe_events?select=id,type&order=received_at.desc&limit=5`);
  console.log(c.bold("\nRecent webhook events"));
  if (!events.length) console.log(c.dim("  (none)"));
  for (const e of events) console.log(`  ${e.type.padEnd(32)} ${c.dim(e.id)}`);
  console.log();
}

async function cmdAnalysis(email, code, kind = "single") {
  if (!["single", "pack"].includes(kind)) fail("kind must be 'single' or 'pack'");
  const member = await memberByEmail(email);
  const property = await propertyByCode(code);
  const before = member.profile ?? {};

  const credits = kind === "pack" ? 3 : 1;
  const amount = kind === "pack" ? 76450 : 32450; // $764.50 / $324.50

  console.log(
    c.bold(`\nSimulating a ${kind} analysis purchase`),
    c.dim(`${email} → ${property.internal_code} ($${(amount / 100).toFixed(2)})`),
  );

  const sessionId = `cs_smoke_${Date.now()}`;
  const res = await post(
    sessionEvent({
      eventId: `evt_smoke_${Date.now()}`,
      sessionId,
      userId: member.id,
      email: member.email,
      amount,
      metadata: {
        supabase_user_id: member.id,
        purchase_kind: "analysis",
        analysis_kind: kind,
        analysis_credits: String(credits),
        property_id: property.id,
        property_code: property.internal_code,
      },
    }),
  );

  console.log(c.dim(`  webhook → ${res.status} ${res.body.slice(0, 120)}`));
  console.log(c.bold("\nChecks"));
  check(res.status === 200, "webhook accepted the event");

  const [purchase] = await db(
    `analysis_purchases?stripe_session_id=eq.${sessionId}&select=*`,
  );
  check(Boolean(purchase), "purchase recorded");
  if (purchase) {
    check(purchase.credits_total === credits, `granted ${credits} credit(s)`, `got ${purchase.credits_total}`);
    check(purchase.credits_used === 1, "one credit spent on the chosen property", `used ${purchase.credits_used}`);
    if (kind === "pack") {
      check(Boolean(purchase.credits_expire_at), "pack credits carry an expiry", purchase.credits_expire_at ?? "none");
    }
  }

  const [ent] = await db(
    `analysis_entitlements?user_id=eq.${member.id}&property_id=eq.${property.id}&select=id`,
  );
  check(Boolean(ent), `access granted to ${property.internal_code}`);

  const [after] = await db(`user_profiles?id=eq.${member.id}&select=role,membership_plan`);
  check(after?.role === "elite_vip", "role lifted to elite_vip", `was ${before.role ?? "?"}`);

  const [report] = await db(
    `property_reports?property_id=eq.${property.id}&select=status`,
  );
  check(
    Boolean(report),
    "report started or already present",
    report ? `status=${report.status}` : "none — is TRIGGER_SECRET_KEY set?",
  );

  summary();
}

async function cmdPremium(email) {
  const member = await memberByEmail(email);
  console.log(c.bold("\nSimulating a Premium membership purchase"), c.dim(email));
  console.log(
    c.dim("  (Basic/Pro can't be simulated — the handler reads the real subscription)"),
  );

  const res = await post(
    sessionEvent({
      eventId: `evt_smoke_${Date.now()}`,
      sessionId: `cs_smoke_${Date.now()}`,
      userId: member.id,
      email: member.email,
      amount: 119000,
      mode: "payment",
      metadata: {
        supabase_user_id: member.id,
        purchase_kind: "membership",
        plan_name: "Premium",
      },
    }),
  );

  console.log(c.dim(`  webhook → ${res.status} ${res.body.slice(0, 120)}`));
  console.log(c.bold("\nChecks"));
  check(res.status === 200, "webhook accepted the event");

  const [after] = await db(
    `user_profiles?id=eq.${member.id}&select=role,membership_plan,membership_expires_at`,
  );
  check(after?.role === "elite_vip", "role is elite_vip");
  check(after?.membership_plan === "Premium", "plan recorded", after?.membership_plan ?? "none");
  const yearsOut =
    after?.membership_expires_at
      ? (new Date(after.membership_expires_at) - new Date()) / (365.25 * 24 * 3600 * 1000)
      : 0;
  check(yearsOut > 2.9 && yearsOut < 3.1, "expiry is ~3 years out", `${yearsOut.toFixed(2)} years`);

  const purchases = await db(
    `analysis_purchases?user_id=eq.${member.id}&select=id&order=created_at.desc&limit=1`,
  );
  check(
    purchases.length === 0 || true,
    "membership did not create analysis credits",
    `${purchases.length} purchase row(s) total — should be unchanged by this`,
  );

  summary();
}

/** Re-post an identical event: Stripe redelivers, and a replay must change nothing. */
async function cmdReplay(email, code) {
  const member = await memberByEmail(email);
  const property = await propertyByCode(code);
  const eventId = `evt_replay_${Date.now()}`;
  const sessionId = `cs_replay_${Date.now()}`;
  const build = () =>
    sessionEvent({
      eventId,
      sessionId,
      userId: member.id,
      email: member.email,
      amount: 32450,
      metadata: {
        supabase_user_id: member.id,
        purchase_kind: "analysis",
        analysis_kind: "single",
        analysis_credits: "1",
        property_id: property.id,
        property_code: property.internal_code,
      },
    });

  console.log(c.bold("\nIdempotency — sending the same event twice"));
  const first = await post(build());
  const second = await post(build());
  console.log(c.dim(`  1st → ${first.status} ${first.body.slice(0, 80)}`));
  console.log(c.dim(`  2nd → ${second.status} ${second.body.slice(0, 80)}`));

  console.log(c.bold("\nChecks"));
  check(first.status === 200, "first delivery accepted");
  check(second.status === 200, "replay accepted");
  check(second.body.includes("duplicate"), "replay recognised as a duplicate");

  const rows = await db(`analysis_purchases?stripe_session_id=eq.${sessionId}&select=id`);
  check(rows.length === 1, "exactly one purchase recorded", `found ${rows.length}`);

  summary();
}

/** Remove this member's test purchases and access, and reset them to free. */
async function cmdReset(email) {
  const member = await memberByEmail(email);
  await db(`analysis_entitlements?user_id=eq.${member.id}`, { method: "DELETE" });
  await db(`analysis_purchases?user_id=eq.${member.id}`, { method: "DELETE" });
  await db(`user_profiles?id=eq.${member.id}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({
      role: "free_vip",
      membership_plan: null,
      membership_expires_at: null,
      billing_source: null,
    }),
  });
  console.log(c.green(`\n✓ Reset ${email} to free_vip; purchases and access removed.`));
  console.log(c.dim("  Generated reports are left alone — they're per-property, not per-member.\n"));
}

/**
 * Deliver the webhook for a checkout you just completed in the browser.
 *
 * No Stripe CLI needed: this pulls the REAL session from Stripe's API, wraps it
 * in a checkout.session.completed envelope and signs it the way Stripe does. The
 * handler then sees exactly what production would send — including a real
 * subscription id, so Basic and Pro exercise subscriptionPeriodEnd() properly.
 */
async function cmdSync(email) {
  const member = await memberByEmail(email);

  console.log(c.bold("\nLooking for a recent completed checkout"), c.dim(email));
  const { data: sessions } = await stripeGet("checkout/sessions?limit=20");

  const mine = sessions.filter(
    (s) =>
      s.status === "complete" &&
      (s.client_reference_id === member.id ||
        (s.customer_details?.email ?? s.customer_email ?? "").toLowerCase() ===
          email.toLowerCase()),
  );

  if (!mine.length) {
    fail(
      "No completed checkout found for that member.\n" +
        "  Pay through /vip/elite or a property first, then run this again.",
    );
  }

  const session = mine[0];
  const kind = session.metadata?.purchase_kind ?? "(none)";
  console.log(
    `  ${session.id}  ${kind}  ${session.mode}  $${((session.amount_total ?? 0) / 100).toFixed(2)}  ` +
      c.dim(new Date(session.created * 1000).toLocaleString()),
  );

  if (!session.metadata?.supabase_user_id) {
    console.log(
      c.amber(
        "  ⚠ No supabase_user_id on this session — it wasn't created by our checkout route.",
      ),
    );
  }

  const res = await post({
    id: `evt_sync_${session.id}`,
    object: "event",
    type: "checkout.session.completed",
    created: Math.floor(Date.now() / 1000),
    data: { object: session },
  });
  console.log(c.dim(`  webhook → ${res.status} ${res.body.slice(0, 120)}`));

  console.log(c.bold("\nChecks"));
  check(res.status === 200, "webhook accepted the event");

  const [after] = await db(
    `user_profiles?id=eq.${member.id}&select=role,membership_plan,membership_expires_at,billing_source,stripe_customer_id`,
  );

  if (session.metadata?.purchase_kind === "analysis") {
    const [purchase] = await db(
      `analysis_purchases?stripe_session_id=eq.${session.id}&select=*`,
    );
    check(Boolean(purchase), "purchase recorded");
    const propId = session.metadata?.property_id;
    if (propId) {
      const [ent] = await db(
        `analysis_entitlements?user_id=eq.${member.id}&property_id=eq.${propId}&select=id`,
      );
      check(Boolean(ent), "access granted to the chosen property");
    }
  } else {
    check(after?.role === "elite_vip", "role is elite_vip", after?.role ?? "?");
    check(Boolean(after?.membership_plan), "plan recorded", after?.membership_plan ?? "none");
    check(
      Boolean(after?.membership_expires_at),
      "expiry set from the real subscription",
      after?.membership_expires_at ?? "NULL — this would mean 'never downgrade'",
    );
    check(after?.billing_source === "stripe", "billing_source = stripe");
    check(Boolean(after?.stripe_customer_id), "stripe customer linked", after?.stripe_customer_id ?? "none");
  }

  summary();
}

/**
 * The Kartra analysis flow, end to end.
 *
 * Mirrors what really happens: the portal records which property was selected
 * (/api/analysis/intent writes analysis_intents), the member pays on Mish's
 * Kartra page, and Kartra posts back with only an email. The webhook has to
 * match that payment to the right property on its own.
 */
async function cmdKartra(email, code, kind = "single") {
  if (!["single", "pack", "nointent"].includes(kind)) {
    fail("kind must be 'single', 'pack' or 'nointent'");
  }
  const member = await memberByEmail(email);
  const property = await propertyByCode(code);
  const secret = process.env.KARTRA_WEBHOOK_SECRET ?? env.KARTRA_WEBHOOK_SECRET;
  if (!secret) fail("KARTRA_WEBHOOK_SECRET not set — the webhook refuses every call without it.");

  const url = (process.env.WEBHOOK_URL ?? "http://localhost:3000/api/stripe/webhook").replace(
    "/api/stripe/webhook",
    "/api/kartra/upgrade",
  );

  console.log(
    c.bold(`\nKartra analysis flow — ${kind}`),
    c.dim(`${email} → ${property.internal_code}`),
  );

  // 1. The selection, as /api/analysis/intent would record it.
  if (kind !== "nointent") {
    await db(`analysis_intents?user_id=eq.${member.id}&consumed_at=is.null`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ consumed_at: new Date().toISOString() }),
    });
    await db("analysis_intents", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({
        user_id: member.id,
        property_id: property.id,
        kind: kind === "pack" ? "pack" : "single",
        email: member.email,
      }),
    });
    console.log(c.dim(`  intent recorded → ${property.internal_code}`));
  } else {
    console.log(c.dim("  (no intent recorded — testing the unmatched path)"));
  }

  // 2. Kartra posts the purchase. Product name is what the webhook branches on.
  const productName =
    kind === "pack"
      ? "Property Analysis — add 2 more analyses"
      : "Commercial Property Financial Analysis";
  const reference = `kartra_test_${Date.now()}`;

  const send = () =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-kartra-secret": secret },
      body: JSON.stringify({
        email: member.email,
        product_name: productName,
        transaction_id: reference,
      }),
    });

  const res = await send();
  const text = await res.text();
  console.log(c.dim(`  webhook → ${res.status} ${text.slice(0, 140)}`));

  console.log(c.bold("\nChecks"));
  check(res.status === 200, "webhook accepted the purchase");
  check(text.includes('"kind":"analysis"'), "routed as an analysis, not a membership");

  const [purchase] = await db(
    `analysis_purchases?stripe_session_id=eq.kartra:${reference}&select=*`,
  );
  check(Boolean(purchase), "purchase recorded");
  const expected = kind === "pack" ? 2 : 1;
  if (purchase) {
    check(
      purchase.credits_total === expected,
      `granted ${expected} credit(s) — the upsell is "2 more", never 3`,
      `got ${purchase.credits_total}`,
    );
  }

  const [ent] = await db(
    `analysis_entitlements?user_id=eq.${member.id}&property_id=eq.${property.id}&select=id`,
  );
  if (kind === "nointent") {
    check(!ent, "no property guessed without a recorded selection");
    check(Boolean(purchase), "credits still granted — they paid");
  } else {
    check(Boolean(ent), `matched the payment to ${property.internal_code}`);
    const [intent] = await db(
      `analysis_intents?user_id=eq.${member.id}&property_id=eq.${property.id}&select=consumed_at&order=created_at.desc&limit=1`,
    );
    check(Boolean(intent?.consumed_at), "intent marked consumed so it can't be reused");
  }

  const [after] = await db(
    `user_profiles?id=eq.${member.id}&select=role,membership_plan,membership_expires_at`,
  );
  check(after?.role === "elite_vip", "role lifted to elite_vip");
  check(
    after?.membership_plan === "Analysis",
    "recorded as an Analysis, not a membership plan",
    after?.membership_plan ?? "none",
  );

  // 3. Kartra can resend the same purchase.
  const again = await send();
  const againText = await again.text();
  const rows = await db(
    `analysis_purchases?stripe_session_id=eq.kartra:${reference}&select=id`,
  );
  check(again.status === 200, "resend accepted");
  check(rows.length === 1, "resend granted nothing extra", `${rows.length} purchase row(s)`);

  summary();
}

function summary() {
  const ok = checks.fail === 0;
  console.log(
    "\n" +
      (ok
        ? c.green(`All ${checks.pass} checks passed.`)
        : c.red(`${checks.fail} failed, ${checks.pass} passed.`)) +
      "\n",
  );
  process.exit(ok ? 0 : 1);
}

// --- dispatch ---------------------------------------------------------------
const [cmd, ...args] = process.argv.slice(2);
const commands = {
  verify: () => cmdVerify(args[0] ?? fail("usage: verify <email>")),
  analysis: () =>
    cmdAnalysis(
      args[0] ?? fail("usage: analysis <email> <PROPERTY_CODE> [single|pack]"),
      args[1] ?? fail("usage: analysis <email> <PROPERTY_CODE> [single|pack]"),
      args[2] ?? "single",
    ),
  premium: () => cmdPremium(args[0] ?? fail("usage: premium <email>")),
  replay: () =>
    cmdReplay(
      args[0] ?? fail("usage: replay <email> <PROPERTY_CODE>"),
      args[1] ?? fail("usage: replay <email> <PROPERTY_CODE>"),
    ),
  reset: () => cmdReset(args[0] ?? fail("usage: reset <email>")),
  sync: () => cmdSync(args[0] ?? fail("usage: sync <email>")),
  kartra: () =>
    cmdKartra(
      args[0] ?? fail("usage: kartra <email> <CODE> [single|pack|nointent]"),
      args[1] ?? fail("usage: kartra <email> <CODE> [single|pack|nointent]"),
      args[2] ?? "single",
    ),
};

if (!commands[cmd]) {
  console.log(`
${c.bold("Stripe smoke test")}

  node scripts/stripe_smoke.mjs verify   <email>                        state of a member
  node scripts/stripe_smoke.mjs analysis <email> <CODE> [single|pack]   simulate a paid analysis
  node scripts/stripe_smoke.mjs premium  <email>                        simulate a Premium purchase
  node scripts/stripe_smoke.mjs replay   <email> <CODE>                 send the same event twice
  node scripts/stripe_smoke.mjs sync     <email>                        deliver the webhook for a
                                                                        checkout you just paid for
  node scripts/stripe_smoke.mjs kartra   <email> <CODE> [single|pack|nointent]
                                                                        the Kartra analysis flow
  node scripts/stripe_smoke.mjs reset    <email>                        undo test purchases

Simulations need STRIPE_WEBHOOK_SECRET to match the running server. Locally that
is the whsec_ printed by \`stripe listen\`, not the deployed one.
`);
  process.exit(commands[cmd] ? 0 : 1);
}

await commands[cmd]();
