// ============================================================================
// expire_memberships — nightly Elite lapse sweep (call 2026-09-14).
//
// Kartra sells Elite as a recurring subscription. If a member stops paying,
// nothing told the portal, so they kept Elite access indefinitely. Each payment
// webhook stamps `membership_expires_at`; this job downgrades anyone whose paid
// period ended more than MEMBERSHIP_GRACE_DAYS ago (default 3) back to free_vip.
//
// Members with no recorded expiry are never touched, so manual/comped upgrades
// survive. Set MEMBERSHIP_EXPIRY_DRY_RUN=1 to log what it WOULD do — run it that
// way first and confirm Kartra really posts on every rebill, otherwise paying
// members would be downgraded after their first period.
//
// Requires SUPABASE_SERVICE_ROLE_KEY in the Trigger environment.
// ============================================================================

import { schedules } from "@trigger.dev/sdk/v3";
import { expireLapsedMemberships } from "@/lib/membership";
import { notifySlack } from "@/lib/notify";

export const expireMemberships = schedules.task({
  id: "expire-memberships",
  cron: "30 15 * * *", // 15:30 UTC daily == 01:30 AEST (before the sheet sync)
  maxDuration: 300,
  run: async () => {
    const result = await expireLapsedMemberships();

    if (result.checked > 0) {
      const who = result.downgraded
        .map((d) => `${d.email ?? "unknown"} (${d.plan ?? "no plan"})`)
        .join(", ");
      await notifySlack(
        `expire_memberships${result.dryRun ? " [DRY RUN]" : ""}: ` +
          `${result.checked} lapsed Elite membership(s) → free_vip — ${who}`,
      );
    }

    return result;
  },
});
