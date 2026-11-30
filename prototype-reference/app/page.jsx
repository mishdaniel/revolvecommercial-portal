"use client";

import React, { useState, useMemo } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Search,
  Sparkles,
  FileText,
  Upload,
  Newspaper,
  CheckCircle2,
  Circle,
  TrendingUp,
  AlertTriangle,
  MapPin,
  Building2,
  Calculator,
  Filter,
  ChevronDown,
  ChevronRight,
  Check,
  X,
  Clock,
  Brain,
  Layers,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";

/* ============================================================
   DESIGN TOKENS
   ============================================================ */
const ink = "#0A1628";
const ink2 = "#1B2A41";
const cream = "#F5F1EA";
const cream2 = "#EDE6D8";
const paper = "#FAF7F0";
const gold = "#B8893E";
const goldLight = "#D9B567";
const rule = "#D9CFB8";
const muted = "#6B7280";
const danger = "#9B2C2C";
const good = "#2F5D3A";

const fontDisplay = `'Fraunces', 'Playfair Display', Georgia, serif`;
const fontBody = `'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif`;
const fontMono = `'JetBrains Mono', 'IBM Plex Mono', ui-monospace, monospace`;

/* ============================================================
   SAMPLE DATA — pulled from April 2026 VIP Picks
   ============================================================ */
const PROPERTIES = [
  {
    code: "A3109",
    price: 1545517,
    income: 92731,
    yield: 0.06,
    cashflow: 26428,
    type: "Shops & Retail",
    region: "QLD",
    suburb: "North Lakes",
    address: "Lot 3, 1650 Anzac Avenue, North Lakes QLD 4509",
    nla: 286,
    summary:
      "Fully leased North Lakes investment anchored by national brands, featuring high exposure to Anzac Avenue, strong tenant covenants, long leases, ample parking, and prime positioning near major retail and growth infrastructure.",
    imLink:
      "https://www.realcommercial.com.au/for-sale/property-lot-3-1650-anzac-avenue-north-lakes-qld-4509-504990656",
    aiScore: 4.2,
    aiFactors: { yield: 4.0, tenant: 4.5, location: 4.5, lease: 4.0, risk: 4.0 },
    aiVerdict: "Strong Buy",
    confirmed: true,
    strengths: [
      "National brand anchor tenants reduce vacancy risk",
      "Anzac Avenue exposure with c.30,000+ vehicles per day",
      "Sub-$2M entry point opens the deal to first-time CRE buyers",
      "North Lakes is a well-established growth corridor",
    ],
    risks: [
      "6.0% yield is at market not above market for the location",
      "WALE not stated in listing — verify lease terms before offer",
      "Strata costs to be confirmed",
    ],
    negotiation:
      "Anchor on the NO IM disclosure and request full lease schedule plus outgoings recovery breakdown before progressing past initial offer. Likely 3-5% room on price if WALE is shorter than 5 years.",
    questions: [
      "What is the WALE across all tenancies?",
      "Are tenants on net or gross leases?",
      "What is the historical vacancy rate over the last 5 years?",
      "Is there a sinking fund and what is the current balance?",
    ],
    news: [
      { title: "North Lakes population projected to grow 18% by 2031", source: "QLD Planning Portal", date: "Apr 2026" },
      { title: "Anzac Avenue intersection upgrade tender awarded", source: "Moreton Bay Council", date: "Mar 2026" },
      { title: "Westfield North Lakes seeking DA for stage 4 expansion", source: "Urban Developer", date: "Feb 2026" },
    ],
  },
  {
    code: "A3115",
    price: 3500000,
    income: 192820,
    yield: 0.0551,
    cashflow: 42670,
    type: "Offices • Showrooms • Land",
    region: "QLD",
    suburb: "Aspley",
    address: "800 Zillmere Road, Aspley QLD 4034",
    nla: 814,
    summary:
      "Prime Aspley asset with 814 sqm building on 1,866 sqm land, dual-road frontage, 35 car parks, strong exposure, solar infrastructure, and significant development upside in a tightly held growth corridor.",
    imLink:
      "https://www.realcommercial.com.au/for-sale/property-800-zillmere-road-aspley-qld-4034-505049020",
    aiScore: 4.5,
    aiFactors: { yield: 3.5, tenant: 4.0, location: 5.0, lease: 4.0, risk: 4.5 },
    aiVerdict: "Strong Buy",
    confirmed: false,
    strengths: [
      "Dual-road frontage with 1,866 sqm landholding offers genuine development upside",
      "35 onsite car parks above market for the asset class",
      "Aspley remains tightly held with limited stock turnover",
      "Solar infrastructure already in place — ESG positive for institutional resale",
    ],
    risks: [
      "5.51% yield is below the 6%+ benchmark Revolve normally targets",
      "Reliance on development upside requires DA verification",
      "Single-tenant concentration risk if not multi-let",
    ],
    negotiation:
      "Negotiate on yield rather than price. Push for either a vendor rebate funding the first 12 months of holding costs or a price reduction taking yield closer to 6%. Strong land value provides downside protection.",
    questions: [
      "Has a town planner provided a feasibility on the development upside?",
      "What is the current zoning and any draft amendments?",
      "What is the lease structure and any options or break clauses?",
      "Are there any council infrastructure charges outstanding?",
    ],
    news: [
      { title: "Aspley structure plan under review by Brisbane City Council", source: "BCC", date: "Apr 2026" },
      { title: "New Bunnings approved 1.2km from site", source: "RealCommercial News", date: "Mar 2026" },
      { title: "Median commercial values in Aspley up 7.2% YoY", source: "CoreLogic Commercial", date: "Apr 2026" },
    ],
  },
  {
    code: "A3108",
    price: 4179933,
    income: 250796,
    yield: 0.06,
    cashflow: 71477,
    type: "Offices • Medical & Consulting",
    region: "QLD",
    suburb: "Milton",
    address: "Lot 5, 5 Gardner Close, Milton QLD 4064",
    nla: 575,
    summary:
      "Secure office investment leased to MEGT Australia Ltd, featuring 575sqm NLA plus large balcony, strong 3.5% annual increases, long-term tenure to 2029, excellent parking, and reliable income with strong covenant.",
    imLink:
      "https://www.realcommercial.com.au/for-sale/property-lot-5-5-gardner-close-milton-qld-4064-505079604",
    aiScore: 4.6,
    aiFactors: { yield: 4.0, tenant: 5.0, location: 4.5, lease: 5.0, risk: 4.5 },
    aiVerdict: "Strong Buy",
    confirmed: true,
    strengths: [
      "MEGT Australia is a long-established national tenant — strong covenant",
      "3.5% fixed annual increases above CPI-linked alternatives",
      "Lease secure to 2029 — over 3 years WALE remaining",
      "Milton fringe-CBD location has structural demand from professional services",
    ],
    risks: [
      "Single tenant exposure — vacancy would mean full income loss",
      "Medical/consulting fitout may limit re-letting flexibility",
      "Office sector facing structural headwinds post-pandemic",
    ],
    negotiation:
      "Limited room on price given tenant covenant strength. Focus negotiation on settlement terms and any vendor warranties on plant and equipment. Confirm option terms post-2029 are at market not below.",
    questions: [
      "Are option periods at market review or fixed escalation?",
      "What is the make-good clause if tenant vacates?",
      "Is there a bank guarantee or rental bond in place?",
      "What is the average outgoings recovery rate?",
    ],
    news: [
      { title: "Milton precinct sees 12% rental growth in office segment", source: "Knight Frank Q1", date: "Apr 2026" },
      { title: "Cross River Rail Milton station opening Q3 2026", source: "QLD Rail", date: "Mar 2026" },
      { title: "MEGT Australia announces national expansion plan", source: "AFR", date: "Feb 2026" },
    ],
  },
  {
    code: "A3110",
    price: 5946617,
    income: 304873,
    yield: 0.0512,
    cashflow: 49763,
    type: "Shops & Retail",
    region: "QLD",
    suburb: "Northgate",
    address: "Starbucks, 187 Toombul Road, Northgate QLD 4013",
    nla: 412,
    summary:
      "Rare inner-city fast food investment 9km from Brisbane CBD, featuring high-exposure arterial location, new 2023 construction, net lease, strong national tenant mix, and strategic positioning within a high-traffic industrial corridor.",
    imLink:
      "https://www.realcommercial.com.au/for-sale/property-starbucks-187-toombul-road-northgate-qld-4013-505106400",
    aiScore: 3.6,
    aiFactors: { yield: 2.5, tenant: 5.0, location: 4.5, lease: 4.0, risk: 3.0 },
    aiVerdict: "Conditional",
    confirmed: false,
    strengths: [
      "Starbucks is a globally recognised brand with strong covenant",
      "New 2023 construction means minimal capex over hold period",
      "Net lease structure means tenant covers most outgoings",
      "9km to Brisbane CBD with arterial exposure",
    ],
    risks: [
      "5.12% yield is materially below Revolve's 6% benchmark",
      "Fast food sector exposed to consumer discretionary cycles",
      "Single-purpose fitout reduces alternative tenant pool",
      "Premium paid for the brand — exit pricing depends on tenant remaining",
    ],
    negotiation:
      "Ask vendor to justify the sub-6% yield. If WALE is under 8 years, push back hard on price. Otherwise consider as a portfolio diversifier rather than primary cash flow asset.",
    questions: [
      "What is the WALE and are there any options?",
      "What was the original development cost and vendor margin?",
      "Has Starbucks corporate guaranteed the lease?",
      "What are the comparable sales for similar fast food investments?",
    ],
    news: [
      { title: "Northgate industrial precinct rezoning under review", source: "BCC Planning", date: "Apr 2026" },
      { title: "Toombul Road traffic counts up 8% post-upgrade", source: "TMR Data", date: "Mar 2026" },
      { title: "Starbucks Australia announces 50 new store rollout", source: "Inside Retail", date: "Jan 2026" },
    ],
  },
  {
    code: "A3100",
    price: 8505000,
    income: 602375,
    yield: 0.0708,
    cashflow: 237510,
    type: "Industrial • Land",
    region: "QLD",
    suburb: "Wellcamp",
    address: "8/57 Heinemann Road, Wellcamp QLD 4350",
    nla: 2840,
    summary:
      "Premium industrial investment within a growing logistics hub, featuring national tenant, strong income, heavy-duty infrastructure, major transport access, substantial landholding, and long-term growth and development upside potential.",
    imLink:
      "https://www.realcommercial.com.au/for-sale/property-8-57-heinemann-road-wellcamp-qld-4350-505094088",
    aiScore: 4.7,
    aiFactors: { yield: 5.0, tenant: 4.5, location: 4.5, lease: 4.5, risk: 5.0 },
    aiVerdict: "Top Pick",
    confirmed: true,
    strengths: [
      "7.08% yield is well above the 6% benchmark — exceptional cash flow",
      "Wellcamp logistics hub is strategically positioned for inland freight",
      "Substantial landholding provides long-term development optionality",
      "Heavy-duty infrastructure already in place — barrier to competing supply",
    ],
    risks: [
      "Toowoomba industrial market is shallower than SEQ — exit liquidity risk",
      "Single tenant concentration",
      "Distance from major population centres limits alternative use",
    ],
    negotiation:
      "At 7%+ yield this is priced to sell. Move quickly with conditional offer subject to lease and IM review. Vendor likely to entertain offers within 2-3% of asking given the strong cash flow story will attract competing bids.",
    questions: [
      "What is the tenant covenant and parent guarantee structure?",
      "What is the WALE and option structure?",
      "Are there any environmental or contamination issues from prior use?",
      "What is the heavy vehicle access agreement with council?",
    ],
    news: [
      { title: "Wellcamp Airport announces 30% freight capacity expansion", source: "Toowoomba Chronicle", date: "Apr 2026" },
      { title: "Inland Rail Toowoomba section construction milestone", source: "ARTC", date: "Mar 2026" },
      { title: "Heinemann Road industrial precinct land values up 11%", source: "Herron Todd White", date: "Feb 2026" },
    ],
  },
  {
    code: "A3107",
    price: 9268817,
    income: 556129,
    yield: 0.06,
    cashflow: 158497,
    type: "Shops & Retail • Industrial",
    region: "QLD",
    suburb: "Norman Park",
    address: "Caltex, 164 Bennetts Road, Norman Park QLD 4170",
    nla: 1240,
    summary:
      "Prime inner-east Brisbane convenience retail asset on 2,023sqm land, anchored by Chevron net lease securing 73% income, offering strong exposure, full outgoings recovery, and proximity just 3.5km from the CBD.",
    imLink:
      "https://www.realcommercial.com.au/for-sale/property-caltex-164-bennetts-road-norman-park-qld-4170-505073512",
    aiScore: 4.4,
    aiFactors: { yield: 4.0, tenant: 5.0, location: 5.0, lease: 4.5, risk: 4.0 },
    aiVerdict: "Strong Buy",
    confirmed: false,
    strengths: [
      "Chevron is an investment-grade tenant securing 73% of income",
      "Inner-east Brisbane location only 3.5km from CBD — strong land value floor",
      "Net lease with full outgoings recovery",
      "2,023 sqm landholding provides long-term redevelopment optionality",
    ],
    risks: [
      "Service station fitout means underlying use is environmentally sensitive",
      "EV transition is a 10-15 year structural risk for petrol retail",
      "27% of income from secondary tenants — confirm covenant strength",
    ],
    negotiation:
      "Strong asset but underlying ESG and structural risks warrant a yield premium. Push for 6.25-6.5% yield equivalent. Request environmental site assessment as a deal condition.",
    questions: [
      "Has an Environmental Site Assessment been completed?",
      "What is the Chevron lease term and are there market reviews?",
      "What is the rental structure for the secondary tenants?",
      "What is the redevelopment potential under current zoning?",
    ],
    news: [
      { title: "Norman Park median commercial values up 9.4% YoY", source: "CoreLogic", date: "Apr 2026" },
      { title: "Bennetts Road corridor planning study released", source: "BCC", date: "Mar 2026" },
      { title: "Chevron Australia confirms 25-year retail commitment", source: "AFR", date: "Jan 2026" },
    ],
  },
];

