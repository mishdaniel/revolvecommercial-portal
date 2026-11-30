# Revolve Commercial Platform — Developer Brief

**Client:** Revolve Commercial (Mish Daniel)
**Engagement:** Kvell / Jan Rautenbach
**Status:** Prototype complete, ready for production build
**Last updated:** May 2026

---

## 1. Background

Revolve Commercial is a Brisbane-based commercial property buyers agent run by Mish Daniel. The business sources investment-grade commercial properties (primarily in QLD and NSW) and helps clients acquire them.

Today the workflow is manual: Mish sources properties from RealCommercial.com.au and CommercialRealEstate.com.au, adds them to a master spreadsheet, and her staff manually pull data from Information Memorandums (IMs) and perform financial analysis using a templated Excel model. A curated monthly "VIP Picks" list is then distributed to clients.

The opportunity is to automate the discovery, analysis, and distribution pipeline so Mish can focus on selling and mentoring rather than data entry. This brief covers the platform build.

---

## 2. Business model context

The platform underpins a tiered offer Mish is rolling out to her audience:

1. **Free tier (VIP list):** monthly summary list with price, yield, location
2. **Paid due diligence report ($100):** AI-generated full report for a single property
3. **Premium package ($500):** report plus financial analysis package
4. **Mentoring program ($15,000):** 12-month commercial property mentoring funnel-fed by the free tier

The platform must therefore support both internal workflow (Mish and staff) and client-facing delivery (paid reports, list distribution). The current brief covers the internal workflow plus the data foundation that paid tiers will sit on. Paid checkout, subscription billing, and the client portal are explicitly out of scope for this phase but the data model should not preclude them.

---

## 3. Prototype reference

A clickable Next.js prototype has been built and demonstrates the intended UX, visual language, and feature scope. It is the single source of truth for design direction and naming conventions. The dev should clone it, run it locally, and use it as a visual reference throughout the build.

The prototype contains realistic sample data, including six properties sourced from Mish's actual April 2026 VIP list, eight incoming listings for the approval queue, learned-pattern examples, and a working financial calculator that mirrors the Excel template logic exactly.

The prototype is a single-file React component for simplicity. Production should refactor into proper module structure (suggested layout in section 9).

---

## 4. Functional requirements

### 4.1 Daily listings scrape (new)

Run a scheduled job overnight that scrapes new commercial property listings from RealCommercial.com.au and CommercialRealEstate.com.au based on configurable criteria. Listings already in the system should be deduplicated. New listings are written to the `incoming_listings` table with status `pending`.

**Search criteria (configurable, persisted in `search_profiles`):**

- States: QLD and NSW initially, expandable to all of Australia
- Asset classes: Office, Retail, Industrial, Mixed-use, Medical
- Price range: $1M to $20M (default)
- Yield floor: 5.5% (soft, used for scoring not filtering)
- Date range: listings added in the last 24 hours

**Listing data captured per record:**

- Source URL and source name (RealCommercial or CommercialRealEstate)
- Listing reference / agent code
- Address (full, plus parsed suburb, state, postcode)
- Listing title and full description text
- Price (asking, sale, or POA flag)
- Stated yield (where given)
- Asset class / property type tags
- NLA / land area
- Photos (URLs, downloaded async to Supabase Storage)
- IM URL where present (do not extract or store the IM file in this phase; store the link)
- Agent name and contact (publicly available)
- Date listed and date last updated

### 4.2 AI preliminary scoring

Each new listing is scored automatically when ingested. The score is a 0 to 5 numerical rating plus a verdict (`Likely fit` / `Borderline` / `Likely reject`) and a one-paragraph reasoning string.

The scoring is performed by an LLM (Claude Sonnet) called with a prompt that includes:

- The listing data (full)
- The last 30 to 50 decisions Mish has made, with her reasoning text (RAG retrieval, weighted to most recent)
- Mish's extracted preference profile (see section 4.4)

The reasoning string is shown to Mish so she can understand why the AI scored as it did. This builds trust and helps her course-correct when the AI is wrong.

