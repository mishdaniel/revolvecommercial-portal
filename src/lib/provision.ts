// ============================================================================
// Member provisioning — SERVER ONLY. Creates/updates auth users and their role
// via the service-role client, so role assignment never happens client-side
// (which the role guard in 0008 forbids anyway).
//
// Used by:
//   • POST /api/auth/register   — public free-VIP self-signup
//   • POST /api/kartra/upgrade   — Kartra payment webhook → elite upgrade
// ============================================================================

import { createAdminClient } from "@/lib/supabase/admin";

export type MemberTier = "free_vip" | "elite_vip";

/**
 * What a payment told us about the membership. `plan` is the Kartra product
 * (Basic / Pro / Premium); `unmatched` marks a payment whose email did not
 * belong to any registered member, so a human can merge the accounts.
 */
export type MembershipInfo = {
  plan?: string | null;
  /** End of the paid period; the nightly sweep downgrades past this. */
  expiresAt?: string | null;
  unmatched?: boolean;
};

/** Contact details captured by the Free VIP opt-in form (call 2026-09-09). */
export type MemberContact = {
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  consent?: boolean;
};

/** "Jane Smith" → display name, falling back to the email. */
function displayNameFor(email: string, contact?: MemberContact): string {
  const name = [contact?.firstName, contact?.lastName]
    .map((s) => s?.trim())
    .filter(Boolean)
    .join(" ");
  return name || email;
}

/** Scan auth users for a matching email (listUsers has no server-side filter). */
async function findAuthUserId(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  email: string,
): Promise<string | null> {
  const target = email.trim().toLowerCase();
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    const users = data?.users ?? [];
    if (error || users.length === 0) break;
    const match = users.find((u) => (u.email ?? "").toLowerCase() === target);
    if (match) return match.id;
    if (users.length < 200) break;
  }
  return null;
}

async function setRole(
  admin: NonNullable<ReturnType<typeof createAdminClient>>,
  id: string,
  role: MemberTier,
  displayName: string,
  contact?: MemberContact,
  membership?: MembershipInfo,
  opts?: { keepRole?: boolean },
): Promise<void> {
  const row: Record<string, unknown> = { id, display_name: displayName };
  // An admin or staff member who buys a membership must not be demoted into the
  // member portal by their own purchase — record what they bought, leave the
  // role alone.
  if (!opts?.keepRole) row.role = role;
  if (membership) {
    // Plan is only meaningful while they hold it; a downgrade clears it.
    row.membership_plan = role === "elite_vip" ? membership.plan ?? null : null;
    // A downgrade clears the expiry so the sweep has nothing left to act on.
    row.membership_expires_at = role === "elite_vip" ? membership.expiresAt ?? null : null;
    row.membership_updated_at = new Date().toISOString();
    if (membership.unmatched !== undefined) row.membership_unmatched = membership.unmatched;
  }
  if (contact) {
    row.first_name = contact.firstName?.trim() || null;
    row.last_name = contact.lastName?.trim() || null;
    row.phone = contact.phone?.trim() || null;
    if (contact.consent) row.consent_at = new Date().toISOString();
  }
  const { error } = await admin.from("user_profiles").upsert(row, { onConflict: "id" });
  if (error) throw error;
}

/** Roles that run the admin tool. A purchase must never overwrite one. */
function isInternalRole(role: string | undefined): boolean {
  return role === "admin" || role === "management" || role === "staff";
}

export class SignupError extends Error {
  constructor(
    message: string,
    public code: "exists" | "config" | "invalid" | "failed",
  ) {
    super(message);
  }
}

/**
 * Create a Free VIP member (email pre-confirmed so they can sign in straight
 * away). Throws SignupError('exists') if the email is already registered.
 */
export async function createFreeMember(
  email: string,
  password: string,
  contact?: MemberContact,
): Promise<string> {
  const admin = createAdminClient();
  if (!admin) throw new SignupError("Signups require the live database.", "config");

  const displayName = displayNameFor(email, contact);
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (error) {
    const already = /already|registered|exists/i.test(error.message);
    throw new SignupError(
      already ? "That email is already registered — please sign in." : error.message,
      already ? "exists" : "failed",
    );
  }
  const id = data.user?.id;
  if (!id) throw new SignupError("Could not create the account.", "failed");
  await setRole(admin, id, "free_vip", displayName, contact);
  return id;
}