/* ============================================================
   INCOMING LISTINGS — daily scrape queue awaiting Mish's review
   ============================================================ */
const INCOMING_LISTINGS = [
  {
    id: "L2401",
    foundAt: "3 hours ago",
    foundDate: "Today",
    source: "RealCommercial",
    address: "21 Sherwood Road, Toowong QLD 4066",
    suburb: "Toowong",
    region: "QLD",
    price: 2850000,
    yield: 0.0623,
    type: "Offices • Medical",
    nla: 540,
    description:
      "Fringe-CBD medical consulting office let to a long-standing specialist practice on a 5+5 year lease with annual 3.5% increases. 540sqm over two levels with 14 onsite car parks and direct Sherwood Road frontage. Net lease with full outgoings recovery.",
    aiPreliminary: {
      score: 4.3,
      verdict: "Likely fit",
      reasoning:
        "Yield 6.23% sits above your 6.0% threshold. Medical tenant on 5+5 with fixed escalation matches 4 of your last 5 approvals. Fringe-CBD QLD office with onsite parking — consistent with the Aspley and Milton approvals.",
    },
    status: "pending",
    decision: null,
  },
  {
    id: "L2402",
    foundAt: "5 hours ago",
    foundDate: "Today",
    source: "CommercialRealEstate",
    address: "Unit 4, 88 Brisbane Road, Yatala QLD 4207",
    suburb: "Yatala",
    region: "QLD",
    price: 4250000,
    yield: 0.0688,
    type: "Industrial • Logistics",
    nla: 1840,
    description:
      "Modern logistics warehouse on the M1 corridor, leased to national 3PL operator on a 7-year net lease with 4% fixed annual increases. 1,840sqm with 8.5m clearance, two on-grade roller doors, dedicated B-double access. Built 2022.",
    aiPreliminary: {
      score: 4.6,
      verdict: "Likely fit",
      reasoning:
        "Yield 6.88% well above threshold. Industrial M1 corridor — matches the Wellcamp approval pattern. National 3PL covenant, modern build, 7-year WALE all align with your preferences.",
    },
    status: "pending",
    decision: null,
  },
  {
    id: "L2403",
    foundAt: "Yesterday",
    foundDate: "Yesterday",
    source: "RealCommercial",
    address: "Suite 12, 380 Queen Street, Brisbane QLD 4000",
    suburb: "Brisbane CBD",
    region: "QLD",
    price: 1180000,
    yield: 0.0486,
    type: "Offices • Strata",
    nla: 168,
    description:
      "Strata office suite on level 12 of Queen Street tower, leased to a small accounting practice on a 2-year lease expiring March 2027. No onsite parking. Body corporate fees $14,800 per annum.",
    aiPreliminary: {
      score: 1.8,
      verdict: "Likely reject",
      reasoning:
        "Yield 4.86% sits below threshold. Sub-3-year WALE on a small tenant, strata title without onsite parking matches two recent rejections (Spring Hill, Bowen Hills). High body corp drag on the net.",
    },
    status: "pending",
    decision: null,
  },
  {
    id: "L2404",
    foundAt: "Yesterday",
    foundDate: "Yesterday",
    source: "CommercialRealEstate",
    address: "1102 Logan Road, Holland Park West QLD 4121",
    suburb: "Holland Park West",
    region: "QLD",
    price: 3680000,
    yield: 0.0612,
    type: "Shops & Retail",
    nla: 620,
    description:
      "Multi-tenant retail strip on Logan Road with four tenancies including a national pharmacy chain (anchor, 5-year lease) and three local service tenancies. Combined WALE 3.8 years. 18 onsite car parks.",
    aiPreliminary: {
      score: 3.9,
      verdict: "Borderline",
      reasoning:
        "Yield 6.12% just above threshold. National pharmacy anchor positive, but secondary tenants on shorter leases drag WALE. Logan Road exposure strong. Mixed signal against your preference for cleaner covenant structures.",
    },
    status: "pending",
    decision: null,
  },
  {
    id: "L2405",
    foundAt: "Yesterday",
    foundDate: "Yesterday",
    source: "RealCommercial",
    address: "55 Eastern Service Road, Stapylton QLD 4207",
    suburb: "Stapylton",
    region: "QLD",
    price: 6920000,
    yield: 0.0705,
    type: "Industrial • Manufacturing",
    nla: 3200,
    description:
      "Industrial manufacturing facility on 8,400sqm of land, leased to ASX-listed manufacturer on a 10-year net lease with CPI+1% annual reviews. Includes office component, secure yard, three-phase power, crane infrastructure.",
    aiPreliminary: {
      score: 4.7,
      verdict: "Likely fit",
      reasoning:
        "Yield 7.05% well above threshold. ASX-listed covenant, 10-year WALE with CPI+1% — strongest combination this week. Land component substantial. Matches every criterion in your approved set.",
    },
    status: "pending",
    decision: null,
  },
  {
    id: "L2406",
    foundAt: "2 days ago",
    foundDate: "2 days ago",
    source: "CommercialRealEstate",
    address: "Tenancy 2, 145 Coomera Town Centre Drive, Coomera QLD 4209",
    suburb: "Coomera",
    region: "QLD",
    price: 2240000,
    yield: 0.0578,
    type: "Shops & Retail • Food",
    nla: 220,
    description:
      "Fast casual food tenancy within established town centre, 8-year lease to franchise operator with parent guarantee. Strong vehicle and pedestrian counts. 5% fixed annual increases.",
    aiPreliminary: {
      score: 3.2,
      verdict: "Borderline",
      reasoning:
        "Yield 5.78% sits below threshold by 22 basis points. However franchise food with parent guarantee and 8-year WALE is a stronger covenant than the Starbucks Northgate you approved at 5.12%. Worth your call.",
    },
    status: "pending",
    decision: null,
  },
  {
    id: "L2407",
    foundAt: "2 days ago",
    foundDate: "2 days ago",
    source: "RealCommercial",
    address: "Lot 8, Industrial Avenue, Beenleigh QLD 4207",
    suburb: "Beenleigh",
    region: "QLD",
    price: 1820000,
    yield: 0.0664,
    type: "Industrial • Trade",
    nla: 720,
    description:
      "Trade-based industrial unit leased to plumbing supplies wholesaler on 5+5 lease. 720sqm warehouse plus 120sqm showroom and offices. Roller door access, secure compound.",
    aiPreliminary: {
      score: 4.0,
      verdict: "Likely fit",
      reasoning:
        "Yield 6.64% above threshold. Trade tenant in trade-zoned area is a sticky use. 5+5 structure matches your preference. Sub-$2M entry consistent with your North Lakes approval.",
    },
    status: "pending",
    decision: null,
  },
  {
    id: "L2408",
    foundAt: "3 days ago",
    foundDate: "3 days ago",
    source: "RealCommercial",
    address: "Shop 3, 88 James Street, New Farm QLD 4005",
    suburb: "New Farm",
    region: "QLD",
    price: 1450000,
    yield: 0.0451,
    type: "Shops & Retail • Hospitality",
    nla: 145,
    description:
      "Boutique hospitality tenancy in James Street precinct, leased to independent operator on 3-year lease with one option. No onsite parking.",
    aiPreliminary: {
      score: 1.6,
      verdict: "Likely reject",
      reasoning:
        "Yield 4.51% well below threshold. Independent operator without parent guarantee, short WALE, no parking — three of the four flags from your recent Fortitude Valley rejection. Premium street is the only positive signal.",
    },
    status: "pending",
    decision: null,
  },
];

