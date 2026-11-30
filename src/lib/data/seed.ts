// ============================================================================
// Seed data — ported from the prototype's PROPERTIES, INCOMING_LISTINGS,
// PAST_DECISIONS and LEARNED_PATTERNS (app/page.jsx). Used in two places:
//   1. Demo mode (no Supabase configured) — the data layer serves these directly.
//   2. supabase/seed.sql is generated from the same source for the real DB.
// The six properties are from Mish's actual April 2026 VIP list.
// ============================================================================

import type {
  Property,
  IncomingListing,
  DecisionRecord,
  PreferenceProfile,
} from "@/lib/types";

export const SEED_PROPERTIES: Property[] = [
  {
    id: "prop-a3109",
    listing_id: null,
    internal_code: "A3109",
    address: "Lot 3, 1650 Anzac Avenue, North Lakes QLD 4509",
    suburb: "North Lakes",
    state: "QLD",
    price: 1545517,
    yield: 0.06,
    income: 92731,
    nla: 286,
    asset_class: "Shops & Retail",
    summary:
      "Fully leased North Lakes investment anchored by national brands, featuring high exposure to Anzac Avenue, strong tenant covenants, long leases, ample parking, and prime positioning near major retail and growth infrastructure.",
    im_url:
      "https://www.realcommercial.com.au/for-sale/property-lot-3-1650-anzac-avenue-north-lakes-qld-4509-504990656",
    confirmed: true,
    in_vip_list: true,
    vip_list_month: "2026-04",
    created_at: "2026-04-01T00:00:00Z",
  },
  {
    id: "prop-a3115",
    listing_id: null,
    internal_code: "A3115",
    address: "800 Zillmere Road, Aspley QLD 4034",
    suburb: "Aspley",
    state: "QLD",
    price: 3500000,
    yield: 0.0551,
    income: 192820,
    nla: 814,
    asset_class: "Offices • Showrooms • Land",
    summary:
      "Prime Aspley asset with 814 sqm building on 1,866 sqm land, dual-road frontage, 35 car parks, strong exposure, solar infrastructure, and significant development upside in a tightly held growth corridor.",
    im_url:
      "https://www.realcommercial.com.au/for-sale/property-800-zillmere-road-aspley-qld-4034-505049020",
    confirmed: false,
    in_vip_list: true,
    vip_list_month: "2026-04",
    created_at: "2026-04-01T00:00:00Z",
  },
  {
    id: "prop-a3108",
    listing_id: null,
    internal_code: "A3108",
    address: "Lot 5, 5 Gardner Close, Milton QLD 4064",
    suburb: "Milton",
    state: "QLD",
    price: 4179933,
    yield: 0.06,
    income: 250796,
    nla: 575,
    asset_class: "Offices • Medical & Consulting",
    summary:
      "Secure office investment leased to MEGT Australia Ltd, featuring 575sqm NLA plus large balcony, strong 3.5% annual increases, long-term tenure to 2029, excellent parking, and reliable income with strong covenant.",
    im_url:
      "https://www.realcommercial.com.au/for-sale/property-lot-5-5-gardner-close-milton-qld-4064-505079604",
    confirmed: true,
    in_vip_list: true,
    vip_list_month: "2026-04",
    created_at: "2026-04-01T00:00:00Z",
  },
  {
    id: "prop-a3110",
    listing_id: null,
    internal_code: "A3110",
    address: "Starbucks, 187 Toombul Road, Northgate QLD 4013",
    suburb: "Northgate",
    state: "QLD",
    price: 5946617,
    yield: 0.0512,
    income: 304873,
    nla: 412,
    asset_class: "Shops & Retail",
    summary:
      "Rare inner-city fast food investment 9km from Brisbane CBD, featuring high-exposure arterial location, new 2023 construction, net lease, strong national tenant mix, and strategic positioning within a high-traffic industrial corridor.",
    im_url:
      "https://www.realcommercial.com.au/for-sale/property-starbucks-187-toombul-road-northgate-qld-4013-505106400",
    confirmed: false,
    in_vip_list: true,
    vip_list_month: "2026-04",
    created_at: "2026-04-01T00:00:00Z",
  },
  {
    id: "prop-a3100",
    listing_id: null,
    internal_code: "A3100",
    address: "8/57 Heinemann Road, Wellcamp QLD 4350",
    suburb: "Wellcamp",
    state: "QLD",
    price: 8505000,
    yield: 0.0708,
    income: 602375,
    nla: 2840,
    asset_class: "Industrial • Land",
    summary:
      "Premium industrial investment within a growing logistics hub, featuring national tenant, strong income, heavy-duty infrastructure, major transport access, substantial landholding, and long-term growth and development upside potential.",
    im_url:
      "https://www.realcommercial.com.au/for-sale/property-8-57-heinemann-road-wellcamp-qld-4350-505094088",
    confirmed: true,
    in_vip_list: true,
    vip_list_month: "2026-04",
    created_at: "2026-04-01T00:00:00Z",
  },
  {
    id: "prop-a3107",
    listing_id: null,
    internal_code: "A3107",
    address: "Caltex, 164 Bennetts Road, Norman Park QLD 4170",
    suburb: "Norman Park",
    state: "QLD",
    price: 9268817,
    yield: 0.06,
    income: 556129,
    nla: 1240,
    asset_class: "Shops & Retail • Industrial",
    summary:
      "Prime inner-east Brisbane convenience retail asset on 2,023sqm land, anchored by Chevron net lease securing 73% income, offering strong exposure, full outgoings recovery, and proximity just 3.5km from the CBD.",
    im_url:
      "https://www.realcommercial.com.au/for-sale/property-caltex-164-bennetts-road-norman-park-qld-4170-505073512",
    confirmed: false,
    in_vip_list: true,
    vip_list_month: "2026-04",
    created_at: "2026-04-01T00:00:00Z",
  },
];

