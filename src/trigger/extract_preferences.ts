// ============================================================================
// extract_preferences — DISABLED (2026-07).
//
// Part of the AI scoring/learning system, which was retired: listings are
// researched and approved by hand. This daily job used to ask Claude to rebuild
// the preference profile; it's now a no-op so it costs nothing if it fires. The
// cron is removed so Trigger.dev no longer schedules it. Decisions are still
// recorded in the DB (kept for history) — nothing consumes them. To re-enable,
// restore the body from git history.
// ============================================================================

import { schedules } from "@trigger.dev/sdk/v3";

export const extractPreferencesJob = schedules.task({
  id: "extract-preferences",
  maxDuration: 300,
  run: async () => {
    return { disabled: true };
  },
});
