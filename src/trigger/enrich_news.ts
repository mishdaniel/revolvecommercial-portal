// ============================================================================
// enrich_news — runs weekly (Mon 05:00 AEST = 19:00 UTC Sun). For each suburb
// with at least one VIP property, fetches the top 5 area-news items and caches
// them. Skips suburbs refreshed within the last 7 days. (brief 4.7 / 5.4)
// ============================================================================

import { schedules } from "@trigger.dev/sdk/v3";
import { createAdminClient } from "@/lib/supabase/admin";
import { fetchAreaNews } from "@/lib/ai/news";
import { notifySlack } from "@/lib/notify";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export const enrichNews = schedules.task({
  id: "enrich-news",
  cron: "0 19 * * 0", // Sunday 19:00 UTC == Monday 05:00 AEST
  maxDuration: 600,
  run: async () => {
    const supabase = createAdminClient();
    if (!supabase) throw new Error("Service-role Supabase not configured");

    const { data: props } = await supabase
      .from("properties")
      .select("suburb, state")
      .eq("in_vip_list", true);

    const seen = new Set<string>();
    const suburbs = (props ?? []).filter((p: { suburb: string | null; state: string | null }) => {
      const key = `${p.suburb}|${p.state}`;
      if (!p.suburb || seen.has(key)) return false;
      seen.add(key);
      return true;
    }) as { suburb: string; state: string }[];

    let refreshed = 0;
    for (const { suburb, state } of suburbs) {
      // 7-day cache check.
      const { data: latest } = await supabase
        .from("area_news")
        .select("fetched_at")
        .eq("suburb", suburb)
        .eq("state", state)
        .order("fetched_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (latest?.fetched_at && Date.now() - new Date(latest.fetched_at).getTime() < SEVEN_DAYS_MS) {
        continue;
      }

      const items = await fetchAreaNews(suburb, state);
      for (const item of items) {
        await supabase.from("area_news").upsert(
          {
            suburb,
            state,
            title: item.title,
            source: item.source,
            url: item.url ?? null,
            published_date: item.published_date ?? null,
            relevance_score: item.relevance_score ?? null,
            fetched_at: new Date().toISOString(),
          },
          { onConflict: "suburb,state,url" },
        );
      }
      if (items.length) refreshed++;
    }

    await notifySlack(`enrich_news: refreshed ${refreshed} suburb(s)`);
    return { refreshed };
  },
});
