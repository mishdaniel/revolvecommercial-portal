-- ============================================================================
-- Revolve Commercial — seed data for a fresh Supabase database.
-- Mirrors the bundled demo seed (src/lib/data/seed.ts), which is the source of
-- truth. Run AFTER 0001_init.sql. Safe to run once on a new project.
--   psql "$DATABASE_URL" -f supabase/migrations/0001_init.sql
--   psql "$DATABASE_URL" -f supabase/seed.sql
-- ============================================================================

-- Default search profile (QLD/NSW investment grade) ------------------------
insert into search_profiles (name, states, asset_classes, price_min, price_max, yield_floor, active)
values ('Default — QLD/NSW investment grade',
        '{QLD,NSW}',
        '{office,retail,industrial,mixed-use,medical}',
        1000000, 20000000, 0.055, true);

-- Learned preference profile v1 --------------------------------------------
insert into preference_profile (version, approve_signals, reject_signals, total_decisions, ai_confidence)
values (1,
  array[
    'Net yield above 6.0% (matched 18 of 21 approvals)',
    'Industrial assets in SEQ growth corridors and M1 spine',
    'National brand anchors or ASX-listed covenants',
    '5+5 lease structure with fixed annual escalation (3.0%+)',
    'Onsite parking with ratio above 1 per 50sqm NLA'
  ],
  array[
    'Sub-5.5% yield with single-tenant exposure',
    'Strata title in CBD office without onsite parking',
    'Independent hospitality with sub-3-year WALE',
    'Service stations without environmental site assessment',
    'Properties requiring substantial capex within first 5 years'
  ],
  47, 0.73);

-- Approved properties (April 2026 VIP list) --------------------------------
insert into properties
  (internal_code, address, suburb, state, price, yield, income, nla, asset_class, summary, im_url,
   ai_score, ai_verdict, ai_factors, ai_strengths, ai_risks, ai_negotiation, ai_questions,
   confirmed, in_vip_list, vip_list_month)