export const SEED_INCOMING: IncomingListing[] = [
  mkIncoming({
    id: "L2401",
    foundAt: "3 hours ago",
    source: "RealCommercial",
    address: "21 Sherwood Road, Toowong QLD 4066",
    suburb: "Toowong",
    state: "QLD",
    price: 2850000,
    stated_yield: 0.0623,
    asset_class: "Offices • Medical",
    nla: 540,
    description:
      "Fringe-CBD medical consulting office let to a long-standing specialist practice on a 5+5 year lease with annual 3.5% increases. 540sqm over two levels with 14 onsite car parks and direct Sherwood Road frontage. Net lease with full outgoings recovery.",
    ai_score: 4.3,
    ai_verdict: "Likely fit",
    ai_reasoning:
      "Yield 6.23% sits above your 6.0% threshold. Medical tenant on 5+5 with fixed escalation matches 4 of your last 5 approvals. Fringe-CBD QLD office with onsite parking — consistent with the Aspley and Milton approvals.",
  }),
  mkIncoming({
    id: "L2402",
    foundAt: "5 hours ago",
    source: "CommercialRealEstate",
    address: "Unit 4, 88 Brisbane Road, Yatala QLD 4207",
    suburb: "Yatala",
    state: "QLD",
    price: 4250000,
    stated_yield: 0.0688,
    asset_class: "Industrial • Logistics",
    nla: 1840,
    description:
      "Modern logistics warehouse on the M1 corridor, leased to national 3PL operator on a 7-year net lease with 4% fixed annual increases. 1,840sqm with 8.5m clearance, two on-grade roller doors, dedicated B-double access. Built 2022.",
    ai_score: 4.6,
    ai_verdict: "Likely fit",
    ai_reasoning:
      "Yield 6.88% well above threshold. Industrial M1 corridor — matches the Wellcamp approval pattern. National 3PL covenant, modern build, 7-year WALE all align with your preferences.",
  }),
  mkIncoming({
    id: "L2403",
    foundAt: "Yesterday",
    source: "RealCommercial",
    address: "Suite 12, 380 Queen Street, Brisbane QLD 4000",
    suburb: "Brisbane CBD",
    state: "QLD",
    price: 1180000,
    stated_yield: 0.0486,
    asset_class: "Offices • Strata",
    nla: 168,
    description:
      "Strata office suite on level 12 of Queen Street tower, leased to a small accounting practice on a 2-year lease expiring March 2027. No onsite parking. Body corporate fees $14,800 per annum.",
    ai_score: 1.8,
    ai_verdict: "Likely reject",
    ai_reasoning:
      "Yield 4.86% sits below threshold. Sub-3-year WALE on a small tenant, strata title without onsite parking matches two recent rejections (Spring Hill, Bowen Hills). High body corp drag on the net.",
  }),
  mkIncoming({
    id: "L2404",
    foundAt: "Yesterday",
    source: "CommercialRealEstate",
    address: "1102 Logan Road, Holland Park West QLD 4121",
    suburb: "Holland Park West",
    state: "QLD",
    price: 3680000,
    stated_yield: 0.0612,
    asset_class: "Shops & Retail",
    nla: 620,
    description:
      "Multi-tenant retail strip on Logan Road with four tenancies including a national pharmacy chain (anchor, 5-year lease) and three local service tenancies. Combined WALE 3.8 years. 18 onsite car parks.",
    ai_score: 3.9,
    ai_verdict: "Borderline",
    ai_reasoning:
      "Yield 6.12% just above threshold. National pharmacy anchor positive, but secondary tenants on shorter leases drag WALE. Logan Road exposure strong. Mixed signal against your preference for cleaner covenant structures.",
  }),
  mkIncoming({
    id: "L2405",
    foundAt: "Yesterday",
    source: "RealCommercial",
    address: "55 Eastern Service Road, Stapylton QLD 4207",
    suburb: "Stapylton",
    state: "QLD",
    price: 6920000,
    stated_yield: 0.0705,
    asset_class: "Industrial • Manufacturing",
    nla: 3200,
    description:
      "Industrial manufacturing facility on 8,400sqm of land, leased to ASX-listed manufacturer on a 10-year net lease with CPI+1% annual reviews. Includes office component, secure yard, three-phase power, crane infrastructure.",
    ai_score: 4.7,
    ai_verdict: "Likely fit",
    ai_reasoning:
      "Yield 7.05% well above threshold. ASX-listed covenant, 10-year WALE with CPI+1% — strongest combination this week. Land component substantial. Matches every criterion in your approved set.",
  }),
  mkIncoming({
    id: "L2406",
    foundAt: "2 days ago",
    source: "CommercialRealEstate",
    address: "Tenancy 2, 145 Coomera Town Centre Drive, Coomera QLD 4209",
    suburb: "Coomera",
    state: "QLD",
    price: 2240000,
    stated_yield: 0.0578,
    asset_class: "Shops & Retail • Food",
    nla: 220,
    description:
      "Fast casual food tenancy within established town centre, 8-year lease to franchise operator with parent guarantee. Strong vehicle and pedestrian counts. 5% fixed annual increases.",
    ai_score: 3.2,
    ai_verdict: "Borderline",
    ai_reasoning:
      "Yield 5.78% sits below threshold by 22 basis points. However franchise food with parent guarantee and 8-year WALE is a stronger covenant than the Starbucks Northgate you approved at 5.12%. Worth your call.",
  }),
  mkIncoming({
    id: "L2407",
    foundAt: "2 days ago",
    source: "RealCommercial",
    address: "Lot 8, Industrial Avenue, Beenleigh QLD 4207",
    suburb: "Beenleigh",
    state: "QLD",
    price: 1820000,
    stated_yield: 0.0664,
    asset_class: "Industrial • Trade",
    nla: 720,
    description:
      "Trade-based industrial unit leased to plumbing supplies wholesaler on 5+5 lease. 720sqm warehouse plus 120sqm showroom and offices. Roller door access, secure compound.",
    ai_score: 4.0,
    ai_verdict: "Likely fit",
    ai_reasoning:
      "Yield 6.64% above threshold. Trade tenant in trade-zoned area is a sticky use. 5+5 structure matches your preference. Sub-$2M entry consistent with your North Lakes approval.",
  }),
  mkIncoming({
    id: "L2408",
    foundAt: "3 days ago",
    source: "RealCommercial",
    address: "Shop 3, 88 James Street, New Farm QLD 4005",
    suburb: "New Farm",
    state: "QLD",
    price: 1450000,
    stated_yield: 0.0451,
    asset_class: "Shops & Retail • Hospitality",
    nla: 145,
    description:
      "Boutique hospitality tenancy in James Street precinct, leased to independent operator on 3-year lease with one option. No onsite parking.",
    ai_score: 1.6,
    ai_verdict: "Likely reject",
    ai_reasoning:
      "Yield 4.51% well below threshold. Independent operator without parent guarantee, short WALE, no parking — three of the four flags from your recent Fortitude Valley rejection. Premium street is the only positive signal.",
  }),
];

