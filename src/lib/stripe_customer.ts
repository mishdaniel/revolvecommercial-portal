// ============================================================================
// One Stripe customer per member — SERVER ONLY.
//
// Created up front rather than letting Checkout make one, for three reasons:
//
//  1. Invoice numbers. Stripe numbers per customer from 0001, which reads as
//     "you are our first ever sale". Setting next_invoice_sequence at creation
//     starts them at 1001 — and it can only be set before the first invoice.
//  2. Every purchase attaches to the same customer, so one member has one
//     billing history rather than a scattering of guest checkouts.
//  3. The billing page needs a customer id to show invoices or open the portal.
//     A one-off payment does not reliably create one.
// ============================================================================

import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";

/** Where invoice numbering begins, so the first sale isn't numbered 0001. */
const INVOICE_SEQUENCE_START = Number(process.env.STRIPE_INVOICE_START ?? 1001);

/** Leading letters on every invoice number. */
const INVOICE_PREFIX = (process.env.STRIPE_INVOICE_PREFIX ?? "RVC")
  .toUpperCase()
  .replace(/[^A-Z0-9]/g, "");

/**
 * Prefixes to try, best first, e.g. RVC3BCB57-1001.
 *
 * Left to Stripe the prefix is eight random characters, so an invoice reads as
 * coming from nobody in particular. Stripe allows 1–12 uppercase letters or
 * numbers and nothing else — no dashes, no lower case.
 *
 * It must also be unique across the account FOREVER: a deleted customer keeps
 * its prefix reserved, so one member recreated during testing burns the
 * obvious choice permanently. Hence a list — each candidate mixes the member's
 * id differently, and the first one Stripe accepts wins.
 */
function invoicePrefixCandidates(userId: string): string[] {
  const hex = userId.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const slice = (from: number) => `${INVOICE_PREFIX}${hex.slice(from, from + 6)}`.slice(0, 12);
  return [slice(0), slice(6), slice(12), slice(18), slice(24)].filter(
    (p, i, all) => p.length > INVOICE_PREFIX.length && all.indexOf(p) === i,
  );
}

export async function customerForMember(
  stripe: Stripe,
  user: { id: string; email: string | null; displayName: string | null },
): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;

  const { data } = await admin
    .from("user_profiles")
    .select("stripe_customer_id")
    .eq("id", user.id)
    .maybeSingle();

  const existing = data?.stripe_customer_id as string | undefined;
  if (existing) {
    // Confirm it still exists — a customer deleted in the dashboard would
    // otherwise fail the checkout with a confusing "no such customer".
    try {
      const c = await stripe.customers.retrieve(existing);
      if (!(c as Stripe.DeletedCustomer).deleted) return existing;
    } catch {
      /* fall through and make a new one */
    }
  }

  const base = {
    email: user.email ?? undefined,
    name: user.displayName ?? undefined,
    metadata: { supabase_user_id: user.id },
    // Only honoured on a customer with no invoices yet.
    next_invoice_sequence: INVOICE_SEQUENCE_START,
  };

  let created: Stripe.Customer | null = null;
  for (const invoice_prefix of invoicePrefixCandidates(user.id)) {
    try {
      created = await stripe.customers.create({ ...base, invoice_prefix });
      break;
    } catch (e) {
      // Overwhelmingly "this invoice number prefix is taken". Try the next.
      console.warn(
        `[stripe] invoice prefix ${invoice_prefix} unavailable: ` +
          `${e instanceof Error ? e.message : e}`,
      );
    }
  }
  // Every candidate taken. Not worth failing a payment over — Stripe will
  // assign its own random prefix.
  if (!created) created = await stripe.customers.create(base);

  await admin
    .from("user_profiles")
    .update({ stripe_customer_id: created.id })
    .eq("id", user.id);

  return created.id;
}