### 4.3 Approval queue (the Approve Listings section)

Mish reviews the queue. For each listing she can:

- See the listing summary, AI score, reasoning, and full description
- Click into a detail view showing all photos, the source listing link, and pulled metadata
- Add free-text reasoning (mandatory) explaining why she's approving or rejecting
- Click Approve (moves listing to VIP picks pool) or Reject (files with reason)

Approved listings are promoted to the `properties` table and become available in the VIP Picks view. Rejected listings stay in `incoming_listings` with status `rejected` and the reason attached. Both are used as training data for future scoring.

**Important:** the reason field is mandatory because it is the primary mechanism for the AI to learn. The UI should not allow submission without it. If Mish wants to bulk-approve or bulk-reject obvious cases, allow this but require a single shared reason for the batch.

### 4.4 The learning system

This is the most important part of the brief and deserves the most attention.

**Approach: in-context learning with periodic preference extraction.**

We are not training a custom model. We are using Claude with strong prompting and retrieval to mimic Mish's judgement. This is faster to ship, easier to iterate, transparent (Mish can see why decisions were made), and good enough for the scale of decisions involved (a few thousand per year, not millions).

**Three layers:**

1. **Recent decision retrieval (RAG).** When scoring a new listing, retrieve the 30 to 50 most relevant past decisions. Relevance is determined by a combination of asset type match, price band match, region match, and recency. Pass these to the LLM as in-context examples in the prompt.

2. **Preference profile extraction (batch job).** Once a day, run a background job that reads all of Mish's decisions and asks Claude to produce a structured preference profile: things she consistently approves, things she consistently rejects, edge cases and exceptions. Store this as `preference_profile` and include it in every scoring prompt. This is what the prototype's "What the AI has learned" panel reads from.

3. **Confidence tracking.** For each AI score, store the score and verdict. When Mish makes a decision, compare it against the AI's verdict. Track agreement rate over a rolling window (last 50 decisions). This is the AI confidence percentage shown in the UI. When it climbs above 85%, the system can offer to auto-file obvious rejections (Mish opts in per category).

**Prompt structure (suggested):**

```
You are scoring a new commercial property listing against Mish Daniel's
proven investment criteria. Mish is a Brisbane-based commercial property
buyers agent with 15+ years experience.

HER PREFERENCE PROFILE (extracted from 47 prior decisions):
[preference_profile content]

HER MOST RECENT DECISIONS (most relevant first, 30 examples):
[for each: listing summary | her decision | her reasoning]

NEW LISTING TO SCORE:
[full listing data]

Return JSON:
{
  "score": 0.0 to 5.0,
  "verdict": "Likely fit" | "Borderline" | "Likely reject",
  "reasoning": "one paragraph, max 80 words, explaining the score in
                terms that reference Mish's known preferences"
}
```

Use Anthropic structured outputs to enforce the JSON shape. Note from the FloScale build: structured output does not strictly enforce length or content rules, so banned phrases and length caps must be stated in plain English in the prompt itself.

### 4.5 Property analysis and financial calculator

For each property in the VIP Picks pool, the system must produce a financial analysis matching the Revolve Excel template logic. The prototype implements this calculation correctly; see `calculate()` and `paydownProjection()` in `app/page.jsx`.

Key calculations:

- Stamp duty (QLD scale, expandable to other states)
- Acquisition costs (building inspection, bank valuation, legal, buyers agent fee at 2.5%, stamp duty)
- Total capital required (deposit + acquisition costs)
- Mortgage and yearly interest
- Yearly net income (gross less outgoings less management fee)
- Cash flow, cash on cash return, debt coverage ratio, net yield
- 10-year paydown projection with 3% rental growth assumption

Inputs must be editable per property. Defaults: 65% LVR, 6% interest rate, 5% management fee. Outgoings should be extracted from the IM where possible; for now, allow manual entry with a default of 18% of gross.

### 4.6 Document upload and analysis