const PAST_DECISIONS = [
  {
    id: "L2398",
    suburb: "Wellcamp",
    type: "Industrial",
    price: 8505000,
    yield: 0.0708,
    decision: "approved",
    decidedAt: "4 days ago",
    reason:
      "Above 7% yield, ASX-listed tenant, strong logistics fundamentals on Inland Rail corridor. This is exactly the profile I want more of.",
  },
  {
    id: "L2395",
    suburb: "Spring Hill",
    type: "Offices",
    price: 2100000,
    yield: 0.052,
    decision: "rejected",
    decidedAt: "5 days ago",
    reason:
      "Strata title with no onsite parking and CBD office faces structural headwinds. Below my yield floor too. Pass.",
  },
  {
    id: "L2389",
    suburb: "Milton",
    type: "Offices • Medical",
    price: 4179933,
    yield: 0.06,
    decision: "approved",
    decidedAt: "1 week ago",
    reason:
      "MEGT is a quality national tenant on a long lease. 3.5% fixed reviews above CPI is gold. Medical/consulting fitout less of a concern given covenant strength.",
  },
  {
    id: "L2384",
    suburb: "Fortitude Valley",
    type: "Hospitality",
    price: 1280000,
    yield: 0.048,
    decision: "rejected",
    decidedAt: "1 week ago",
    reason:
      "Independent hospitality, short lease, no parking. Yield doesn't compensate for the covenant risk and exit liquidity is shallow in this segment.",
  },
];

const LEARNED_PATTERNS = {
  totalDecisions: 47,
  approvedCount: 21,
  rejectedCount: 26,
  aiConfidence: 0.73,
  approveSignals: [
    "Net yield above 6.0% (matched 18 of 21 approvals)",
    "Industrial assets in SEQ growth corridors and M1 spine",
    "National brand anchors or ASX-listed covenants",
    "5+5 lease structure with fixed annual escalation (3.0%+)",
    "Onsite parking with ratio above 1 per 50sqm NLA",
  ],
  rejectSignals: [
    "Sub-5.5% yield with single-tenant exposure",
    "Strata title in CBD office without onsite parking",
    "Independent hospitality with sub-3-year WALE",
    "Service stations without environmental site assessment",
    "Properties requiring substantial capex within first 5 years",
  ],
};

/* ============================================================
   FINANCIAL CALCULATION ENGINE
   Mirrors the Revolve template logic
   ============================================================ */
function stampDutyQLD(price) {
  if (price <= 5000) return 0;
  if (price <= 75000) return price * 0.015;
  if (price <= 540000) return 1050 + (price - 75000) * 0.035;
  if (price <= 1000000) return 17325 + (price - 540000) * 0.045;
  return 38025 + (price - 1000000) * 0.0575;
}

function calculate(inputs) {
  const { price, lvr, rate, mgmt, gross, outgoings } = inputs;

  const buildingPest = 1000;
  const bankVal = 1500;
  const legal = 3500;
  const baFees = price * 0.025;
  const stamp = stampDutyQLD(price);

  const acquisitionCosts = buildingPest + bankVal + legal + baFees + stamp;
  const deposit = price * (1 - lvr);
  const totalCapital = acquisitionCosts + deposit;

  const mortgage = price * lvr;
  const yearlyInterest = mortgage * rate;

  const mgmtFee = gross * mgmt;
  const yearlyNet = gross - outgoings - mgmtFee;
  const cashFlow = yearlyNet - yearlyInterest;
  const cashOnCash = cashFlow / totalCapital;
  const dcr = yearlyNet / yearlyInterest;
  const netYield = yearlyNet / price;

  return {
    acquisitionCosts,
    stamp,
    baFees,
    deposit,
    totalCapital,
    mortgage,
    yearlyInterest,
    mgmtFee,
    yearlyNet,
    cashFlow,
    cashOnCash,
    dcr,
    netYield,
    monthlyRepayments: yearlyInterest / 12,
    monthlyNet: yearlyNet / 12,
  };
}

function paydownProjection(inputs, yearsCount = 10) {
  const { price, lvr, rate, gross, outgoings, mgmt } = inputs;
  const mortgage = price * lvr;
  const yearlyNet = gross - outgoings - gross * mgmt;
  const rentGrowth = 0.03;

  const rows = [];
  let rent = yearlyNet;
  let debt = mortgage;
  for (let y = 1; y <= yearsCount; y++) {
    if (y > 1) {
      rent = rent * (1 + rentGrowth);
    }
    const interest = debt * rate;
    const cashflow = rent - interest;
    debt = debt - rent + interest;
    if (debt < 0) debt = 0;
    rows.push({ year: y, rent, interest, cashflow, debt });
  }
  return rows;
}

/* ============================================================
   FORMATTERS
   ============================================================ */
const fmt0 = (n) =>
  new Intl.NumberFormat("en-AU", { maximumFractionDigits: 0 }).format(n || 0);
const fmtCurrency = (n) =>
  "$" + new Intl.NumberFormat("en-AU", { maximumFractionDigits: 0 }).format(Math.round(n || 0));
const fmtPct = (n, d = 2) => (n * 100).toFixed(d) + "%";

/* ============================================================
   PRIMITIVES
   ============================================================ */
const SmallCaps = ({ children, style, className = "" }) => (
  <span
    className={`uppercase tracking-widest ${className}`}
    style={{
      fontSize: "0.6875rem",
      letterSpacing: "0.18em",
      fontWeight: 500,
      ...style,
    }}
  >
    {children}
  </span>
);

const Rule = ({ style }) => (
  <div style={{ height: 1, background: rule, width: "100%", ...style }} />
);

const Stat = ({ label, value, sub, accent }) => (
  <div className="py-3">
    <div style={{ color: muted, fontSize: "0.7rem", letterSpacing: "0.14em", textTransform: "uppercase", fontFamily: fontBody }}>
      {label}
    </div>
    <div
      style={{
        fontFamily: fontMono,
        fontSize: "1.5rem",
        color: accent || ink,
        fontWeight: 500,
        marginTop: 4,
        letterSpacing: "-0.02em",
      }}
    >
      {value}
    </div>
    {sub && (
      <div style={{ color: muted, fontSize: "0.75rem", fontFamily: fontBody, marginTop: 2 }}>{sub}</div>
    )}
  </div>
);

const Score = ({ value, max = 5 }) => {
  const filled = Math.round(value * 2) / 2;
  return (
    <div className="flex items-center gap-1.5">
      {[...Array(max)].map((_, i) => {
        const idx = i + 1;
        const isFull = filled >= idx;
        const isHalf = !isFull && filled >= idx - 0.5;
        return (
          <div
            key={i}
            style={{
              width: 6,
              height: 18,
              background: isFull ? gold : isHalf ? `linear-gradient(to top, ${gold} 50%, ${rule} 50%)` : rule,
              borderRadius: 1,
            }}
          />
        );
      })}
      <span
        style={{
          fontFamily: fontMono,
          fontSize: "0.85rem",
          color: ink,
          marginLeft: 6,
          fontWeight: 500,
        }}
      >
        {value.toFixed(1)}
      </span>
    </div>
  );
};

const Verdict = ({ verdict }) => {
  const palette =
    verdict === "Top Pick"
      ? { bg: ink, color: cream, border: ink }
      : verdict === "Strong Buy"
      ? { bg: paper, color: good, border: good }
      : verdict === "Conditional"
      ? { bg: paper, color: gold, border: gold }
      : { bg: paper, color: danger, border: danger };
  return (
    <span
      className="inline-flex items-center"
      style={{
        fontFamily: fontBody,
        fontSize: "0.7rem",
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        padding: "4px 10px",
        background: palette.bg,
        color: palette.color,
        border: `1px solid ${palette.border}`,
        fontWeight: 600,
      }}
    >
      {verdict}
    </span>
  );
};

/* ============================================================
   HEADER
   ============================================================ */
const Masthead = ({ today }) => (
  <div style={{ borderBottom: `2px solid ${ink}`, background: cream }}>
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-5 flex items-end justify-between">
      <div>
        <SmallCaps style={{ color: muted }}>Brisbane &middot; Established MMXVII</SmallCaps>
        <div
          style={{
            fontFamily: fontDisplay,
            fontSize: "2.25rem",
            color: ink,
            lineHeight: 1,
            letterSpacing: "-0.02em",
            marginTop: 4,
            fontWeight: 500,
          }}
        >
          Revolve <span style={{ fontStyle: "italic", color: gold }}>Commercial</span>
        </div>
      </div>
      <div className="hidden md:block text-right">
        <SmallCaps style={{ color: muted }}>Intelligence Desk</SmallCaps>
        <div
          style={{
            fontFamily: fontMono,
            fontSize: "0.8rem",
            color: ink,
            marginTop: 4,
          }}
        >
          {today}
        </div>
      </div>
    </div>
  </div>
);

/* ============================================================
   DASHBOARD
   ============================================================ */