values
  ('A3109', 'Lot 3, 1650 Anzac Avenue, North Lakes QLD 4509', 'North Lakes', 'QLD', 1545517, 0.06, 92731, 286,
   'Shops & Retail', 'Fully leased North Lakes investment anchored by national brands with high Anzac Avenue exposure.',
   'https://www.realcommercial.com.au/for-sale/property-lot-3-1650-anzac-avenue-north-lakes-qld-4509-504990656',
   4.2, 'Strong Buy', '{"yield":4.0,"tenant":4.5,"location":4.5,"lease":4.0,"risk":4.0}',
   array['National brand anchor tenants reduce vacancy risk','Anzac Avenue exposure c.30,000+ vehicles/day','Sub-$2M entry point','North Lakes growth corridor'],
   array['6.0% yield at market not above','WALE not stated — verify','Strata costs to confirm'],
   'Anchor on the NO IM disclosure and request full lease schedule. Likely 3-5% room if WALE under 5 years.',
   array['What is the WALE across all tenancies?','Net or gross leases?','Historical vacancy over 5 years?','Sinking fund balance?'],
   true, true, '2026-04'),
  ('A3115', '800 Zillmere Road, Aspley QLD 4034', 'Aspley', 'QLD', 3500000, 0.0551, 192820, 814,
   'Offices • Showrooms • Land', 'Prime Aspley asset, 814sqm on 1,866sqm land, dual-road frontage, development upside.',
   'https://www.realcommercial.com.au/for-sale/property-800-zillmere-road-aspley-qld-4034-505049020',
   4.5, 'Strong Buy', '{"yield":3.5,"tenant":4.0,"location":5.0,"lease":4.0,"risk":4.5}',
   array['Dual-road frontage with development upside','35 onsite car parks','Aspley tightly held','Solar in place'],
   array['5.51% below 6% benchmark','Upside requires DA verification','Single-tenant concentration risk'],
   'Negotiate on yield. Push for vendor rebate or price cut toward 6%. Land value provides downside protection.',
   array['Town planner feasibility on upside?','Current zoning and amendments?','Lease structure and options?','Outstanding infrastructure charges?'],
   false, true, '2026-04'),
  ('A3108', 'Lot 5, 5 Gardner Close, Milton QLD 4064', 'Milton', 'QLD', 4179933, 0.06, 250796, 575,
   'Offices • Medical & Consulting', 'Secure office leased to MEGT Australia Ltd, 3.5% annual increases, tenure to 2029.',
   'https://www.realcommercial.com.au/for-sale/property-lot-5-5-gardner-close-milton-qld-4064-505079604',
   4.6, 'Strong Buy', '{"yield":4.0,"tenant":5.0,"location":4.5,"lease":5.0,"risk":4.5}',
   array['MEGT national tenant — strong covenant','3.5% fixed annual increases','Lease secure to 2029','Milton fringe-CBD demand'],
   array['Single tenant exposure','Medical fitout limits re-letting','Office sector headwinds'],
   'Limited price room given covenant. Focus on settlement terms and warranties. Confirm post-2029 options at market.',
   array['Option periods at market or fixed?','Make-good clause?','Bank guarantee in place?','Outgoings recovery rate?'],
   true, true, '2026-04'),
  ('A3110', 'Starbucks, 187 Toombul Road, Northgate QLD 4013', 'Northgate', 'QLD', 5946617, 0.0512, 304873, 412,
   'Shops & Retail', 'Rare inner-city fast food investment 9km from CBD, new 2023 construction, net lease.',
   'https://www.realcommercial.com.au/for-sale/property-starbucks-187-toombul-road-northgate-qld-4013-505106400',
   3.6, 'Conditional', '{"yield":2.5,"tenant":5.0,"location":4.5,"lease":4.0,"risk":3.0}',
   array['Globally recognised brand covenant','New 2023 construction — minimal capex','Net lease','9km to CBD arterial exposure'],
   array['5.12% well below 6% benchmark','Fast food discretionary cycle exposure','Single-purpose fitout','Brand premium paid'],
   'Ask vendor to justify sub-6% yield. If WALE under 8 years, push hard on price. Otherwise a diversifier.',
   array['WALE and options?','Original development cost and margin?','Corporate guarantee?','Comparable fast food sales?'],
   false, true, '2026-04'),
  ('A3100', '8/57 Heinemann Road, Wellcamp QLD 4350', 'Wellcamp', 'QLD', 8505000, 0.0708, 602375, 2840,
   'Industrial • Land', 'Premium industrial in a growing logistics hub, national tenant, substantial landholding.',
   'https://www.realcommercial.com.au/for-sale/property-8-57-heinemann-road-wellcamp-qld-4350-505094088',
   4.7, 'Top Pick', '{"yield":5.0,"tenant":4.5,"location":4.5,"lease":4.5,"risk":5.0}',
   array['7.08% well above benchmark — exceptional cash flow','Wellcamp logistics hub for inland freight','Substantial landholding optionality','Heavy-duty infrastructure barrier to supply'],
   array['Toowoomba industrial shallower — exit liquidity','Single tenant concentration','Distance from population centres'],
   'At 7%+ this is priced to sell. Move quickly with conditional offer. Vendor likely within 2-3% of asking.',
   array['Tenant covenant and parent guarantee?','WALE and option structure?','Environmental issues from prior use?','Heavy vehicle access agreement?'],
   true, true, '2026-04'),
  ('A3107', 'Caltex, 164 Bennetts Road, Norman Park QLD 4170', 'Norman Park', 'QLD', 9268817, 0.06, 556129, 1240,
   'Shops & Retail • Industrial', 'Inner-east convenience retail on 2,023sqm, Chevron net lease securing 73% income.',
   'https://www.realcommercial.com.au/for-sale/property-caltex-164-bennetts-road-norman-park-qld-4170-505073512',
   4.4, 'Strong Buy', '{"yield":4.0,"tenant":5.0,"location":5.0,"lease":4.5,"risk":4.0}',
   array['Chevron investment-grade tenant — 73% of income','3.5km from CBD — land value floor','Net lease, full outgoings recovery','2,023sqm redevelopment optionality'],
   array['Service station environmentally sensitive','EV transition 10-15yr structural risk','27% income from secondary tenants'],
   'Strong asset but ESG/structural risks warrant a yield premium. Push for 6.25-6.5%. Require ESA as a condition.',
   array['ESA completed?','Chevron term and market reviews?','Secondary tenant rental structure?','Redevelopment potential under zoning?'],
   false, true, '2026-04');

-- Editable financial inputs for each property (defaults: 65% LVR, 6%, 5% mgmt, 18% outgoings)
insert into financial_inputs (property_id, purchase_price, lvr, interest_rate, management_fee, gross_income, outgoings)
select id, price, 0.65, 0.06, 0.05, income, round(income * 0.18)
from properties;

-- Incoming listings awaiting review (pre-scored) ----------------------------
insert into incoming_listings
  (source, source_url, source_ref, address, suburb, state, postcode, title, description, price, is_poa,
   stated_yield, asset_class, nla, status, ai_score, ai_verdict, ai_reasoning, ai_scored_at)
