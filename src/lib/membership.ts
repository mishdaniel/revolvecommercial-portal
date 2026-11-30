// ============================================================================
// Membership term + expiry. SERVER ONLY.
//
// Elite is a recurring Kartra subscription, so the portal has to know when a
// paid period ends — otherwise someone who stops paying keeps Elite forever.
// Every payment webhook stamps `membership_expires_at`; the nightly
// expire_memberships job downgrades anyone past it (plus a grace window).
//
// IMPORTANT: this assumes Kartra posts to /api/kartra/upgrade on EVERY
// successful rebill, not just the first purchase. If it only posts once, a
// paying monthly member would be wrongly downgraded after their first period.
// Hence MEMBERSHIP_EXPIRY_DRY_RUN=1 — run it in that mode first and read the
// logs before letting it act.
// ============================================================================

import { createAdminClient } from "@/lib/supabase/admin";

export type PlanTerm = "monthly" | "annual" | "three_year";

/** Days of slack after the paid period before access is pulled. */
export function graceDays(): number {
  const raw = Number(process.env.MEMBERSHIP_GRACE_DAYS);
  return Number.isFinite(raw) && raw >= 0 ? raw : 3;
}

/**
 * Work out the billing term from the Kartra plan/product name.
 * Mish's plans: Basic ($39/mo) · Pro ($395/yr) · Premium ($1,190 / 3 years).
 */
export function parsePlanTerm(plan: string | null | undefined): PlanTerm | null {
  if (!plan) return null;
  const p = plan.toLowerCase();
  // Check the multi-year case first — "3-year" also matches /year/.
  if (/(^|\D)3\s*[-\s]?(year|yr)/.test(p) || /three[-\s]?year/.test(p) || /premium/.test(p)) {
    return "three_year";
  }
  if (/year|yr|annual|annually/.test(p) || /\bpro\b/.test(p)) return "annual";
  if (/month|mo\b|monthly/.test(p) || /\bbasic\b/.test(p)) return "monthly";
  return null;
}

function addTerm(from: Date, term: PlanTerm): Date {
  const d = new Date(from.getTime());
  if (term === "monthly") d.setMonth(d.getMonth() + 1);
  else if (term === "annual") d.setFullYear(d.getFullYear() + 1);
  else d.setFullYear(d.getFullYear() + 3);
  return d;
}

/**
 * When the paid period ends.
 *
 * Prefers a real date from the payload (Kartra's next bill date is the source
 * of truth); falls back to deriving it from the plan name. Returns null when
 * neither is available, which means "never auto-downgrade this member".
 */
export function membershipExpiry(
  plan: string | null | undefined,
  explicit?: string | null,
  from: Date = new Date(),
): string | null {
  if (explicit) {
    const parsed = new Date(explicit);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }
  const term = parsePlanTerm(plan);
  if (!term) return null;
  return addTerm(from, term).toISOString();
}

export type ExpirySweep = {
  checked: number;
  downgraded: { email: string | null; plan: string | null; expiredAt: string }[];
  dryRun: boolean;
};

/**
 * Downgrade Elite members whose paid period ended more than the grace window
 * ago. Members with no known expiry (manual upgrades, comped accounts) are left
 * alone. Set MEMBERSHIP_EXPIRY_DRY_RUN=1 to log without changing anything.
 */
export async function expireLapsedMemberships(): Promise<ExpirySweep> {
  const dryRun = process.env.MEMBERSHIP_EXPIRY_DRY_RUN === "1";
  const admin = createAdminClient();
  if (!admin) throw new Error("expire_memberships requires SUPABASE_SERVICE_ROLE_KEY.");

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - graceDays());

  const { data, error } = await admin
    .from("user_profiles")
    .select("id, display_name, membership_plan, membership_expires_at")
    .eq("role", "elite_vip")
    .not("membership_expires_at", "is", null)
    .lt("membership_expires_at", cutoff.toISOString());
  if (error) throw error;

  const lapsed = data ?? [];
  const downgraded: ExpirySweep["downgraded"] = [];

  for (const row of lapsed) {
    const label = (row.display_name as string) ?? null;
    const expiredAt = row.membership_expires_at as string;
    const plan = (row.membership_plan as string) ?? null;
    downgraded.push({ email: label, plan, expiredAt });

    if (dryRun) {
      console.warn(
        `[expire_memberships] DRY RUN — would downgrade ${label} (${plan ?? "no plan"}), expired ${expiredAt}`,
      );
      continue;
    }

    const { error: updateError } = await admin
      .from("user_profiles")
      .update({
        role: "free_vip",
        membership_plan: null,
        membership_expires_at: null,
        membership_updated_at: new Date().toISOString(),
      })
      .eq("id", row.id as string);
    if (updateError) {
      console.error(`[expire_memberships] failed to downgrade ${label}:`, updateError);
    }
  }

  return { checked: lapsed.length, downgraded, dryRun };
}