export const SEED_PAST_DECISIONS: DecisionRecord[] = [
  {
    id: "L2398",
    listing_id: "L2398",
    suburb: "Wellcamp",
    asset_class: "Industrial",
    type: "Industrial",
    price: 8505000,
    yield: 0.0708,
    decision: "approved",
    decided_at: "4 days ago",
    reason:
      "Above 7% yield, ASX-listed tenant, strong logistics fundamentals on Inland Rail corridor. This is exactly the profile I want more of.",
  },
  {
    id: "L2395",
    listing_id: "L2395",
    suburb: "Spring Hill",
    asset_class: "Offices",
    type: "Offices",
    price: 2100000,
    yield: 0.052,
    decision: "rejected",
    decided_at: "5 days ago",
    reason:
      "Strata title with no onsite parking and CBD office faces structural headwinds. Below my yield floor too. Pass.",
  },
  {
    id: "L2389",
    listing_id: "L2389",
    suburb: "Milton",
    asset_class: "Offices • Medical",
    type: "Offices • Medical",
    price: 4179933,
    yield: 0.06,
    decision: "approved",
    decided_at: "1 week ago",
    reason:
      "MEGT is a quality national tenant on a long lease. 3.5% fixed reviews above CPI is gold. Medical/consulting fitout less of a concern given covenant strength.",
  },
  {
    id: "L2384",
    listing_id: "L2384",
    suburb: "Fortitude Valley",
    asset_class: "Hospitality",
    type: "Hospitality",
    price: 1280000,
    yield: 0.048,
    decision: "rejected",
    decided_at: "1 week ago",
    reason:
      "Independent hospitality, short lease, no parking. Yield doesn't compensate for the covenant risk and exit liquidity is shallow in this segment.",
  },
];

