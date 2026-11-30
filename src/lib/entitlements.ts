// ============================================================================
// Paid property analysis — who has bought what.
//
// Two tables (migration 0016):
//   analysis_purchases     — what they paid for, and how many credits remain
//   analysis_entitlements  — which properties they may read a report on
//
// Members can READ their own rows under RLS but can never write them. Every
// write here goes through the service-role client, called only from the Stripe
// webhook and from the report route when it spends a credit — so nobody can
// grant themselves an analysis.
//
// In demo mode everything is unlocked, so the portal stays clickable with no
// database and no Stripe keys.
// ============================================================================

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isDemoMode } from "@/lib/data/repository";
import type { AnalysisKind } from "@/lib/stripe";

export interface CreditBalance {
  remaining: number;
  /** Soonest expiry among the purchases that still have credits left. */
  expiresAt: string | null;
}

/** Has this member paid for an analysis of this property? */
export async function hasAnalysisAccess(
  userId: string,
  propertyId: string,
): Promise<boolean> {
  if (isDemoMode()) return true;
  const supabase = createClient();
  if (!supabase) return false;
  const { data } = await supabase
    .from("analysis_entitlements")
    .select("id")
    .eq("user_id", userId)
    .eq("property_id", propertyId)
    .maybeSingle();
  return Boolean(data);
}

/** Unspent, unexpired credits. */
export async function creditBalance(userId: string): Promise<CreditBalance> {
  if (isDemoMode()) return { remaining: 0, expiresAt: null };
  const supabase = createClient();
  if (!supabase) return { remaining: 0, expiresAt: null };

  const { data } = await supabase
    .from("analysis_purchases")
    .select("credits_total, credits_used, credits_expire_at")
    .eq("user_id", userId);

  const now = Date.now();
  let remaining = 0;
  let expiresAt: string | null = null;

  for (const row of data ?? []) {
    const expiry = row.credits_expire_at as string | null;
    if (expiry && new Date(expiry).getTime() < now) continue; // lapsed
    const left = (row.credits_total as number) - (row.credits_used as number);
    if (left <= 0) continue;
    remaining += left;
    if (expiry && (!expiresAt || expiry < expiresAt)) expiresAt = expiry;
  }
  return { remaining, expiresAt };
}

/**
 * Record a completed Stripe checkout. Idempotent on the session id, so a
 * redelivered webhook doesn't hand out a second set of credits.
 */
export async function recordPurchase(opts: {
  userId: string;
  kind: AnalysisKind;
  credits: number;
  sessionId: string;
  paymentRef?: string | null;
  amountCents?: number | null;
  currency?: string | null;
  expiresAt?: string | null;
}): Promise<{ id: string; alreadyRecorded: boolean } | null> {
  const admin = createAdminClient();
  if (!admin) return null;

  const { data: existing } = await admin
    .from("analysis_purchases")
    .select("id")
    .eq("stripe_session_id", opts.sessionId)
    .maybeSingle();
  if (existing) return { id: existing.id as string, alreadyRecorded: true };

  const { data, error } = await admin
    .from("analysis_purchases")
    .insert({
      user_id: opts.userId,
      kind: opts.kind,
      credits_total: opts.credits,
      credits_used: 0,
      stripe_session_id: opts.sessionId,
      stripe_payment_ref: opts.paymentRef ?? null,
      amount_cents: opts.amountCents ?? null,
      currency: opts.currency ?? "aud",
      credits_expire_at: opts.expiresAt ?? null,
    })
    .select("id")
    .single();

  if (error) throw error;
  return { id: data.id as string, alreadyRecorded: false };
}

/**
 * Spend one credit on a property. Returns false when nothing is left to spend.
 *
 * The credit is taken from the purchase that expires soonest, so a member never
 * loses a credit they could have used. Not a transaction — with one member
 * clicking one button at a time, the race isn't worth a stored procedure; the
 * `credits_used <= credits_total` constraint is the backstop either way.
 */
export async function consumeCredit(
  userId: string,
  propertyId: string,
  opts: { skipIfEntitled?: boolean } = {},
): Promise<boolean> {
  if (isDemoMode()) return true;
  const admin = createAdminClient();
  if (!admin) return false;

  if (opts.skipIfEntitled !== false) {
    const { data: already } = await admin
      .from("analysis_entitlements")
      .select("id")
      .eq("user_id", userId)
      .eq("property_id", propertyId)
      .maybeSingle();
    if (already) return true; // already paid for this one
  }

  const nowIso = new Date().toISOString();
  const { data: rows } = await admin
    .from("analysis_purchases")
    .select("id, credits_total, credits_used, credits_expire_at")
    .eq("user_id", userId)
    .order("credits_expire_at", { ascending: true, nullsFirst: false });

  const usable = (rows ?? []).find((r) => {
    const expiry = r.credits_expire_at as string | null;
    if (expiry && expiry < nowIso) return false;
    return (r.credits_total as number) - (r.credits_used as number) > 0;
  });
  if (!usable) return false;

  const { error } = await admin
    .from("analysis_purchases")
    .update({ credits_used: (usable.credits_used as number) + 1 })
    .eq("id", usable.id);
  if (error) throw error;

  await grantEntitlement(userId, propertyId, usable.id as string);
  return true;
}

/** Give a member read access to a property's report. */
export async function grantEntitlement(
  userId: string,
  propertyId: string,
  purchaseId?: string | null,
): Promise<void> {
  const admin = createAdminClient();
  if (!admin) return;
  const { error } = await admin
    .from("analysis_entitlements")
    .upsert(
      { user_id: userId, property_id: propertyId, purchase_id: purchaseId ?? null },
      { onConflict: "user_id,property_id" },
    );
  if (error) throw error;
}

// --- Webhook idempotency ----------------------------------------------------

/** True when this Stripe event has already been handled. */
export async function eventAlreadyHandled(id: string): Promise<boolean> {
  const admin = createAdminClient();
  if (!admin) return false;
  const { data } = await admin
    .from("stripe_events")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  return Boolean(data);
}

export async function markEventHandled(id: string, type: string): Promise<void> {
  const admin = createAdminClient();
  if (!admin) return;
  await admin.from("stripe_events").upsert({ id, type }, { onConflict: "id" });
}