Mish should be able to upload supporting documents to each property record. Initial scope: lease agreements (PDF). Future scope: contracts, building inspections, environmental reports.

For each uploaded lease, the system runs a Claude call with the PDF as input and extracts:

- Tenant name
- Lease commencement and expiry dates
- WALE remaining
- Annual rental review type (CPI / fixed / market)
- Net or gross lease structure
- Options remaining
- Make-good clause summary
- Bank guarantee or security deposit details

The extracted structured data is shown alongside the property and used to enrich the AI scoring for future similar properties.

### 4.7 Area news block

For each property suburb, surface relevant news articles. Three sources to consider:

- Tavily search API for general web search
- Local council planning portals (where API access exists)
- Anthropic web search tool (already available in your stack)

Pull three to five items per property, ranked by relevance to commercial property impact. Cache results for seven days per suburb to control API costs. The prototype shows what good results look like; do not invent results, only show what the search returns.

### 4.8 Property rating and admin override

Each property has an AI-generated rating (the 0 to 5 score with verdict). Management (Mish or her staff) can override the AI rating with their own confirmation, or leave it as is.

Two states per property: `ai_only` (the AI score is the displayed rating) and `confirmed` (Mish has reviewed and confirmed). A simple checkbox toggle in the property view handles this. Confirmed status is the green tick in the prototype's VIP Picks dashboard.

### 4.9 VIP Picks list distribution

Out of scope for this phase but the data model must support it. Approved and confirmed properties form the monthly VIP Picks list. A future phase will add email distribution, public landing pages, and paid checkout for individual reports.

---

## 5. Technical architecture

### 5.1 Stack

Aligned with Jan's existing FloScale stack so the dev's existing knowledge transfers and tooling is shared:

- **Frontend:** Next.js 14 (App Router), React 18, Tailwind CSS
- **Backend:** Next.js API routes plus Trigger.dev for scheduled jobs
- **Database:** Supabase Postgres with Row Level Security
- **Storage:** Supabase Storage for photos and uploaded documents
- **Auth:** Supabase Auth, magic link plus password
- **LLM:** Anthropic Claude (Sonnet for scoring, Haiku for document extraction where speed matters more than quality)
- **Hosting:** Vercel
- **Scraping:** Playwright (via Trigger.dev jobs) — see legal note in section 11

### 5.2 Module structure

Refactor the prototype into proper modules. Suggested layout:

```
src/
├── app/
│   ├── (auth)/                    # login, signup
│   ├── (dashboard)/
│   │   ├── picks/                 # VIP Picks dashboard
│   │   ├── approve/               # Approve Listings queue
│   │   ├── properties/[id]/       # Property detail
│   │   ├── settings/              # Search profiles, criteria
│   │   └── layout.tsx
│   ├── api/
│   │   ├── listings/
│   │   ├── decisions/
│   │   ├── properties/
│   │   └── scoring/
│   └── layout.tsx
├── lib/
│   ├── supabase/                  # client, server, admin
│   ├── ai/
│   │   ├── scoring.ts             # listing scoring
│   │   ├── preferences.ts         # preference extraction
│   │   ├── lease.ts               # lease document analysis
│   │   └── news.ts                # area news fetching
│   ├── financial/
│   │   ├── calculator.ts          # financial calc engine
│   │   ├── stamp_duty.ts          # state-by-state stamp duty
│   │   └── paydown.ts             # paydown projection
│   └── scraping/
│       ├── realcommercial.ts
│       └── commercial_real_estate.ts
├── components/
│   ├── listings/                  # approve queue components
│   ├── properties/                # property card, detail
│   ├── analysis/                  # calculator UI, AI panel
│   └── ui/                        # primitives
└── trigger/
    ├── scrape_daily.ts            # 03:00 AEST scrape
    ├── score_new_listings.ts      # follows scrape
    ├── extract_preferences.ts     # daily preference update
    └── enrich_news.ts             # weekly per suburb
```

### 5.3 Database schema (core tables)