const Dashboard = ({ properties, onSelect, onToggleConfirm, onScan }) => {
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("ai");

  const filtered = useMemo(() => {
    let list = [...properties];
    if (filter === "confirmed") list = list.filter((p) => p.confirmed);
    if (filter === "pending") list = list.filter((p) => !p.confirmed);
    if (sort === "ai") list.sort((a, b) => b.aiScore - a.aiScore);
    if (sort === "yield") list.sort((a, b) => b.yield - a.yield);
    if (sort === "price-asc") list.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") list.sort((a, b) => b.price - a.price);
    return list;
  }, [properties, filter, sort]);

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
      {/* Section heading */}
      <div className="flex items-end justify-between flex-wrap gap-4 mb-6">
        <div>
          <SmallCaps style={{ color: gold }}>Volume IX &middot; Issue IV</SmallCaps>
          <h1
            style={{
              fontFamily: fontDisplay,
              fontSize: "3rem",
              color: ink,
              lineHeight: 1.05,
              letterSpacing: "-0.025em",
              marginTop: 6,
              fontWeight: 500,
            }}
          >
            VIP Picks of the Month
          </h1>
          <p
            style={{
              fontFamily: fontDisplay,
              fontStyle: "italic",
              color: muted,
              fontSize: "1.05rem",
              marginTop: 6,
              maxWidth: "44rem",
            }}
          >
            Hand-curated commercial property intelligence for Queensland and New South Wales, scored by AI and confirmed by management.
          </p>
        </div>

        <button
          onClick={onScan}
          className="group inline-flex items-center gap-2 hover:gap-3 transition-all"
          style={{
            background: ink,
            color: cream,
            padding: "12px 22px",
            fontFamily: fontBody,
            fontSize: "0.85rem",
            fontWeight: 500,
            letterSpacing: "0.05em",
            border: `1px solid ${ink}`,
          }}
        >
          <Sparkles size={15} strokeWidth={1.5} />
          Scan New Properties
          <ArrowUpRight size={15} strokeWidth={1.5} />
        </button>
      </div>

      <Rule style={{ marginBottom: 24 }} />

      {/* Filter / sort bar */}
      <div className="flex flex-wrap items-center gap-6 mb-8">
        <div className="flex items-center gap-3">
          <Filter size={14} strokeWidth={1.5} style={{ color: muted }} />
          <SmallCaps style={{ color: muted }}>View</SmallCaps>
          <div className="flex gap-1">
            {[
              { id: "all", label: "All" },
              { id: "confirmed", label: "Confirmed" },
              { id: "pending", label: "Pending review" },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setFilter(opt.id)}
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.78rem",
                  padding: "5px 12px",
                  border: `1px solid ${filter === opt.id ? ink : rule}`,
                  background: filter === opt.id ? ink : "transparent",
                  color: filter === opt.id ? cream : ink,
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <SmallCaps style={{ color: muted }}>Sort by</SmallCaps>
          <div className="relative">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              style={{
                fontFamily: fontBody,
                fontSize: "0.78rem",
                padding: "5px 28px 5px 12px",
                border: `1px solid ${rule}`,
                background: "transparent",
                color: ink,
                appearance: "none",
              }}
            >
              <option value="ai">AI score</option>
              <option value="yield">Yield (high to low)</option>
              <option value="price-asc">Price (low to high)</option>
              <option value="price-desc">Price (high to low)</option>
            </select>
            <ChevronDown
              size={12}
              style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: muted }}
            />
          </div>
        </div>

        <div className="ml-auto" style={{ fontFamily: fontMono, fontSize: "0.78rem", color: muted }}>
          {filtered.length} of {properties.length} listings
        </div>
      </div>

      {/* Property listings — editorial table style */}
      <div style={{ background: paper, border: `1px solid ${rule}` }}>
        {/* Header row */}
        <div
          className="grid items-center"
          style={{
            gridTemplateColumns: "60px minmax(0, 2.4fr) 1.1fr 1.1fr 1fr 1.4fr 90px",
            padding: "12px 20px",
            borderBottom: `1px solid ${rule}`,
            background: cream2,
          }}
        >
          <SmallCaps style={{ color: muted }}>No.</SmallCaps>
          <SmallCaps style={{ color: muted }}>Property</SmallCaps>
          <SmallCaps style={{ color: muted, textAlign: "right" }}>Price</SmallCaps>
          <SmallCaps style={{ color: muted, textAlign: "right" }}>Yield</SmallCaps>
          <SmallCaps style={{ color: muted, textAlign: "right" }}>Cash flow</SmallCaps>
          <SmallCaps style={{ color: muted }}>AI score</SmallCaps>
          <SmallCaps style={{ color: muted, textAlign: "center" }}>Confirm</SmallCaps>
        </div>

        {filtered.map((p, idx) => (
          <div
            key={p.code}
            onClick={() => onSelect(p.code)}
            className="grid items-center cursor-pointer transition-colors"
            style={{
              gridTemplateColumns: "60px minmax(0, 2.4fr) 1.1fr 1.1fr 1fr 1.4fr 90px",
              padding: "20px",
              borderBottom: idx === filtered.length - 1 ? "none" : `1px solid ${rule}`,
              background: paper,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = cream)}
            onMouseLeave={(e) => (e.currentTarget.style.background = paper)}
          >
            <div
              style={{
                fontFamily: fontDisplay,
                fontStyle: "italic",
                fontSize: "1.5rem",
                color: gold,
                fontWeight: 500,
              }}
            >
              {String(idx + 1).padStart(2, "0")}
            </div>

            <div style={{ minWidth: 0 }}>
              <div className="flex items-center gap-2 mb-1">
                <Verdict verdict={p.aiVerdict} />
                <span style={{ fontFamily: fontMono, fontSize: "0.7rem", color: muted }}>{p.code}</span>
              </div>
              <div
                style={{
                  fontFamily: fontDisplay,
                  fontSize: "1.15rem",
                  color: ink,
                  lineHeight: 1.2,
                  fontWeight: 500,
                }}
              >
                {p.suburb}, {p.region}
              </div>
              <div
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.82rem",
                  color: muted,
                  marginTop: 2,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {p.type}
              </div>
            </div>

            <div style={{ fontFamily: fontMono, fontSize: "1rem", color: ink, textAlign: "right", fontWeight: 500 }}>
              {fmtCurrency(p.price)}
            </div>

            <div style={{ fontFamily: fontMono, fontSize: "1rem", textAlign: "right", color: p.yield >= 0.06 ? good : ink, fontWeight: 500 }}>
              {fmtPct(p.yield)}
            </div>

            <div style={{ fontFamily: fontMono, fontSize: "0.95rem", textAlign: "right", color: ink }}>
              {fmtCurrency(p.cashflow)}
            </div>

            <Score value={p.aiScore} />

            <div className="flex justify-center" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => onToggleConfirm(p.code)}
                style={{ background: "none", border: "none", cursor: "pointer", padding: 4 }}
                aria-label="Confirm AI rating"
              >
                {p.confirmed ? (
                  <CheckCircle2 size={22} strokeWidth={1.5} style={{ color: good }} />
                ) : (
                  <Circle size={22} strokeWidth={1.5} style={{ color: rule }} />
                )}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Footnote */}
      <div className="mt-6 flex items-start gap-3" style={{ color: muted, fontFamily: fontBody, fontSize: "0.78rem" }}>
        <Sparkles size={13} strokeWidth={1.5} style={{ marginTop: 2, color: gold, flexShrink: 0 }} />
        <span style={{ fontStyle: "italic", maxWidth: "60rem" }}>
          AI scores are generated from 14 factors including yield quality, tenant covenant strength, location growth indicators, lease security, and macro risk. Management must confirm each rating before publication to the VIP list.
        </span>
      </div>
    </div>
  );
};

/* ============================================================
   PROPERTY DETAIL VIEW
   ============================================================ */
