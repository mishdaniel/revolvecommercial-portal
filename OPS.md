# OPS — Revolve Commercial Platform

Operational runbook. Audience: Kvell / Jan and whoever maintains the platform.

---

## 1. Environments & secrets

All config is via env vars (`.env.example` lists every key). Set them in three places:

| Where | Keys |
|-------|------|
| **Vercel** project | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `TAVILY_API_KEY`, `SLACK_WEBHOOK_URL`, `SCRAPE_MODE`, `NEXT_PUBLIC_APP_URL` |
| **Trigger.dev** project | `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `ANTHROPIC_API_KEY`, `TAVILY_API_KEY`, `SLACK_WEBHOOK_URL`, `SCRAPE_MODE` |
| **Local** `.env.local` | whatever you need to test |

`SUPABASE_SERVICE_ROLE_KEY` is server-only — never expose it to the browser. It bypasses RLS and is used by Trigger jobs and admin API routes.

---

## 2. First-time Supabase setup

1. Create a Supabase project (under Kvell's org). Enable **Point-in-Time Recovery** and daily snapshots (retain 30 days) — Project → Database → Backups (brief §8).
2. Run the schema and seed:
   ```bash
   psql "$DATABASE_URL" -f supabase/migrations/0001_init.sql
   psql "$DATABASE_URL" -f supabase/seed.sql      # optional sample data
   ```
3. Create a Storage bucket named **`documents`** (private). Lease PDFs are uploaded here.
4. Add the Supabase keys to Vercel + Trigger.dev. The app flips out of demo mode automatically once `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` are present.

---

## 3. Running locally

```bash
npm install
npm run dev                 # demo mode unless .env.local has Supabase keys
npm run trigger:dev         # run scheduled jobs locally (needs TRIGGER_SECRET_KEY)
```

`npm run build && npm run start` runs the production build locally.

---

## 4. Deploying

**App (Vercel):** push to the connected branch, or `vercel --prod`. Vercel auto-detects Next.js. Suggested domain: `app.revolvecommercial.com.au`.

**Jobs (Trigger.dev):**
```bash
npm run trigger:deploy
```
Jobs live in `src/trigger/`. `trigger.config.ts` sets the project ref and externalises Playwright.

---

## 5. Scheduled jobs

| Job | File | Schedule (UTC → AEST) | What it does |
|-----|------|----------------------|--------------|
| `scrape-daily` | `scrape_daily.ts` | `0 17 * * *` → 03:00 | Scrape each source per the active search profile, dedup on `source_url`, write `pending` listings, fan out to scoring. Respects `SCRAPE_MODE`. |
| `score-new-listings` | `score_new_listings.ts` | on demand / after scrape | Score every `ai_score IS NULL` listing with Sonnet using the latest preference profile + recent decisions. |
| `extract-preferences` | `extract_preferences.ts` | `0 18 * * *` → 04:00 | Rebuild `preference_profile` from all decisions; recompute rolling confidence. |
| `enrich-news` | `enrich_news.ts` | `0 19 * * 0` → Mon 05:00 | Per VIP suburb, fetch top-5 area news (Tavily → Anthropic web search fallback), cache 7 days. |
| `extract-lease-data` | `extract_lease_data.ts` | on document upload | Download the lease PDF from Storage, extract fields with Haiku, write `documents.extracted_data`. |

**Inspecting jobs:** Trigger.dev dashboard → your project → Runs. Each run shows logs, payload, and status. Job summaries also post to the Slack webhook (`SLACK_WEBHOOK_URL`).

**Manually re-running:** trigger `score-new-listings` from the Trigger dashboard "Test" tab with an empty payload `{}`.

---

## 6. Scraping mode (brief §11 — unresolved commercial decision)

`SCRAPE_MODE` controls ingestion:

- **`manual`** (default, zero legal risk): no automated scraping. Mish/staff paste a listing URL into the **Approve Listings → Import a listing by URL** box; we fetch that one page's Open Graph metadata. `scrape-daily` is a no-op in this mode.
- **`scrape`**: the Playwright scrapers (`src/lib/scraping/realcommercial.ts`, `commercial_real_estate.ts`) run on `scrape-daily`. **Do not enable until the ToS/legal position is resolved with Jan.** Selectors are best-effort and isolated per-file for easy maintenance when the sites change markup.

---

## 7. Updating search criteria

Settings → Scraper search criteria (states, asset classes, price band, yield floor) → Save. Persists to `search_profiles`. The next `scrape-daily` run uses the active profile. Editable in-app by admin/management.

---

## 8. Adding a user

1. Supabase → Authentication → Users → invite by email (magic link or password). A `user_profiles` row is created automatically (default role `staff`).
2. Set their role in `user_profiles.role`:
   - `admin` / `management` — full access (approve, confirm, edit financials, settings).
   - `staff` — read-only on properties + financials (e.g. the offshore accountant).
   ```sql
   update user_profiles set role = 'management' where id = '<auth-user-id>';
   ```

---

## 9. Rolling back a bad deploy

**App:** Vercel → Deployments → pick the last good deployment → **Promote to Production** (instant). Or `vercel rollback`.

**Database:** Supabase → Database → Backups → restore a snapshot, or use PITR to a timestamp. Migrations are additive — to revert schema, write a down-migration; never edit `0001_init.sql` after it's applied in production.

**Jobs:** Trigger.dev keeps deploy history; redeploy a prior version with `trigger.dev deploy` from the matching git commit.

---

## 10. Cost control (brief §8 — under $200/mo)

- Scoring uses Sonnet, document extraction uses Haiku (cheaper). Override via `ANTHROPIC_SCORING_MODEL` / `ANTHROPIC_EXTRACTION_MODEL`.
- Area news is cached 7 days/suburb.
- At current scale (~30 scrapes/day, ~5 decisions/day) LLM spend is well within budget.

---

## 11. Logging & alerts

- **Jobs:** Trigger.dev dashboard.
- **App errors:** Vercel logs.
- **Both:** job summaries + failures post to Slack via `SLACK_WEBHOOK_URL` (`src/lib/notify.ts`).
- **Audit:** every approve/reject/confirm writes an `audit_log` row (who + when).