```sql
-- Users (managed by Supabase Auth, extended here)
user_profiles (
  id uuid primary key references auth.users,
  display_name text,
  role text check (role in ('admin', 'management', 'staff')),
  created_at timestamptz default now()
)

-- Saved search criteria for the scraper
search_profiles (
  id uuid primary key,
  owner_id uuid references user_profiles,
  name text,
  states text[],          -- ['QLD', 'NSW']
  asset_classes text[],   -- ['office', 'retail', 'industrial']
  price_min int,
  price_max int,
  yield_floor numeric,
  active boolean default true,
  created_at timestamptz default now()
)

-- Raw listings scraped from sources
incoming_listings (
  id uuid primary key,
  source text,                    -- 'realcommercial' | 'commercialrealestate'
  source_url text unique,
  source_ref text,                -- agent reference code
  address text,
  suburb text,
  state text,
  postcode text,
  title text,
  description text,
  price int,                      -- nullable for POA
  is_poa boolean,
  stated_yield numeric,
  asset_class text,
  asset_subtypes text[],
  nla numeric,
  land_area numeric,
  photos jsonb,                   -- array of {url, storage_path}
  im_url text,
  agent_name text,
  agent_email text,
  agent_phone text,
  date_listed date,
  scraped_at timestamptz,
  status text default 'pending',  -- 'pending' | 'approved' | 'rejected'
  ai_score numeric,
  ai_verdict text,
  ai_reasoning text,
  ai_scored_at timestamptz,
  raw_payload jsonb               -- full scrape payload for forensics
)

-- Decisions made by users
decisions (
  id uuid primary key,
  listing_id uuid references incoming_listings,
  user_id uuid references user_profiles,
  decision text check (decision in ('approved', 'rejected')),
  reason text not null,
  decided_at timestamptz default now()
)

-- Properties (approved listings, the VIP pool)
properties (
  id uuid primary key,
  listing_id uuid references incoming_listings,
  internal_code text unique,      -- e.g. A3109
  -- copies of key fields for stability if listing is removed
  address text, suburb text, state text,
  price int, yield numeric, income numeric, nla numeric,
  asset_class text,
  -- AI rating
  ai_score numeric,
  ai_factors jsonb,               -- {yield, tenant, location, lease, risk}
  ai_strengths text[],
  ai_risks text[],
  ai_negotiation text,
  ai_questions text[],
  -- Management confirmation
  confirmed boolean default false,
  confirmed_by uuid references user_profiles,
  confirmed_at timestamptz,
  -- Distribution
  in_vip_list boolean default true,
  vip_list_month text,            -- '2026-04'
  created_at timestamptz default now()
)

-- Financial analysis inputs (per property, editable)
financial_inputs (
  id uuid primary key,
  property_id uuid references properties unique,
  purchase_price int,
  lvr numeric default 0.65,
  interest_rate numeric default 0.06,
  management_fee numeric default 0.05,
  gross_income numeric,
  outgoings numeric,
  updated_at timestamptz
)

-- Uploaded documents
documents (
  id uuid primary key,
  property_id uuid references properties,
  type text,                      -- 'lease', 'contract', 'inspection'
  filename text,
  storage_path text,
  uploaded_by uuid references user_profiles,
  uploaded_at timestamptz,
  -- Extracted structured data (varies by type)
  extracted_data jsonb,
  extraction_status text,         -- 'pending' | 'complete' | 'failed'
  extracted_at timestamptz
)

-- Area news (cached per suburb)
area_news (
  id uuid primary key,
  suburb text,
  state text,
  title text,
  source text,
  url text,
  published_date date,
  relevance_score numeric,
  fetched_at timestamptz,
  unique (suburb, state, url)
)

-- The learned preference profile
preference_profile (
  id uuid primary key,
  version int,
  approve_signals text[],
  reject_signals text[],
  total_decisions int,
  ai_confidence numeric,
  generated_at timestamptz default now()
)

-- AI confidence tracking
scoring_outcomes (
  id uuid primary key,
  listing_id uuid references incoming_listings,
  ai_verdict text,                -- the AI's prediction
  actual_decision text,           -- 'approved' | 'rejected' from user
  agreed boolean,                 -- ai_verdict matched actual_decision
  scored_at timestamptz,
  decided_at timestamptz
)
```

