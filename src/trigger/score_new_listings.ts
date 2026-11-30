// ============================================================================
// score_new_listings — DISABLED (2026-07).
//
// The AI score was retired: listings are researched and approved by hand, so the
// machine score added no signal on the approved side and cost a Claude call per
// listing on the intake side. This task is kept as a no-op so its Trigger.dev
// registration and any existing triggers don't error. To re-enable, restore the
// body from git history (it called scoreUnscoredListings via the admin client).
// ============================================================================

import { task } from "@trigger.dev/sdk/v3";

export const scoreNewListings = task({
  id: "score-new-listings",
  maxDuration: 600,
  run: async () => {
    return { disabled: true, scored: 0 };
  },
});
