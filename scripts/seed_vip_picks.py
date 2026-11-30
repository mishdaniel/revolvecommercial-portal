#!/usr/bin/env python3
"""
Seed the six initial dummy VIP picks into the live `properties` table (the
April 2026 VIP list). Mirrors supabase/seed.sql. Idempotent: upserts on the
unique internal_code, so re-running just refreshes the rows.

These are example/starter picks — real properties enter VIP Picks by being
approved in the Approve queue (incoming_listings → approve → properties).

Usage:
  set -a; . ./.env.local; set +a
  python3 scripts/seed_vip_picks.py
"""
import os, json, urllib.request, urllib.error

PROPS = [
    {
        "internal_code": "A3109",
        "address": "Lot 3, 1650 Anzac Avenue, North Lakes QLD 4509",
        "suburb": "North Lakes", "state": "QLD",
        "price": 1545517, "yield": 0.06, "income": 92731, "nla": 286,
        "asset_class": "Shops & Retail",
        "summary": "Fully leased North Lakes investment anchored by national brands with high Anzac Avenue exposure.",
        "im_url": "https://www.realcommercial.com.au/for-sale/property-lot-3-1650-anzac-avenue-north-lakes-qld-4509-504990656",
        "ai_score": 4.2, "ai_verdict": "Strong Buy",
        "ai_factors": {"yield": 4.0, "tenant": 4.5, "location": 4.5, "lease": 4.0, "risk": 4.0},
        "ai_strengths": ["National brand anchor tenants reduce vacancy risk", "Anzac Avenue exposure c.30,000+ vehicles/day", "Sub-$2M entry point", "North Lakes growth corridor"],
        "ai_risks": ["6.0% yield at market not above", "WALE not stated — verify", "Strata costs to confirm"],
        "ai_negotiation": "Anchor on the NO IM disclosure and request full lease schedule. Likely 3-5% room if WALE under 5 years.",
        "ai_questions": ["What is the WALE across all tenancies?", "Net or gross leases?", "Historical vacancy over 5 years?", "Sinking fund balance?"],
        "confirmed": True, "in_vip_list": True, "vip_list_month": "2026-04",
    },
    {
        "internal_code": "A3115",
        "address": "800 Zillmere Road, Aspley QLD 4034",
        "suburb": "Aspley", "state": "QLD",
        "price": 3500000, "yield": 0.0551, "income": 192820, "nla": 814,
        "asset_class": "Offices • Showrooms • Land",
        "summary": "Prime Aspley asset, 814sqm on 1,866sqm land, dual-road frontage, development upside.",
        "im_url": "https://www.realcommercial.com.au/for-sale/property-800-zillmere-road-aspley-qld-4034-505049020",
        "ai_score": 4.5, "ai_verdict": "Strong Buy",
        "ai_factors": {"yield": 3.5, "tenant": 4.0, "location": 5.0, "lease": 4.0, "risk": 4.5},
        "ai_strengths": ["Dual-road frontage with development upside", "35 onsite car parks", "Aspley tightly held", "Solar in place"],
        "ai_risks": ["5.51% below 6% benchmark", "Upside requires DA verification", "Single-tenant concentration risk"],
        "ai_negotiation": "Negotiate on yield. Push for vendor rebate or price cut toward 6%. Land value provides downside protection.",
        "ai_questions": ["Town planner feasibility on upside?", "Current zoning and amendments?", "Lease structure and options?", "Outstanding infrastructure charges?"],
        "confirmed": False, "in_vip_list": True, "vip_list_month": "2026-04",
    },
    {
        "internal_code": "A3108",
        "address": "Lot 5, 5 Gardner Close, Milton QLD 4064",
        "suburb": "Milton", "state": "QLD",
        "price": 4179933, "yield": 0.06, "income": 250796, "nla": 575,
        "asset_class": "Offices • Medical & Consulting",
        "summary": "Secure office leased to MEGT Australia Ltd, 3.5% annual increases, tenure to 2029.",
        "im_url": "https://www.realcommercial.com.au/for-sale/property-lot-5-5-gardner-close-milton-qld-4064-505079604",
        "ai_score": 4.6, "ai_verdict": "Strong Buy",
        "ai_factors": {"yield": 4.0, "tenant": 5.0, "location": 4.5, "lease": 5.0, "risk": 4.5},
        "ai_strengths": ["MEGT national tenant — strong covenant", "3.5% fixed annual increases", "Lease secure to 2029", "Milton fringe-CBD demand"],
        "ai_risks": ["Single tenant exposure", "Medical fitout limits re-letting", "Office sector headwinds"],
        "ai_negotiation": "Limited price room given covenant. Focus on settlement terms and warranties. Confirm post-2029 options at market.",
        "ai_questions": ["Option periods at market or fixed?", "Make-good clause?", "Bank guarantee in place?", "Outgoings recovery rate?"],
        "confirmed": True, "in_vip_list": True, "vip_list_month": "2026-04",
    },
    {
        "internal_code": "A3110",
        "address": "Starbucks, 187 Toombul Road, Northgate QLD 4013",
        "suburb": "Northgate", "state": "QLD",
        "price": 5946617, "yield": 0.0512, "income": 304873, "nla": 412,
        "asset_class": "Shops & Retail",
        "summary": "Rare inner-city fast food investment 9km from CBD, new 2023 construction, net lease.",
        "im_url": "https://www.realcommercial.com.au/for-sale/property-starbucks-187-toombul-road-northgate-qld-4013-505106400",
        "ai_score": 3.6, "ai_verdict": "Conditional",
        "ai_factors": {"yield": 2.5, "tenant": 5.0, "location": 4.5, "lease": 4.0, "risk": 3.0},
        "ai_strengths": ["Globally recognised brand covenant", "New 2023 construction — minimal capex", "Net lease", "9km to CBD arterial exposure"],
        "ai_risks": ["5.12% well below 6% benchmark", "Fast food discretionary cycle exposure", "Single-purpose fitout", "Brand premium paid"],
        "ai_negotiation": "Ask vendor to justify sub-6% yield. If WALE under 8 years, push hard on price. Otherwise a diversifier.",
        "ai_questions": ["WALE and options?", "Original development cost and margin?", "Corporate guarantee?", "Comparable fast food sales?"],
        "confirmed": False, "in_vip_list": True, "vip_list_month": "2026-04",
    },
    {
        "internal_code": "A3100",
        "address": "8/57 Heinemann Road, Wellcamp QLD 4350",
        "suburb": "Wellcamp", "state": "QLD",
        "price": 8505000, "yield": 0.0708, "income": 602375, "nla": 2840,
        "asset_class": "Industrial • Land",
        "summary": "Premium industrial in a growing logistics hub, national tenant, substantial landholding.",
        "im_url": "https://www.realcommercial.com.au/for-sale/property-8-57-heinemann-road-wellcamp-qld-4350-505094088",
        "ai_score": 4.7, "ai_verdict": "Top Pick",
        "ai_factors": {"yield": 5.0, "tenant": 4.5, "location": 4.5, "lease": 4.5, "risk": 5.0},
        "ai_strengths": ["7.08% well above benchmark — exceptional cash flow", "Wellcamp logistics hub for inland freight", "Substantial landholding optionality", "Heavy-duty infrastructure barrier to supply"],
        "ai_risks": ["Toowoomba industrial shallower — exit liquidity", "Single tenant concentration", "Distance from population centres"],
        "ai_negotiation": "At 7%+ this is priced to sell. Move quickly with conditional offer. Vendor likely within 2-3% of asking.",
        "ai_questions": ["Tenant covenant and parent guarantee?", "WALE and option structure?", "Environmental issues from prior use?", "Heavy vehicle access agreement?"],
        "confirmed": True, "in_vip_list": True, "vip_list_month": "2026-04",
    },
    {
        "internal_code": "A3107",
        "address": "Caltex, 164 Bennetts Road, Norman Park QLD 4170",
        "suburb": "Norman Park", "state": "QLD",
        "price": 9268817, "yield": 0.06, "income": 556129, "nla": 1240,
        "asset_class": "Shops & Retail • Industrial",
        "summary": "Inner-east convenience retail on 2,023sqm, Chevron net lease securing 73% income.",
        "im_url": "https://www.realcommercial.com.au/for-sale/property-caltex-164-bennetts-road-norman-park-qld-4170-505073512",
        "ai_score": 4.4, "ai_verdict": "Strong Buy",
        "ai_factors": {"yield": 4.0, "tenant": 5.0, "location": 5.0, "lease": 4.5, "risk": 4.0},
        "ai_strengths": ["Chevron investment-grade tenant — 73% of income", "3.5km from CBD — land value floor", "Net lease, full outgoings recovery", "2,023sqm redevelopment optionality"],
        "ai_risks": ["Service station environmentally sensitive", "EV transition 10-15yr structural risk", "27% income from secondary tenants"],
        "ai_negotiation": "Strong asset but ESG/structural risks warrant a yield premium. Push for 6.25-6.5%. Require ESA as a condition.",
        "ai_questions": ["ESA completed?", "Chevron term and market reviews?", "Secondary tenant rental structure?", "Redevelopment potential under zoning?"],
        "confirmed": False, "in_vip_list": True, "vip_list_month": "2026-04",
    },
]


def main():
    base = os.environ["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    url = f"{base}/rest/v1/properties?on_conflict=internal_code"
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=minimal",
    }
    req = urllib.request.Request(url, data=json.dumps(PROPS).encode(), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req) as resp:
            print(f"✅ upserted {len(PROPS)} VIP picks (HTTP {resp.status})")
    except urllib.error.HTTPError as e:
        print(f"ERROR: HTTP {e.code} {e.read().decode()[:500]}")
        raise


if __name__ == "__main__":
    main()