All tables under RLS. Default policy: users with role `admin` or `management` see everything; `staff` see read-only on properties.

### 5.4 Trigger.dev jobs

- **`scrape_daily`** — runs at 03:00 AEST. Hits each source's search URL with the configured criteria, parses results, writes new listings. Deduplicates against existing `source_url`.

- **`score_new_listings`** — triggered by `scrape_daily` completion or new row insertion in `incoming_listings`. For each `ai_score IS NULL` listing, fetches recent decisions, builds the scoring prompt, calls Claude, stores the result.

- **`extract_preferences`** — runs at 04:00 AEST daily. Reads all decisions, asks Claude to produce a fresh `preference_profile`. New row inserted, old preserved for history.

- **`enrich_news`** — runs weekly per active suburb (suburbs with at least one property in the VIP pool). Calls Tavily or Anthropic web search, caches top 5 results per suburb.

- **`extract_lease_data`** — triggered by document upload. Calls Claude with the PDF, parses structured lease fields, updates the `documents.extracted_data`.

---

## 6. Key workflows

### 6.1 Daily scrape and score flow

1. 03:00 AEST: `scrape_daily` fires
2. Scraper visits each source's listings, filtered by saved criteria
3. New listings (not matching existing `source_url`) written to `incoming_listings` with status `pending`
4. Job completion fires `score_new_listings`
5. Each new listing scored by Claude, score saved
6. Mish opens the app in the morning, sees pending count badge on Approve Listings tab
7. She reviews each, provides reasoning, approves or rejects
8. Approved listings spawn a `properties` row, become visible in VIP Picks
9. Rejected listings stay in `incoming_listings` with reason attached
10. Both feed back into future scoring via the decisions table

### 6.2 Learning loop

1. Every decision Mish makes is stored with her reasoning
2. Daily preference extraction reads all decisions and produces an updated profile
3. Each new listing scored uses the latest profile plus the most recent 30 to 50 decisions as in-context examples
4. After Mish decides on a scored listing, agreement is logged in `scoring_outcomes`
5. Rolling agreement rate over the last 50 decisions becomes the AI confidence percentage
6. When confidence climbs above 85% in a category, Mish can opt in to auto-filing obvious rejections in that category

---

## 7. Suggested build phases

Each phase ships an internally usable improvement. Do not skip phases.

**Phase 1 — Foundation (week 1)**
Supabase schema, auth, basic Next.js shell with the two main views (Picks and Approve Listings) rendering hardcoded sample data ported from the prototype. Vercel deployed. Mish can log in but can't do anything yet.

**Phase 2 — Approve Listings (week 2)**
Implement the approval queue UI fully, hooked to the database. Decisions are saved. No scraping yet, seed `incoming_listings` manually with three or four real ones for Mish to test the flow.

**Phase 3 — Scraping (week 3)**
Build the scrapers for both sources. Get one daily scrape running end-to-end on Trigger.dev. Mish wakes up to a real queue.

**Phase 4 — AI scoring (week 4)**
Implement the scoring pipeline with preference extraction. Listings now show meaningful AI scores. The "What the AI has learned" panel becomes real.

**Phase 5 — VIP Picks and property detail (week 5)**
Implement the full property detail view: financial calculator, paydown table, admin confirm. Document upload UI (analysis pipeline can be a follow-up).

**Phase 6 — Document extraction and area news (week 6)**
Wire up Claude lease analysis on upload. Add area news enrichment. Polish.

After phase 6 the platform is fully usable internally. Client distribution, paid checkout, and the public list are subsequent phases.

---

## 8. Non-functional requirements