const PropertyDetail = ({ property, onBack, onToggleConfirm }) => {
  const [calcInputs, setCalcInputs] = useState({
    price: property.price,
    lvr: 0.65,
    rate: 0.06,
    mgmt: 0.05,
    gross: property.income,
    outgoings: Math.round(property.income * 0.18),
  });

  const calc = useMemo(() => calculate(calcInputs), [calcInputs]);
  const paydown = useMemo(() => paydownProjection(calcInputs, 10), [calcInputs]);

  const updateInput = (key, value) => setCalcInputs((s) => ({ ...s, [key]: value }));

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
      {/* Back nav */}
      <button
        onClick={onBack}
        className="inline-flex items-center gap-2 mb-6 group"
        style={{ fontFamily: fontBody, color: muted, fontSize: "0.85rem" }}
      >
        <ArrowLeft size={14} strokeWidth={1.5} />
        <span style={{ borderBottom: `1px dotted ${muted}` }}>Back to VIP picks</span>
      </button>

      {/* Hero */}
      <div className="grid lg:grid-cols-3 gap-10 mb-10">
        <div className="lg:col-span-2">
          <div className="flex items-center gap-3 mb-3">
            <Verdict verdict={property.aiVerdict} />
            <span style={{ fontFamily: fontMono, fontSize: "0.78rem", color: muted }}>
              Code {property.code}
            </span>
            <span style={{ color: rule }}>&middot;</span>
            <span style={{ fontFamily: fontBody, fontSize: "0.85rem", color: muted }}>{property.type}</span>
          </div>

          <h1
            style={{
              fontFamily: fontDisplay,
              fontSize: "3rem",
              color: ink,
              lineHeight: 1.02,
              letterSpacing: "-0.025em",
              fontWeight: 500,
            }}
          >
            {property.suburb}, <span style={{ fontStyle: "italic", color: gold }}>{property.region}</span>
          </h1>

          <div className="flex items-center gap-2 mt-4" style={{ color: muted, fontFamily: fontBody, fontSize: "0.92rem" }}>
            <MapPin size={14} strokeWidth={1.5} />
            {property.address}
          </div>

          <p
            style={{
              fontFamily: fontDisplay,
              fontSize: "1.15rem",
              lineHeight: 1.55,
              color: ink2,
              marginTop: 24,
              maxWidth: "44rem",
              fontStyle: "italic",
            }}
          >
            {property.summary}
          </p>

          <div className="flex flex-wrap gap-3 mt-6">
            <a
              href={property.imLink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2"
              style={{
                fontFamily: fontBody,
                fontSize: "0.82rem",
                padding: "9px 16px",
                border: `1px solid ${ink}`,
                color: ink,
                fontWeight: 500,
              }}
            >
              <FileText size={14} strokeWidth={1.5} />
              View Listing on RealCommercial
              <ArrowUpRight size={13} strokeWidth={1.5} />
            </a>
            <button
              className="inline-flex items-center gap-2"
              style={{
                fontFamily: fontBody,
                fontSize: "0.82rem",
                padding: "9px 16px",
                border: `1px solid ${rule}`,
                color: muted,
                background: paper,
                fontWeight: 500,
              }}
            >
              <Upload size={14} strokeWidth={1.5} />
              Upload Lease Agreement (PDF)
            </button>
          </div>
        </div>

        {/* Quick stats panel */}
        <div style={{ background: ink, color: cream, padding: "28px 26px" }}>
          <SmallCaps style={{ color: goldLight }}>Headline figures</SmallCaps>
          <div className="mt-4 space-y-4">
            <div>
              <div style={{ fontFamily: fontBody, fontSize: "0.72rem", color: cream2, opacity: 0.7, textTransform: "uppercase", letterSpacing: "0.12em" }}>
                Asking price
              </div>
              <div style={{ fontFamily: fontMono, fontSize: "1.6rem", color: cream, fontWeight: 500, marginTop: 2 }}>
                {fmtCurrency(property.price)}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div style={{ fontFamily: fontBody, fontSize: "0.72rem", color: cream2, opacity: 0.7, textTransform: "uppercase", letterSpacing: "0.12em" }}>
                  Yield
                </div>
                <div style={{ fontFamily: fontMono, fontSize: "1.25rem", color: goldLight, fontWeight: 500, marginTop: 2 }}>
                  {fmtPct(property.yield)}
                </div>
              </div>
              <div>
                <div style={{ fontFamily: fontBody, fontSize: "0.72rem", color: cream2, opacity: 0.7, textTransform: "uppercase", letterSpacing: "0.12em" }}>
                  Income p.a.
                </div>
                <div style={{ fontFamily: fontMono, fontSize: "1.25rem", color: cream, fontWeight: 500, marginTop: 2 }}>
                  {fmtCurrency(property.income)}
                </div>
              </div>
              <div>
                <div style={{ fontFamily: fontBody, fontSize: "0.72rem", color: cream2, opacity: 0.7, textTransform: "uppercase", letterSpacing: "0.12em" }}>
                  Cash flow
                </div>
                <div style={{ fontFamily: fontMono, fontSize: "1.25rem", color: cream, fontWeight: 500, marginTop: 2 }}>
                  {fmtCurrency(property.cashflow)}
                </div>
              </div>
              <div>
                <div style={{ fontFamily: fontBody, fontSize: "0.72rem", color: cream2, opacity: 0.7, textTransform: "uppercase", letterSpacing: "0.12em" }}>
                  NLA
                </div>
                <div style={{ fontFamily: fontMono, fontSize: "1.25rem", color: cream, fontWeight: 500, marginTop: 2 }}>
                  {fmt0(property.nla)} m&sup2;
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Rule />

      {/* AI Analysis */}
      <section className="py-10">
        <div className="grid lg:grid-cols-3 gap-10">
          <div>
            <SmallCaps style={{ color: gold }}>Section I</SmallCaps>
            <h2
              style={{
                fontFamily: fontDisplay,
                fontSize: "2rem",
                color: ink,
                lineHeight: 1.1,
                marginTop: 6,
                fontWeight: 500,
                letterSpacing: "-0.02em",
              }}
            >
              AI Analysis
            </h2>
            <p style={{ fontFamily: fontBody, color: muted, fontSize: "0.92rem", marginTop: 12, lineHeight: 1.55 }}>
              Composite score across yield quality, tenant covenant, location growth, lease security and risk profile.
            </p>

            <div className="mt-6">
              <div className="flex items-baseline gap-3 mb-2">
                <span style={{ fontFamily: fontMono, fontSize: "3.5rem", color: ink, fontWeight: 500, letterSpacing: "-0.04em", lineHeight: 1 }}>
                  {property.aiScore.toFixed(1)}
                </span>
                <span style={{ fontFamily: fontBody, color: muted, fontSize: "1rem" }}>/ 5.0</span>
              </div>
              <Score value={property.aiScore} />
            </div>

            <div className="mt-6 space-y-3">
              {Object.entries(property.aiFactors).map(([key, val]) => (
                <div key={key} className="flex items-center justify-between gap-4">
                  <span style={{ fontFamily: fontBody, fontSize: "0.85rem", color: ink, textTransform: "capitalize" }}>
                    {key === "tenant" ? "Tenant covenant" : key === "lease" ? "Lease security" : key === "yield" ? "Yield quality" : key === "risk" ? "Risk profile" : "Location growth"}
                  </span>
                  <div className="flex items-center gap-3 flex-1 max-w-[160px]">
                    <div style={{ flex: 1, height: 4, background: rule, position: "relative" }}>
                      <div
                        style={{
                          position: "absolute",
                          left: 0,
                          top: 0,
                          height: "100%",
                          width: `${(val / 5) * 100}%`,
                          background: gold,
                        }}
                      />
                    </div>
                    <span style={{ fontFamily: fontMono, fontSize: "0.78rem", color: ink, minWidth: 24, textAlign: "right" }}>
                      {val.toFixed(1)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Admin override */}
            <div className="mt-8 p-4" style={{ border: `1px dashed ${rule}`, background: paper }}>
              <SmallCaps style={{ color: muted }}>Management Override</SmallCaps>
              <button
                onClick={() => onToggleConfirm(property.code)}
                className="flex items-center gap-3 mt-3"
                style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}
              >
                {property.confirmed ? (
                  <CheckCircle2 size={20} strokeWidth={1.5} style={{ color: good }} />
                ) : (
                  <Circle size={20} strokeWidth={1.5} style={{ color: rule }} />
                )}
                <span style={{ fontFamily: fontBody, fontSize: "0.9rem", color: ink }}>
                  {property.confirmed ? "Rating confirmed by management" : "Confirm AI rating"}
                </span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-2 grid md:grid-cols-2 gap-8">
            <div>
              <SmallCaps style={{ color: good }}>Strengths</SmallCaps>
              <ul className="mt-4 space-y-3">
                {property.strengths.map((s, i) => (
                  <li key={i} className="flex gap-3" style={{ fontFamily: fontBody, fontSize: "0.92rem", color: ink, lineHeight: 1.5 }}>
                    <TrendingUp size={14} strokeWidth={1.5} style={{ marginTop: 4, color: good, flexShrink: 0 }} />
                    {s}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <SmallCaps style={{ color: danger }}>Risks</SmallCaps>
              <ul className="mt-4 space-y-3">
                {property.risks.map((r, i) => (
                  <li key={i} className="flex gap-3" style={{ fontFamily: fontBody, fontSize: "0.92rem", color: ink, lineHeight: 1.5 }}>
                    <AlertTriangle size={14} strokeWidth={1.5} style={{ marginTop: 4, color: danger, flexShrink: 0 }} />
                    {r}
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-2 mt-2 pt-6" style={{ borderTop: `1px solid ${rule}` }}>
              <SmallCaps style={{ color: gold }}>Negotiation Angle</SmallCaps>
              <p
                style={{
                  fontFamily: fontDisplay,
                  fontStyle: "italic",
                  fontSize: "1.05rem",
                  lineHeight: 1.5,
                  color: ink2,
                  marginTop: 10,
                }}
              >
                {property.negotiation}
              </p>
            </div>

            <div className="md:col-span-2">
              <SmallCaps style={{ color: muted }}>Questions for the vendor</SmallCaps>
              <ol className="mt-4 space-y-2">
                {property.questions.map((q, i) => (
                  <li key={i} className="flex gap-3" style={{ fontFamily: fontBody, fontSize: "0.9rem", color: ink, lineHeight: 1.5 }}>
                    <span style={{ fontFamily: fontMono, color: gold, fontSize: "0.8rem", minWidth: 22 }}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {q}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      <Rule />

      {/* Financial Calculator */}
      <section className="py-10">
        <div className="flex items-end justify-between flex-wrap gap-4 mb-8">
          <div>
            <SmallCaps style={{ color: gold }}>Section II</SmallCaps>
            <h2
              style={{
                fontFamily: fontDisplay,
                fontSize: "2rem",
                color: ink,
                lineHeight: 1.1,
                marginTop: 6,
                fontWeight: 500,
                letterSpacing: "-0.02em",
              }}
            >
              Financial Analysis
            </h2>
          </div>
          <div className="inline-flex items-center gap-2" style={{ color: muted, fontFamily: fontBody, fontSize: "0.82rem" }}>
            <Calculator size={14} strokeWidth={1.5} />
            Adjust the inputs to model your scenario
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Inputs */}
          <div style={{ background: paper, border: `1px solid ${rule}`, padding: 24 }}>
            <SmallCaps style={{ color: muted }}>Inputs</SmallCaps>
            <div className="mt-4 space-y-4">
              <CalcInput label="Purchase price" value={calcInputs.price} onChange={(v) => updateInput("price", v)} prefix="$" />
              <CalcInput label="Gross income p.a." value={calcInputs.gross} onChange={(v) => updateInput("gross", v)} prefix="$" />
              <CalcInput label="Outgoings p.a." value={calcInputs.outgoings} onChange={(v) => updateInput("outgoings", v)} prefix="$" />
              <CalcSlider label="LVR" value={calcInputs.lvr} onChange={(v) => updateInput("lvr", v)} min={0.4} max={0.8} step={0.05} format={fmtPct} />
              <CalcSlider label="Interest rate" value={calcInputs.rate} onChange={(v) => updateInput("rate", v)} min={0.04} max={0.09} step={0.0025} format={(n) => fmtPct(n, 2)} />
              <CalcSlider label="Management fee" value={calcInputs.mgmt} onChange={(v) => updateInput("mgmt", v)} min={0} max={0.1} step={0.005} format={fmtPct} />
            </div>
          </div>

          {/* Outputs */}
          <div className="lg:col-span-2">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-8" style={{ borderBottom: `1px solid ${rule}` }}>
              <Stat label="Net yield" value={fmtPct(calc.netYield)} accent={calc.netYield >= 0.06 ? good : ink} />
              <Stat label="Cash on cash" value={fmtPct(calc.cashOnCash)} accent={calc.cashOnCash >= 0.08 ? good : ink} />
              <Stat label="Debt coverage ratio" value={calc.dcr.toFixed(2) + "x"} accent={calc.dcr >= 1.5 ? good : danger} />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-8 mt-2" style={{ borderBottom: `1px solid ${rule}` }}>
              <Stat label="Total capital required" value={fmtCurrency(calc.totalCapital)} sub={`Deposit ${fmtCurrency(calc.deposit)} + costs`} />
              <Stat label="Mortgage" value={fmtCurrency(calc.mortgage)} sub={`Monthly ${fmtCurrency(calc.monthlyRepayments)}`} />
              <Stat label="Yearly net income" value={fmtCurrency(calc.yearlyNet)} sub={`Monthly ${fmtCurrency(calc.monthlyNet)}`} />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-x-8 mt-2">
              <Stat label="Stamp duty" value={fmtCurrency(calc.stamp)} sub="QLD commercial" />
              <Stat label="Buyers agent fee" value={fmtCurrency(calc.baFees)} sub="2.5% of purchase" />
              <Stat
                label="Year 1 cash flow"
                value={fmtCurrency(calc.cashFlow)}
                accent={calc.cashFlow > 0 ? good : danger}
                sub={calc.cashFlow > 0 ? "Cash flow positive" : "Cash flow negative"}
              />
            </div>
          </div>
        </div>

        {/* 10-year paydown */}
        <div className="mt-10">
          <div className="flex items-end justify-between flex-wrap gap-4 mb-4">
            <div>
              <SmallCaps style={{ color: muted }}>10-year paydown projection</SmallCaps>
              <p style={{ fontFamily: fontBody, color: muted, fontSize: "0.82rem", marginTop: 4 }}>
                Assumes 3% annual rental growth, interest paid from rent, surplus reduces remaining debt.
              </p>
            </div>
          </div>

          <div style={{ overflowX: "auto", border: `1px solid ${rule}`, background: paper }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontFamily: fontMono, fontSize: "0.85rem" }}>
              <thead>
                <tr style={{ background: cream2 }}>
                  <th style={{ padding: "10px 16px", textAlign: "left", fontFamily: fontBody, fontSize: "0.7rem", letterSpacing: "0.14em", textTransform: "uppercase", color: muted, fontWeight: 500 }}>Year</th>
                  <th style={{ padding: "10px 16px", textAlign: "right", fontFamily: fontBody, fontSize: "0.7rem", letterSpacing: "0.14em", textTransform: "uppercase", color: muted, fontWeight: 500 }}>Net rent</th>
                  <th style={{ padding: "10px 16px", textAlign: "right", fontFamily: fontBody, fontSize: "0.7rem", letterSpacing: "0.14em", textTransform: "uppercase", color: muted, fontWeight: 500 }}>Interest</th>
                  <th style={{ padding: "10px 16px", textAlign: "right", fontFamily: fontBody, fontSize: "0.7rem", letterSpacing: "0.14em", textTransform: "uppercase", color: muted, fontWeight: 500 }}>Cash flow</th>
                  <th style={{ padding: "10px 16px", textAlign: "right", fontFamily: fontBody, fontSize: "0.7rem", letterSpacing: "0.14em", textTransform: "uppercase", color: muted, fontWeight: 500 }}>Remaining debt</th>
                </tr>
              </thead>
              <tbody>
                {paydown.map((row, i) => (
                  <tr key={i} style={{ borderTop: `1px solid ${rule}` }}>
                    <td style={{ padding: "10px 16px", color: ink }}>Year {row.year}</td>
                    <td style={{ padding: "10px 16px", textAlign: "right", color: ink }}>{fmtCurrency(row.rent)}</td>
                    <td style={{ padding: "10px 16px", textAlign: "right", color: muted }}>{fmtCurrency(row.interest)}</td>
                    <td style={{ padding: "10px 16px", textAlign: "right", color: row.cashflow >= 0 ? good : danger, fontWeight: 500 }}>
                      {fmtCurrency(row.cashflow)}
                    </td>
                    <td style={{ padding: "10px 16px", textAlign: "right", color: ink }}>{fmtCurrency(row.debt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <Rule />

      {/* Area News */}
      <section className="py-10">
        <div className="grid lg:grid-cols-3 gap-10">
          <div>
            <SmallCaps style={{ color: gold }}>Section III</SmallCaps>
            <h2
              style={{
                fontFamily: fontDisplay,
                fontSize: "2rem",
                color: ink,
                lineHeight: 1.1,
                marginTop: 6,
                fontWeight: 500,
                letterSpacing: "-0.02em",
              }}
            >
              Area Intelligence
            </h2>
            <p style={{ fontFamily: fontBody, color: muted, fontSize: "0.92rem", marginTop: 12, lineHeight: 1.55 }}>
              Macro and micro indicators tracked for {property.suburb} and the surrounding catchment.
            </p>
          </div>

          <div className="lg:col-span-2 space-y-1">
            {property.news.map((n, i) => (
              <div
                key={i}
                className="flex items-start gap-5 py-5"
                style={{ borderTop: i === 0 ? `1px solid ${rule}` : "none", borderBottom: `1px solid ${rule}` }}
              >
                <div
                  style={{
                    fontFamily: fontDisplay,
                    fontStyle: "italic",
                    fontSize: "1.4rem",
                    color: gold,
                    minWidth: 36,
                    fontWeight: 500,
                  }}
                >
                  {String(i + 1).padStart(2, "0")}
                </div>
                <div className="flex-1">
                  <div
                    style={{
                      fontFamily: fontDisplay,
                      fontSize: "1.1rem",
                      color: ink,
                      lineHeight: 1.3,
                      fontWeight: 500,
                    }}
                  >
                    {n.title}
                  </div>
                  <div className="flex items-center gap-3 mt-2" style={{ fontFamily: fontBody, fontSize: "0.78rem", color: muted }}>
                    <Newspaper size={12} strokeWidth={1.5} />
                    {n.source}
                    <span>&middot;</span>
                    {n.date}
                  </div>
                </div>
                <ArrowUpRight size={16} strokeWidth={1.5} style={{ color: muted, marginTop: 4 }} />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

const CalcInput = ({ label, value, onChange, prefix }) => (
  <div>
    <div style={{ fontFamily: fontBody, fontSize: "0.78rem", color: muted, marginBottom: 4 }}>{label}</div>
    <div className="flex items-center" style={{ background: cream, border: `1px solid ${rule}` }}>
      {prefix && <span style={{ fontFamily: fontMono, color: muted, padding: "8px 0 8px 12px", fontSize: "0.85rem" }}>{prefix}</span>}
      <input
        type="number"
        value={Math.round(value)}
        onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
        style={{
          fontFamily: fontMono,
          fontSize: "0.95rem",
          color: ink,
          background: "transparent",
          padding: "8px 12px",
          width: "100%",
          border: "none",
          outline: "none",
        }}
      />
    </div>
  </div>
);

const CalcSlider = ({ label, value, onChange, min, max, step, format }) => (
  <div>
    <div className="flex items-baseline justify-between" style={{ marginBottom: 6 }}>
      <span style={{ fontFamily: fontBody, fontSize: "0.78rem", color: muted }}>{label}</span>
      <span style={{ fontFamily: fontMono, fontSize: "0.85rem", color: ink, fontWeight: 500 }}>{format(value)}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      style={{ width: "100%", accentColor: gold }}
    />
  </div>
);

/* ============================================================
   TOP NAVIGATION
   ============================================================ */
const TopNav = ({ view, pendingCount, onChange }) => {
  const tabs = [
    { id: "picks", label: "VIP Picks", icon: Layers },
    { id: "approve", label: "Approve Listings", icon: Brain, badge: pendingCount },
  ];
  return (
    <div style={{ borderBottom: `1px solid ${rule}`, background: paper }}>
      <div className="max-w-7xl mx-auto px-6 lg:px-10">
        <div className="flex items-center gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = view === tab.id || (view === "detail" && tab.id === "picks");
            return (
              <button
                key={tab.id}
                onClick={() => onChange(tab.id)}
                className="inline-flex items-center gap-2 relative"
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.85rem",
                  fontWeight: 500,
                  padding: "14px 18px",
                  color: active ? ink : muted,
                  borderBottom: active ? `2px solid ${gold}` : "2px solid transparent",
                  marginBottom: -1,
                  letterSpacing: "0.02em",
                }}
              >
                <Icon size={14} strokeWidth={1.5} />
                {tab.label}
                {tab.badge > 0 && (
                  <span
                    style={{
                      fontFamily: fontMono,
                      fontSize: "0.65rem",
                      background: gold,
                      color: cream,
                      padding: "2px 6px",
                      borderRadius: 10,
                      marginLeft: 4,
                      fontWeight: 600,
                    }}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ============================================================
   APPROVE LISTINGS VIEW
   ============================================================ */
const ApproveListings = ({ listings, pastDecisions, patterns, onDecide }) => {
  const [expandedId, setExpandedId] = useState(null);
  const [reasonText, setReasonText] = useState("");
  const [filter, setFilter] = useState("pending");

  const pending = listings.filter((l) => l.status === "pending");
  const approved = listings.filter((l) => l.status === "approved");
  const rejected = listings.filter((l) => l.status === "rejected");

  const visible =
    filter === "pending" ? pending : filter === "approved" ? approved : filter === "rejected" ? rejected : listings;

  const handleExpand = (id) => {
    if (expandedId === id) {
      setExpandedId(null);
      setReasonText("");
    } else {
      setExpandedId(id);
      setReasonText("");
    }
  };

  const handleDecide = (id, decision) => {
    if (!reasonText.trim()) {
      alert("Please add a reason so the AI can learn from your decision.");
      return;
    }
    onDecide(id, decision, reasonText.trim());
    setExpandedId(null);
    setReasonText("");
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8">
      {/* Heading */}
      <div className="flex items-end justify-between flex-wrap gap-4 mb-6">
        <div>
          <SmallCaps style={{ color: gold }}>Daily Intake</SmallCaps>
          <h1
            style={{
              fontFamily: fontDisplay,
              fontSize: "3rem",
              color: ink,
              lineHeight: 1.05,
              letterSpacing: "-0.025em",
              marginTop: 6,
              fontWeight: 500,
            }}
          >
            Approve Listings
          </h1>
          <p
            style={{
              fontFamily: fontDisplay,
              fontStyle: "italic",
              color: muted,
              fontSize: "1.05rem",
              marginTop: 6,
              maxWidth: "44rem",
            }}
          >
            New commercial listings scraped overnight from RealCommercial and CommercialRealEstate, pre-scored against your historical decisions.
          </p>
        </div>

        <div className="flex items-center gap-3" style={{ fontFamily: fontMono, fontSize: "0.78rem", color: muted }}>
          <Clock size={14} strokeWidth={1.5} />
          Last scan: today, 03:14 AEST
        </div>
      </div>

      <Rule style={{ marginBottom: 24 }} />

      {/* Stat strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-x-8 mb-8" style={{ borderBottom: `1px solid ${rule}` }}>
        <Stat label="Pending review" value={pending.length} accent={pending.length > 0 ? gold : ink} sub="found in last 72 hours" />
        <Stat label="Approved this week" value={approved.length + 3} sub="moved to VIP queue" />
        <Stat label="Rejected this week" value={rejected.length + 5} sub="filed with reasons" />
        <Stat label="AI confidence" value={fmtPct(patterns.aiConfidence, 0)} sub={`across ${patterns.totalDecisions} decisions`} accent={good} />
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Main listing column */}
        <div className="lg:col-span-2">
          {/* Filter pills */}
          <div className="flex items-center gap-2 mb-4">
            <SmallCaps style={{ color: muted, marginRight: 6 }}>View</SmallCaps>
            {[
              { id: "pending", label: "Pending", count: pending.length },
              { id: "approved", label: "Approved", count: approved.length },
              { id: "rejected", label: "Rejected", count: rejected.length },
            ].map((opt) => (
              <button
                key={opt.id}
                onClick={() => setFilter(opt.id)}
                style={{
                  fontFamily: fontBody,
                  fontSize: "0.78rem",
                  padding: "5px 12px",
                  border: `1px solid ${filter === opt.id ? ink : rule}`,
                  background: filter === opt.id ? ink : "transparent",
                  color: filter === opt.id ? cream : ink,
                }}
              >
                {opt.label} {opt.count > 0 && <span style={{ opacity: 0.6, marginLeft: 4 }}>{opt.count}</span>}
              </button>
            ))}
          </div>

          {/* Listings */}
          <div style={{ background: paper, border: `1px solid ${rule}` }}>
            {visible.length === 0 && (
              <div style={{ padding: "60px 20px", textAlign: "center", color: muted, fontFamily: fontDisplay, fontStyle: "italic" }}>
                No listings in this view.
              </div>
            )}

            {visible.map((listing, idx) => {
              const isExpanded = expandedId === listing.id;
              const isDecided = listing.status !== "pending";
              const verdictColor =
                listing.aiPreliminary.verdict === "Likely fit"
                  ? good
                  : listing.aiPreliminary.verdict === "Borderline"
                  ? gold
                  : danger;
              return (
                <div
                  key={listing.id}
                  style={{
                    borderBottom: idx === visible.length - 1 ? "none" : `1px solid ${rule}`,
                  }}
                >
                  <button
                    onClick={() => handleExpand(listing.id)}
                    className="w-full text-left cursor-pointer"
                    style={{ padding: "20px", background: isExpanded ? cream : paper, transition: "background 0.15s", border: "none", display: "block" }}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="flex items-center gap-2 mb-1.5" style={{ fontFamily: fontBody, fontSize: "0.72rem", color: muted }}>
                          <span
                            style={{
                              fontFamily: fontBody,
                              fontSize: "0.65rem",
                              padding: "2px 6px",
                              border: `1px solid ${rule}`,
                              color: muted,
                              letterSpacing: "0.1em",
                              textTransform: "uppercase",
                            }}
                          >
                            {listing.source}
                          </span>
                          <span>&middot;</span>
                          <Clock size={11} strokeWidth={1.5} />
                          Found {listing.foundAt}
                          {isDecided && (
                            <>
                              <span>&middot;</span>
                              <span style={{ color: listing.status === "approved" ? good : danger, fontWeight: 500 }}>
                                {listing.status === "approved" ? "Approved" : "Rejected"} by you
                              </span>
                            </>
                          )}
                        </div>
                        <div style={{ fontFamily: fontDisplay, fontSize: "1.2rem", color: ink, fontWeight: 500, lineHeight: 1.25 }}>
                          {listing.suburb}, {listing.region} <span style={{ color: muted, fontWeight: 400, fontSize: "0.95rem" }}>&middot; {listing.type}</span>
                        </div>
                        <div style={{ fontFamily: fontBody, fontSize: "0.82rem", color: muted, marginTop: 2 }}>
                          {listing.address}
                        </div>
                      </div>

                      <div className="flex items-center gap-5">
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontFamily: fontMono, fontSize: "1.05rem", color: ink, fontWeight: 500 }}>
                            {fmtCurrency(listing.price)}
                          </div>
                          <div style={{ fontFamily: fontMono, fontSize: "0.85rem", color: listing.yield >= 0.06 ? good : muted, marginTop: 2 }}>
                            {fmtPct(listing.yield)} yield
                          </div>
                        </div>
                        <div style={{ minWidth: 110, textAlign: "right" }}>
                          <SmallCaps style={{ color: muted }}>AI read</SmallCaps>
                          <div style={{ fontFamily: fontBody, fontSize: "0.82rem", color: verdictColor, fontWeight: 500, marginTop: 2 }}>
                            {listing.aiPreliminary.verdict}
                          </div>
                          <div style={{ fontFamily: fontMono, fontSize: "0.75rem", color: muted, marginTop: 2 }}>
                            {listing.aiPreliminary.score.toFixed(1)} / 5.0
                          </div>
                        </div>
                        <ChevronRight
                          size={18}
                          strokeWidth={1.5}
                          style={{
                            color: muted,
                            transform: isExpanded ? "rotate(90deg)" : "none",
                            transition: "transform 0.15s",
                            flexShrink: 0,
                          }}
                        />
                      </div>
                    </div>
                  </button>

                  {/* Expanded panel */}
                  {isExpanded && (
                    <div style={{ padding: "0 20px 24px", background: cream, borderTop: `1px solid ${rule}` }}>
                      <div className="grid md:grid-cols-2 gap-6 pt-6">
                        <div>
                          <SmallCaps style={{ color: muted }}>Description</SmallCaps>
                          <p
                            style={{
                              fontFamily: fontBody,
                              fontSize: "0.9rem",
                              color: ink,
                              lineHeight: 1.55,
                              marginTop: 8,
                            }}
                          >
                            {listing.description}
                          </p>
                          <div className="grid grid-cols-3 gap-x-4 mt-5" style={{ borderTop: `1px solid ${rule}`, paddingTop: 16 }}>
                            <div>
                              <div style={{ fontFamily: fontBody, fontSize: "0.68rem", color: muted, textTransform: "uppercase", letterSpacing: "0.12em" }}>NLA</div>
                              <div style={{ fontFamily: fontMono, fontSize: "0.95rem", color: ink, marginTop: 2 }}>{fmt0(listing.nla)} m&sup2;</div>
                            </div>
                            <div>
                              <div style={{ fontFamily: fontBody, fontSize: "0.68rem", color: muted, textTransform: "uppercase", letterSpacing: "0.12em" }}>Income</div>
                              <div style={{ fontFamily: fontMono, fontSize: "0.95rem", color: ink, marginTop: 2 }}>
                                {fmtCurrency(listing.price * listing.yield)}
                              </div>
                            </div>
                            <div>
                              <div style={{ fontFamily: fontBody, fontSize: "0.68rem", color: muted, textTransform: "uppercase", letterSpacing: "0.12em" }}>Source</div>
                              <div style={{ fontFamily: fontBody, fontSize: "0.85rem", color: ink, marginTop: 2 }}>{listing.source}</div>
                            </div>
                          </div>
                        </div>

                        <div>
                          <SmallCaps style={{ color: gold }}>AI preliminary read</SmallCaps>
                          <div className="flex items-baseline gap-3 mt-2 mb-2">
                            <span style={{ fontFamily: fontMono, fontSize: "1.8rem", color: verdictColor, fontWeight: 500, letterSpacing: "-0.02em" }}>
                              {listing.aiPreliminary.score.toFixed(1)}
                            </span>
                            <span style={{ fontFamily: fontBody, fontSize: "0.85rem", color: verdictColor, fontWeight: 500 }}>
                              {listing.aiPreliminary.verdict}
                            </span>
                          </div>
                          <p style={{ fontFamily: fontDisplay, fontStyle: "italic", fontSize: "0.95rem", color: ink2, lineHeight: 1.5 }}>
                            {listing.aiPreliminary.reasoning}
                          </p>

                          {isDecided ? (
                            <div className="mt-5 pt-5" style={{ borderTop: `1px solid ${rule}` }}>
                              <SmallCaps style={{ color: listing.status === "approved" ? good : danger }}>
                                Your decision &middot; {listing.decision?.decidedAt || "just now"}
                              </SmallCaps>
                              <p style={{ fontFamily: fontDisplay, fontStyle: "italic", fontSize: "0.95rem", color: ink, marginTop: 8, lineHeight: 1.5 }}>
                                &ldquo;{listing.decision?.reason}&rdquo;
                              </p>
                            </div>
                          ) : (
                            <div className="mt-5 pt-5" style={{ borderTop: `1px solid ${rule}` }}>
                              <SmallCaps style={{ color: muted }}>Your reasoning</SmallCaps>
                              <textarea
                                value={reasonText}
                                onChange={(e) => setReasonText(e.target.value)}
                                placeholder="Why are you approving or rejecting? The AI uses this to refine future scoring."
                                rows={3}
                                style={{
                                  width: "100%",
                                  marginTop: 8,
                                  padding: "10px 12px",
                                  border: `1px solid ${rule}`,
                                  background: paper,
                                  fontFamily: fontBody,
                                  fontSize: "0.88rem",
                                  color: ink,
                                  resize: "vertical",
                                  outline: "none",
                                }}
                              />
                              <div className="flex gap-2 mt-3">
                                <button
                                  onClick={() => handleDecide(listing.id, "approved")}
                                  className="inline-flex items-center gap-2 flex-1 justify-center"
                                  style={{
                                    background: good,
                                    color: cream,
                                    padding: "10px 16px",
                                    fontFamily: fontBody,
                                    fontSize: "0.85rem",
                                    fontWeight: 500,
                                    border: "none",
                                    cursor: "pointer",
                                  }}
                                >
                                  <ThumbsUp size={14} strokeWidth={1.5} />
                                  Approve to VIP
                                </button>
                                <button
                                  onClick={() => handleDecide(listing.id, "rejected")}
                                  className="inline-flex items-center gap-2 flex-1 justify-center"
                                  style={{
                                    background: "transparent",
                                    color: danger,
                                    padding: "10px 16px",
                                    fontFamily: fontBody,
                                    fontSize: "0.85rem",
                                    fontWeight: 500,
                                    border: `1px solid ${danger}`,
                                    cursor: "pointer",
                                  }}
                                >
                                  <ThumbsDown size={14} strokeWidth={1.5} />
                                  Reject
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right rail — learned patterns */}
        <div>
          <div style={{ background: ink, color: cream, padding: "26px 24px" }}>
            <div className="flex items-center gap-2">
              <Brain size={15} strokeWidth={1.5} style={{ color: goldLight }} />
              <SmallCaps style={{ color: goldLight }}>What the AI has learned</SmallCaps>
            </div>
            <div style={{ fontFamily: fontDisplay, fontSize: "1.05rem", color: cream, marginTop: 10, lineHeight: 1.4, fontStyle: "italic" }}>
              From {patterns.totalDecisions} of your decisions, the model has identified the patterns below and applies them to every new listing it scores.
            </div>

            <div className="mt-6">
              <SmallCaps style={{ color: goldLight }}>You consistently approve</SmallCaps>
              <ul className="mt-3 space-y-2.5">
                {patterns.approveSignals.map((s, i) => (
                  <li key={i} className="flex gap-2" style={{ fontFamily: fontBody, fontSize: "0.82rem", lineHeight: 1.45, color: cream }}>
                    <Check size={13} strokeWidth={2} style={{ color: goldLight, marginTop: 3, flexShrink: 0 }} />
                    {s}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6">
              <SmallCaps style={{ color: goldLight }}>You consistently reject</SmallCaps>
              <ul className="mt-3 space-y-2.5">
                {patterns.rejectSignals.map((s, i) => (
                  <li key={i} className="flex gap-2" style={{ fontFamily: fontBody, fontSize: "0.82rem", lineHeight: 1.45, color: cream, opacity: 0.85 }}>
                    <X size={13} strokeWidth={2} style={{ color: goldLight, marginTop: 3, flexShrink: 0, opacity: 0.7 }} />
                    {s}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 pt-5" style={{ borderTop: `1px solid ${ink2}` }}>
              <div className="flex items-baseline justify-between">
                <SmallCaps style={{ color: goldLight }}>AI Confidence</SmallCaps>
                <span style={{ fontFamily: fontMono, fontSize: "1.1rem", color: cream }}>{fmtPct(patterns.aiConfidence, 0)}</span>
              </div>
              <div style={{ height: 4, background: ink2, marginTop: 8, position: "relative" }}>
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    height: "100%",
                    width: `${patterns.aiConfidence * 100}%`,
                    background: gold,
                  }}
                />
              </div>
              <p style={{ fontFamily: fontBody, fontSize: "0.72rem", color: cream, opacity: 0.65, marginTop: 8, fontStyle: "italic", lineHeight: 1.4 }}>
                Above 85% the AI can begin auto-filtering obvious rejections from your queue.
              </p>
            </div>
          </div>

          {/* Recent decisions */}
          <div className="mt-6">
            <SmallCaps style={{ color: muted }}>Recent decisions log</SmallCaps>
            <div className="mt-3 space-y-3">
              {pastDecisions.map((d, i) => (
                <div key={i} style={{ paddingBottom: 12, borderBottom: i === pastDecisions.length - 1 ? "none" : `1px solid ${rule}` }}>
                  <div className="flex items-center justify-between gap-3">
                    <div style={{ fontFamily: fontDisplay, fontSize: "0.95rem", color: ink, fontWeight: 500 }}>
                      {d.suburb}
                      <span style={{ color: muted, fontWeight: 400, fontSize: "0.78rem", marginLeft: 6, fontStyle: "italic" }}>
                        {d.type}
                      </span>
                    </div>
                    <span
                      style={{
                        fontFamily: fontBody,
                        fontSize: "0.65rem",
                        textTransform: "uppercase",
                        letterSpacing: "0.12em",
                        padding: "2px 8px",
                        color: d.decision === "approved" ? good : danger,
                        border: `1px solid ${d.decision === "approved" ? good : danger}`,
                        fontWeight: 600,
                      }}
                    >
                      {d.decision}
                    </span>
                  </div>
                  <div style={{ fontFamily: fontMono, fontSize: "0.75rem", color: muted, marginTop: 4 }}>
                    {fmtCurrency(d.price)} &middot; {fmtPct(d.yield)} &middot; {d.decidedAt}
                  </div>
                  <p style={{ fontFamily: fontDisplay, fontStyle: "italic", fontSize: "0.82rem", color: ink2, marginTop: 6, lineHeight: 1.5 }}>
                    &ldquo;{d.reason}&rdquo;
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================
   APP
   ============================================================ */
export default function App() {
  const [view, setView] = useState("picks");
  const [selectedCode, setSelectedCode] = useState(null);
  const [properties, setProperties] = useState(PROPERTIES);
  const [incomingListings, setIncomingListings] = useState(INCOMING_LISTINGS);
  const [pastDecisions, setPastDecisions] = useState(PAST_DECISIONS);
  const [scanning, setScanning] = useState(false);

  const today = new Date().toLocaleDateString("en-AU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const selected = properties.find((p) => p.code === selectedCode);
  const pendingCount = incomingListings.filter((l) => l.status === "pending").length;

  const handleSelect = (code) => {
    setSelectedCode(code);
    setView("detail");
    window.scrollTo(0, 0);
  };

  const handleBack = () => {
    setView("picks");
    setSelectedCode(null);
    window.scrollTo(0, 0);
  };

  const handleToggleConfirm = (code) => {
    setProperties((prev) => prev.map((p) => (p.code === code ? { ...p, confirmed: !p.confirmed } : p)));
  };

  const handleScan = () => {
    setScanning(true);
    setTimeout(() => setScanning(false), 4200);
  };

  const handleNavChange = (next) => {
    setView(next);
    setSelectedCode(null);
    window.scrollTo(0, 0);
  };

  const handleDecide = (id, decision, reason) => {
    const decidedAt = "just now";
    setIncomingListings((prev) =>
      prev.map((l) =>
        l.id === id
          ? {
              ...l,
              status: decision,
              decision: { reason, decidedAt, decision },
            }
          : l
      )
    );
    const listing = incomingListings.find((l) => l.id === id);
    if (listing) {
      setPastDecisions((prev) => [
        {
          id: listing.id,
          suburb: listing.suburb,
          type: listing.type,
          price: listing.price,
          yield: listing.yield,
          decision,
          decidedAt,
          reason,
        },
        ...prev,
      ].slice(0, 6));
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: cream, fontFamily: fontBody, color: ink }}>
      <Masthead today={today} />
      <TopNav view={view} pendingCount={pendingCount} onChange={handleNavChange} />

      {view === "picks" && (
        <Dashboard
          properties={properties}
          onSelect={handleSelect}
          onToggleConfirm={handleToggleConfirm}
          onScan={handleScan}
        />
      )}

      {view === "approve" && (
        <ApproveListings
          listings={incomingListings}
          pastDecisions={pastDecisions}
          patterns={LEARNED_PATTERNS}
          onDecide={handleDecide}
        />
      )}

      {view === "detail" && selected && (
        <PropertyDetail property={selected} onBack={handleBack} onToggleConfirm={handleToggleConfirm} />
      )}

      {/* Scanning toast */}
      {scanning && (
        <div
          className="fixed inset-x-0 bottom-8 mx-auto max-w-md px-6"
          style={{ zIndex: 50 }}
        >
          <div
            style={{
              background: ink,
              color: cream,
              padding: "16px 22px",
              border: `1px solid ${gold}`,
              boxShadow: "0 20px 40px rgba(10, 22, 40, 0.25)",
            }}
          >
            <div className="flex items-center gap-3">
              <div
                style={{
                  width: 8,
                  height: 8,
                  background: gold,
                  borderRadius: "50%",
                  animation: "pulse 1.2s infinite",
                }}
              />
              <SmallCaps style={{ color: goldLight }}>Scanning RealCommercial &amp; CommercialRealEstate.com.au</SmallCaps>
            </div>
            <div style={{ fontFamily: fontDisplay, fontSize: "1rem", marginTop: 6, fontStyle: "italic", lineHeight: 1.4 }}>
              AI agent reviewing 1,247 active listings against your criteria...
            </div>
          </div>
          <style>{`@keyframes pulse { 0%, 100% { opacity: 1 } 50% { opacity: 0.3 } }`}</style>
        </div>
      )}

      {/* Footer */}
      <footer
        style={{ borderTop: `1px solid ${rule}`, background: paper, marginTop: 60 }}
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-8 flex items-center justify-between flex-wrap gap-4">
          <div style={{ fontFamily: fontDisplay, fontSize: "1rem", color: ink, fontWeight: 500 }}>
            Revolve <span style={{ fontStyle: "italic", color: gold }}>Commercial</span>
          </div>
          <div style={{ fontFamily: fontBody, fontSize: "0.78rem", color: muted, fontStyle: "italic" }}>
            Prototype &middot; Demo data only &middot; Not investment advice
          </div>
        </div>
      </footer>
    </div>
  );
}