values
  ('RealCommercial', 'https://example.com/listing/L2401', 'L2401', '21 Sherwood Road, Toowong QLD 4066', 'Toowong', 'QLD', '4066',
   'Toowong, QLD · Offices • Medical', 'Fringe-CBD medical consulting office on 5+5 with 3.5% increases, 14 car parks, net lease.',
   2850000, false, 0.0623, 'Offices • Medical', 540, 'pending', 4.3, 'Likely fit',
   'Yield 6.23% above your 6.0% threshold. Medical 5+5 with fixed escalation matches recent approvals. Fringe-CBD QLD with parking — consistent with Aspley and Milton.', now()),
  ('CommercialRealEstate', 'https://example.com/listing/L2402', 'L2402', 'Unit 4, 88 Brisbane Road, Yatala QLD 4207', 'Yatala', 'QLD', '4207',
   'Yatala, QLD · Industrial • Logistics', 'Modern M1-corridor logistics warehouse, 7-year net lease to national 3PL, 4% increases, built 2022.',
   4250000, false, 0.0688, 'Industrial • Logistics', 1840, 'pending', 4.6, 'Likely fit',
   'Yield 6.88% well above threshold. Industrial M1 corridor matches Wellcamp. National 3PL covenant, modern build, 7-year WALE all align.', now()),
  ('RealCommercial', 'https://example.com/listing/L2403', 'L2403', 'Suite 12, 380 Queen Street, Brisbane QLD 4000', 'Brisbane CBD', 'QLD', '4000',
   'Brisbane CBD, QLD · Offices • Strata', 'Strata office level 12, small accounting tenant on 2-year lease to March 2027, no parking, high body corp.',
   1180000, false, 0.0486, 'Offices • Strata', 168, 'pending', 1.8, 'Likely reject',
   'Yield 4.86% below threshold. Sub-3-year WALE, strata without parking matches Spring Hill and Bowen Hills rejections. High body corp drag.', now()),
  ('CommercialRealEstate', 'https://example.com/listing/L2404', 'L2404', '1102 Logan Road, Holland Park West QLD 4121', 'Holland Park West', 'QLD', '4121',
   'Holland Park West, QLD · Shops & Retail', 'Multi-tenant Logan Road strip, national pharmacy anchor 5-year, combined WALE 3.8 years, 18 car parks.',
   3680000, false, 0.0612, 'Shops & Retail', 620, 'pending', 3.9, 'Borderline',
   'Yield 6.12% just above threshold. Pharmacy anchor positive but secondary tenants drag WALE. Strong exposure; mixed against preference for cleaner covenants.', now()),
  ('RealCommercial', 'https://example.com/listing/L2405', 'L2405', '55 Eastern Service Road, Stapylton QLD 4207', 'Stapylton', 'QLD', '4207',
   'Stapylton, QLD · Industrial • Manufacturing', 'Manufacturing facility on 8,400sqm, ASX-listed tenant, 10-year net lease CPI+1%, crane infrastructure.',
   6920000, false, 0.0705, 'Industrial • Manufacturing', 3200, 'pending', 4.7, 'Likely fit',
   'Yield 7.05% well above threshold. ASX-listed covenant, 10-year WALE with CPI+1% — strongest this week. Land substantial. Matches every approved criterion.', now()),
  ('CommercialRealEstate', 'https://example.com/listing/L2406', 'L2406', 'Tenancy 2, 145 Coomera Town Centre Drive, Coomera QLD 4209', 'Coomera', 'QLD', '4209',
   'Coomera, QLD · Shops & Retail • Food', 'Fast casual food tenancy in town centre, 8-year lease, parent guarantee, 5% fixed increases.',
   2240000, false, 0.0578, 'Shops & Retail • Food', 220, 'pending', 3.2, 'Borderline',
   'Yield 5.78% below threshold by 22bps. But franchise food with parent guarantee and 8-year WALE is stronger than the Starbucks Northgate you approved at 5.12%. Your call.', now()),
  ('RealCommercial', 'https://example.com/listing/L2407', 'L2407', 'Lot 8, Industrial Avenue, Beenleigh QLD 4207', 'Beenleigh', 'QLD', '4207',
   'Beenleigh, QLD · Industrial • Trade', 'Trade industrial unit, plumbing wholesaler on 5+5, 720sqm warehouse plus showroom, secure compound.',
   1820000, false, 0.0664, 'Industrial • Trade', 720, 'pending', 4.0, 'Likely fit',
   'Yield 6.64% above threshold. Trade tenant in trade-zoned area is sticky. 5+5 matches preference. Sub-$2M consistent with North Lakes approval.', now()),
  ('RealCommercial', 'https://example.com/listing/L2408', 'L2408', 'Shop 3, 88 James Street, New Farm QLD 4005', 'New Farm', 'QLD', '4005',
   'New Farm, QLD · Shops & Retail • Hospitality', 'Boutique hospitality tenancy in James Street precinct, independent operator, 3-year lease, no parking.',
   1450000, false, 0.0451, 'Shops & Retail • Hospitality', 145, 'pending', 1.6, 'Likely reject',
   'Yield 4.51% well below threshold. Independent without guarantee, short WALE, no parking — three flags from your Fortitude Valley rejection. Premium street the only positive.', now());

-- Past decisions (the learning signal). listing_id left null — these predate scraping.
insert into decisions (listing_id, decision, reason, decided_at) values
  (null, 'approved', 'Above 7% yield, ASX-listed tenant, strong logistics fundamentals on Inland Rail corridor. Exactly the profile I want more of.', now() - interval '4 days'),
  (null, 'rejected', 'Strata title with no onsite parking and CBD office faces structural headwinds. Below my yield floor too. Pass.', now() - interval '5 days'),
  (null, 'approved', 'MEGT is a quality national tenant on a long lease. 3.5% fixed reviews above CPI is gold. Medical fitout less of a concern given covenant.', now() - interval '7 days'),
  (null, 'rejected', 'Independent hospitality, short lease, no parking. Yield doesn''t compensate for covenant risk and exit liquidity is shallow.', now() - interval '7 days');
