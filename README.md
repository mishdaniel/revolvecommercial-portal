# Revolve Commercial Platform

AI-driven commercial property intelligence for Revolve Commercial (Mish Daniel). Automates the discovery → analysis → curation pipeline behind the monthly VIP Picks list. Built to the [developer brief](./Revolve_Commercial_Dev_Brief.md).

- **Frontend / backend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind
- **Database / auth / storage:** Supabase (Postgres + RLS, Auth, Storage)
- **Scheduled jobs:** Trigger.dev v3 (scrape, score, preference extraction, news, lease)
- **LLM:** Anthropic Claude — Sonnet (`claude-sonnet-4-6`) for scoring, Haiku (`claude-haiku-4-5`) for document extraction
- **Hosting:** Vercel

## Quick start (local)

```bash
npm install
npm run dev           # http://localhost:3000
```

**The app boots in DEMO MODE with no configuration.** With no Supabase keys set, it serves the bundled sample data (the prototype's six April-2026 VIP picks, eight incoming listings, learned patterns). Every screen renders and the approval flow works in-memory. This is the fastest way to see the product.

To run against a real database, copy `.env.example` to `.env.local` and fill in the Supabase + Anthropic keys (see [OPS.md](./OPS.md)).

## What's here

| Area | Path |
|------|------|
| VIP Picks dashboard | `/picks` → `src/app/(dashboard)/picks` |
| Approve Listings queue | `/approve` → `src/app/(dashboard)/approve` |
| Property detail (calculator, paydown, news, lease upload) | `/properties/[code]` |
| Settings (search criteria, status) | `/settings` |
| Login (password + reset) | `/login` |
| Data layer (demo + Supabase) | `src/lib/data/repository.ts` |
| Financial engine | `src/lib/financial/` |
| AI (scoring, preferences, lease, news) | `src/lib/ai/` |
| Scrapers + Open Graph import | `src/lib/scraping/` |
| Scheduled jobs | `src/trigger/` |
| Database schema + RLS | `supabase/migrations/0001_init.sql` |
| Seed data | `supabase/seed.sql` |

## Scripts

```bash
npm run dev          # local dev server
npm run build        # production build
npm run start        # run the production build
npm run typecheck    # tsc --noEmit
npm run trigger:dev  # run Trigger.dev jobs locally
```

## Demo vs live mode

The data layer (`src/lib/data/repository.ts`) is the single access point for every page and API route. It checks whether Supabase is configured and either:

- **Demo mode** — reads/writes an in-memory store seeded from `src/lib/data/seed.ts`.
- **Live mode** — reads/writes Postgres via the Supabase server client (RLS enforced).

Switching modes is purely an env-var change — no code changes.

## The learning system (the core of the brief)

In-context learning, not a custom model — three layers (brief §4.4):

1. **RAG retrieval** — `src/lib/ai/scoring.ts` ranks the 30 most relevant past decisions (asset type, price band, region, recency) into the scoring prompt.
2. **Preference extraction** — `src/trigger/extract_preferences.ts` runs daily, distils a fresh `preference_profile`, and feeds it into every score. This is what the "What the AI has learned" panel reads.
3. **Confidence tracking** — every decision logs an AI-vs-human agreement row; the rolling rate over the last 50 is the AI confidence %.

See [OPS.md](./OPS.md) for deployment, jobs, users, and rollback. See [HANDOVER.md](./HANDOVER.md) for the per-view guide written for Mish.