export const SEED_PREFERENCE_PROFILE: PreferenceProfile = {
  version: 1,
  total_decisions: 47,
  approved_count: 21,
  rejected_count: 26,
  ai_confidence: 0.73,
  generated_at: "2026-04-01T04:00:00Z",
  approve_signals: [
    "Net yield above 6.0% (matched 18 of 21 approvals)",
    "Industrial assets in SEQ growth corridors and M1 spine",
    "National brand anchors or ASX-listed covenants",
    "5+5 lease structure with fixed annual escalation (3.0%+)",
    "Onsite parking with ratio above 1 per 50sqm NLA",
  ],
  reject_signals: [
    "Sub-5.5% yield with single-tenant exposure",
    "Strata title in CBD office without onsite parking",
    "Independent hospitality with sub-3-year WALE",
    "Service stations without environmental site assessment",
    "Properties requiring substantial capex within first 5 years",
  ],
};

// --- helper ----------------------------------------------------------------
function mkIncoming(p: {
  id: string;
  foundAt: string;
  source: string;
  address: string;
  suburb: string;
  state: string;
  price: number;
  stated_yield: number;
  asset_class: string;
  nla: number;
  description: string;
  ai_score: number;
  ai_verdict: string;
  ai_reasoning: string;
}): IncomingListing {
  return {
    id: p.id,
    source_url: `https://example.com/listing/${p.id}`,
    source_ref: p.id,
    code: p.id,
    listing_date: "2026-04-01",
    client_name: null,
    comments: null,
    other_info: null,
    property_type: p.asset_class,
    opportunities: p.description,
    address: p.address,
    suburb: p.suburb,
    state: p.state,
    price: p.price,
    is_poa: false,
    stated_yield: p.stated_yield,
    nla: p.nla,
    im_url: null,
    status: "pending",
    foundAt: p.foundAt,
    decision: null,
  };
}