- **Auth:** Supabase Auth, magic link plus password. Three roles: admin, management, staff. RLS enforces all access.
- **Audit:** every state transition on a listing or property records who and when.
- **Backup:** Supabase point-in-time recovery enabled, daily snapshots retained 30 days.
- **Performance:** approval queue must paginate at 50 listings per page. Property detail view loads in under 1 second.
- **Cost ceiling:** budget under $200 per month combined infra and LLM costs at current scale (one user, ~30 scrapes per day, ~5 decisions per day). Use Haiku for any task where Sonnet is overkill.
- **Logging:** Trigger.dev jobs log to Trigger's dashboard. Application errors to Vercel logs plus a Slack webhook into Jan's channel.
- **Mobile:** the Approve Listings view should work on iPhone since Mish often reviews on mobile. The financial calculator and VIP Picks are desktop-priority but should not break on mobile.

---

## 9. Open questions for confirmation

These should be resolved with Jan and Mish before phase 3 begins:

1. **Scraping legality.** Confirm whether RealCommercial and CommercialRealEstate's terms of service permit scraping for internal use. If not, options are: contacting them for API access, using a third-party listings aggregator API, or limiting to manual import. Flag any risk early.

2. **NSW stamp duty.** The prototype implements QLD only. Confirm Mish wants NSW added in this phase or in a later phase.

3. **Mish's exact yield floor and price band defaults.** The prototype uses 6% and $1M to $20M. Confirm these are the actual operating parameters or if they need tuning.

4. **Staff users.** Will Mish's staff (the offshore accountant, others) have logins, or only Mish? If staff have access, what can they see and edit?

5. **Photos storage.** Are we OK storing all scraped photos in Supabase Storage (could become large), or just storing URLs and lazy-loading from source?

6. **Email distribution of VIP Picks.** Out of scope this phase, but confirm the intended delivery channel for the next phase: Mailchimp, Resend, ConvertKit, or in-app only.

---

## 10. Deliverables

- A production Next.js application deployed to Vercel on a subdomain Mish controls (suggested `app.revolvecommercial.com.au`)
- All source code in a private GitHub repo, with the Mish-Daniel and Kvell GitHub accounts as collaborators
- A README and an OPS.md covering: how to run locally, how to deploy, how to update search criteria, how to add a new user, how to inspect Trigger.dev jobs, how to roll back a bad deploy
- Trigger.dev project set up under Kvell's organisation
- Supabase project with backups enabled
- Vercel project under Kvell's organisation
- A one-pager handover document for Mish explaining what each view does

---

## 11. A note on scraping risk

RealCommercial and CommercialRealEstate are commercial properties of REA Group and Domain respectively. Both have terms of service that prohibit automated scraping. The realistic options:

1. **Confirm tolerated use.** Personal use scraping at low volume (a few hundred page loads per day) is often tolerated in practice, though it is not formally permitted. Some operators take the calculated risk.

2. **Use an aggregator API.** PropTrack, CoreLogic, or SQM Research aggregate commercial listings and offer paid API access. Costs are higher but the legal position is clean.

3. **Manual import.** Build the platform without scraping. Mish or staff continue to find listings manually and paste URLs into the system, which then ingests metadata via Open Graph or page parsing of the single URL she provided. Lower volume but zero legal risk.

This decision is commercial, not technical. Raise it with Jan early. The build can proceed up to phase 2 without resolving it, but phase 3 needs an answer.

---

## 12. Working with Jan

Jan prefers short, direct communication and is reachable on Slack and email. He works in tight iterative sessions, often on mobile, and will give fast yes-or-no answers to clearly scoped questions. Do not send open-ended "what do you think" updates; send "here is what I built, here is what I tested, here is what is still open, this is what I'll do unless you say otherwise."

Phase reviews happen at the end of each phase, not midway. Use Claude Code's CLAUDE.md to capture the architectural decisions and any deviations from this brief so context survives between sessions. Daily progress updates can be brief — bullet points are fine — but each phase merge should include a smoke test summary.

---

https://www.realcommercial.com.au/
https://www.commercialrealestate.com.au
These two above must be searched for this new function i added - to find the properties client needs to approve to be added to the VIP listings

_End of brief._