/**
 * Upgrade (or downgrade) a member to a tier by email. If no account exists yet
 * — someone paid in Kartra before joining the free list — an account is created
 * at that tier; they access it via magic link / password reset.
 */
export async function setMemberTierByEmail(
  email: string,
  tier: MemberTier,
  membership?: MembershipInfo,
): Promise<{ created: boolean; id: string }> {
  const admin = createAdminClient();
  if (!admin) throw new SignupError("Server not configured (no service role key).", "config");

  const existingId = await findAuthUserId(admin, email);
  if (existingId) {
    const { data: existing } = await admin
      .from("user_profiles")
      .select("role")
      .eq("id", existingId)
      .maybeSingle();
    const internal = isInternalRole(existing?.role as string | undefined);
    if (internal) {
      console.warn(
        `[provision] ${email} holds the internal role "${existing?.role}" — recording ` +
          `the membership but leaving the role unchanged.`,
      );
    }
    await setRole(
      admin,
      existingId,
      tier,
      email,
      undefined,
      { ...membership, unmatched: false },
      { keepRole: internal },
    );
    return { created: false, id: existingId };
  }

  // No registered member owns this email. Most often that means they paid with
  // a different address than they registered with, so the new account is
  // flagged rather than quietly left as a duplicate.
  console.warn(
    `[provision] no member matched ${email} — creating a new ${tier} account. ` +
      "If they registered under another address these must be merged by hand.",
  );

  const { data, error } = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { display_name: email },
  });
  if (error) throw new SignupError(error.message, "failed");
  const id = data.user?.id;
  if (!id) throw new SignupError("Could not create the account.", "failed");
  await setRole(admin, id, tier, email, undefined, { ...membership, unmatched: true });
  return { created: true, id };
}

/**
 * Set a member's tier by Supabase user id — the Stripe path.
 *
 * Stripe checkout sessions carry `client_reference_id` / metadata, so unlike
 * the Kartra webhook (which can only match on the paying email) we know exactly
 * which account paid. `setMemberTierByEmail` remains for Kartra and as the
 * fallback when a Stripe event somehow arrives without the id.
 *
 * `billing` records who bills this member while Kartra and Stripe run in
 * parallel — the nightly expiry sweep must not apply Stripe assumptions to a
 * Kartra-era row.
 */
export async function setMemberTierById(
  id: string,
  tier: MemberTier,
  membership?: MembershipInfo,
  billing?: { source?: "kartra" | "stripe"; customerId?: string | null; subscriptionId?: string | null },
): Promise<void> {
  const admin = createAdminClient();
  if (!admin) throw new SignupError("Server not configured (no service role key).", "config");

  const { data: profile } = await admin
    .from("user_profiles")
    .select("display_name, role")
    .eq("id", id)
    .maybeSingle();

  const internal = isInternalRole(profile?.role as string | undefined);
  if (internal) {
    console.warn(
      `[provision] ${id} holds the internal role "${profile?.role}" — recording the ` +
        `membership but leaving the role unchanged.`,
    );
  }

  await setRole(
    admin,
    id,
    tier,
    (profile?.display_name as string) ?? "",
    undefined,
    { ...membership, unmatched: false },
    { keepRole: internal },
  );

  if (billing) {
    const row: Record<string, unknown> = {};
    if (billing.source) row.billing_source = billing.source;
    // Only ever SET these, never clear them. A payment-mode session (an
    // analysis) often carries no customer, and writing that null wiped the
    // customer id stored by an earlier subscription — which silently broke
    // cancel, invoices and plan changes for that member.
    if (billing.customerId) row.stripe_customer_id = billing.customerId;
    if (billing.subscriptionId) row.stripe_subscription_id = billing.subscriptionId;
    if (Object.keys(row).length) {
      await admin.from("user_profiles").update(row).eq("id", id);
    }
  }
}

/** Find the member behind a Stripe customer id, for events that carry no metadata. */
export async function memberIdByStripeCustomer(customerId: string): Promise<string | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("user_profiles")
    .select("id")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();
  return (data?.id as string) ?? null;
}
