#!/usr/bin/env python3
"""
Import properties from properties.xlsx into the Supabase incoming_listings
table. Both the A listing tab ("A00 $1 mil - $5mil") and the B listing tab
("B00 $500k - $1mil") are imported — they share an identical column layout
(header row 5). Status is imported as-is into source_status; the constrained
`status` is set to 'pending' so rows appear in the Approve queue.

Usage:
  set -a; . ./.env.local; set +a
  python3 scripts/import_properties.py --dry-run     # preview, writes nothing
  python3 scripts/import_properties.py               # upserts into Supabase
"""
import os, re, sys, json, datetime, urllib.request, urllib.error

XLSX = "properties.xlsx"
# Monthly "commercial live sale" curated picks sheet. Only this tab is read —
# "Sheet1" is a formula working copy. New file each month (see sync_from_drive.sh).
TABS = [
    ("commercial live sale", "live"),
]
HEADER_ROW = 2  # row 1 = "<MONTH> <YEAR>" title; row 2 = header; data from row 3.
SOURCE = "spreadsheet"
DRY = "--dry-run" in sys.argv

# Column indexes (1-based) from the header row.
C_PRICE, C_NETINC, C_YIELD, C_CASHFLOW = 1, 2, 3, 4
C_ASSET, C_REGION, C_OPPORTUNITIES = 5, 6, 7  # PROPERTY TYPE / REGION / OPPORTUNITIES
C_CODE, C_WEB, C_IM, C_COMMENTS = 8, 9, 10, 11


def cell(row, idx):
    v = row[idx - 1].value if idx - 1 < len(row) else None
    if v is None:
        return None
    if isinstance(v, str):
        v = v.strip()
        return v or None
    return v


def as_num(v):
    return v if isinstance(v, (int, float)) else None


def is_url(v):
    return isinstance(v, str) and v.lower().startswith("http")


def cell_url(c):
    """Resolve the best URL for a cell. The spreadsheet's "Link webpage" /
    "Link IM" columns are usually hyperlinks whose VISIBLE text is a listing
    title (e.g. "4 Maud Street, Newstead… - realcommercial"), with the real URL
    only in the hyperlink target — so reading .value alone loses the link.
    Trust the displayed value when it is itself a URL (in a few rows the
    hyperlink target was mis-pasted to a different listing); otherwise fall back
    to the hyperlink target behind the display text."""
    if c is None:
        return None
    v = c.value
    if isinstance(v, str) and v.strip().lower().startswith("http"):
        return v.strip()
    target = getattr(c.hyperlink, "target", None) if c.hyperlink is not None else None
    if isinstance(target, str) and target.lower().startswith("http"):
        return target
    return None


STATES = {"QLD", "NSW", "VIC", "SA", "WA", "TAS", "ACT", "NT"}

# Only reliable street SUFFIXES — words that almost never appear inside a suburb
# name. Ambiguous landscape words (glen, ridge, grove, green, gardens, rise,
# quay, square, row, mall, walk, loop, link) are deliberately excluded because
# suburbs are commonly named with them (Forest Glen, Park Ridge, Logan Village).
STREET_TYPES = {
    "street", "st", "road", "rd", "avenue", "ave", "av", "drive", "dr", "lane",
    "ln", "court", "ct", "parade", "pde", "highway", "hwy", "place", "pl",
    "terrace", "tce", "way", "close", "cl", "crescent", "cres", "boulevard",
    "blvd", "esplanade", "esp", "circuit", "cct",
}

# Leading words that prefix a street number, never part of the suburb.
UNIT_WORDS = {
    "unit", "lot", "shop", "suite", "level", "apartment", "apt", "villa",
    "site", "cnr", "corner", "u", "tenancy", "ten", "factory", "warehouse",
}


def _titlecase(s):
    return " ".join(w.capitalize() for w in s.split())


# Keep this heuristic in sync with suburbFromAddress() in src/lib/format.ts.
def parse_address(a):
    """Extract (suburb, state, postcode) from an AU address in either spaced
    ("5/50 Borthwick Avenue Murarrie, QLD 4172") or slug
    ("14-laurel-street-toowoomba-city-qld-4350") form. The suburb sits between
    the street suffix (or the leading unit/number run) and the state token."""
    if not a:
        return (None, None, None)
    tokens = [t for t in re.split(r"[-\s,]+", str(a).strip().lower()) if t]
    state = postcode = None
    state_i = None
    for i, t in enumerate(tokens):
        if t.upper() in STATES:
            state_i, state = i, t.upper()
            if i + 1 < len(tokens) and re.fullmatch(r"\d{4}", tokens[i + 1]):
                postcode = tokens[i + 1]
            break

    # The suburb ends at the state token, or (no state) before a trailing postcode.
    end = state_i if state_i is not None else len(tokens)
    if state_i is None and tokens and re.fullmatch(r"\d{4}", tokens[-1]):
        postcode = tokens[-1]
        end -= 1
    if end == 0:
        return (None, state, postcode)

    # Prefer the first street-type word: the street suffix sits right after the
    # street name, early in the address, while suburbs often *contain* a
    # landscape word. Everything between it and `end` is the suburb. This also
    # recovers state-less rows like "3/27 South Pine Rd Brensdale" → Brensdale.
    first_street = None
    for i in range(end):
        if tokens[i] in STREET_TYPES:
            first_street = i
            break
    if first_street is not None:
        start = first_street + 1
    elif state_i is not None:
        # No street-type word but a state anchor (e.g. "Lot 5 Logan Village QLD")
        # — drop the leading unit-word / number run; the rest is the suburb.
        start = 0
        while start < end and (
            tokens[start] in UNIT_WORDS or re.search(r"\d", tokens[start])
        ):
            start += 1
    else:
        # No street suffix and no state — can't locate the suburb reliably.
        return (None, state, postcode)

    suburb_tokens = tokens[start:end]
    suburb = _titlecase(" ".join(suburb_tokens)) if suburb_tokens else None
    return (suburb, state, postcode)


def parse_date(v):
    """Normalise the sheet DATE cell to an ISO date string for the
    `listing_date` (date) column. The column is usually free text combining an
    initials prefix (MD / TS — purpose unclear per the meeting) and a day-first
    date, e.g. "TS.18.06.26." or "MD 16.06.26" → 2026-06-18 / 2026-06-16.
    Unparseable cells return None (the raw text is still kept in raw_payload)."""
    if isinstance(v, datetime.datetime):
        return v.date().isoformat()
    if isinstance(v, datetime.date):
        return v.isoformat()
    if isinstance(v, str):
        m = re.search(r"(\d{1,2})[.\-/ ](\d{1,2})[.\-/ ](\d{2,4})", v)
        if m:
            d, mo, y = (int(x) for x in m.groups())
            if y < 100:
                y += 2000
            try:
                return datetime.date(y, mo, d).isoformat()
            except ValueError:
                return None
    return None



MONTH_NAMES = ["january","february","march","april","may","june","july",
               "august","september","october","november","december"]


def parse_sheet_month(ws):
    """Derive 'YYYY-MM' from the sheet's '<MONTH> <YEAR>' title (row 1/2)."""
    for r in range(1, 3):
        for c in range(1, 13):
            v = ws.cell(row=r, column=c).value
            if not isinstance(v, str):
                continue
            m = re.search(r"([A-Za-z]{3,})\s+(\d{4})", v.strip())
            if not m:
                continue
            name = m.group(1).lower()
            if name not in MONTH_NAMES:
                continue
            return f"{m.group(2)}-{MONTH_NAMES.index(name) + 1:02d}"
    return None

def build_records():
    import openpyxl
    # NOT read_only: openpyxl only loads cell.hyperlink targets in normal mode,
    # and the webpage/IM URLs live in those targets (see cell_url).
    wb = openpyxl.load_workbook(XLSX, data_only=True)
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    month = parse_sheet_month(wb[TABS[0][0]])
    seen_urls = set()
    records, skipped = [], 0

    # Both the A and B tabs share the same column layout, so the same row parser
    # handles them; `prefix` only distinguishes the synthetic source_url namespace.
    for tab, prefix in TABS:
        ws = wb[tab]
        for row in ws.iter_rows(min_row=HEADER_ROW + 1):
            code = cell(row, C_CODE)
            price_raw = as_num(cell(row, C_PRICE))
            # A real pick has a code and a price. Skips the title row and the
            # stray "FOR MORE INFORMATION" row, which carry neither.
            if not code or price_raw is None:
                skipped += 1
                continue

            # No street address on this sheet — REGION gives the state directly.
            state = cell(row, C_REGION)

            web_cell = row[C_WEB - 1] if C_WEB - 1 < len(row) else None
            im_cell = row[C_IM - 1] if C_IM - 1 < len(row) else None
            web_url = cell_url(web_cell)  # the actual property listing link
            im_url = cell_url(im_cell)
            im_text = cell(row, C_IM)
            # IM column is free text ("NO IM", "IM FOR A3345…"), occasionally a
            # URL. Keep a real URL as im_url; keep a meaningful note in other_info.
            other_info = (str(im_text) if (not im_url and im_text is not None
                          and str(im_text).strip().upper() != "NO IM") else None)

            # Stable, unique source_url for idempotent re-imports.
            url = web_url or None
            synthetic = f"spreadsheet://{prefix}/{code}"
            if not url or url in seen_urls:
                url = synthetic
            if url in seen_urls:  # duplicate code → keep unique
                url = f"{synthetic}#{len(records)}"
            seen_urls.add(url)

            comments = cell(row, C_COMMENTS)
            opportunities = cell(row, C_OPPORTUNITIES)
            net_income = as_num(cell(row, C_NETINC))
            price = int(price_raw)
            # CASHFLOW is given on this sheet; fall back to the estimate
            # (net income − price × 65% LVR × 6.6%) if a row leaves it blank.
            cashflow_raw = as_num(cell(row, C_CASHFLOW))
            cashflow = (round(cashflow_raw) if cashflow_raw is not None
                        else round((net_income or 0) - price * 0.65 * 0.066))

            records.append({
                "source_url": url,
                "source_ref": str(code),
                "code": str(code),
                "listing_date": None,
                "client_name": None,
                "comments": str(comments) if comments is not None else None,
                "other_info": other_info,
                "opportunities": str(opportunities) if opportunities is not None else None,
                "property_type": cell(row, C_ASSET),
                "address": None,
                "suburb": None,
                "state": str(state) if state is not None else None,
                "price": price,
                "is_poa": False,
                "stated_yield": as_num(cell(row, C_YIELD)),
                "nla": None,
                "web_url": web_url,
                "net_income": net_income,
                "cashflow": cashflow,
                "im_url": im_url,
                "listing_month": month,
                # NOTE: `status` is intentionally NOT sent. On a fresh insert the DB
                # default ('pending') applies; on re-import (merge-duplicates) the
                # existing status is preserved, so re-syncing never undoes a
                # decision already made in the app.
                "source_status": None,
            })
    return records, skipped


def preserve_existing(records):
    """Don't clobber Property Type (asset_class) / Opportunities (description)
    with an EMPTY sheet cell: read the current values and keep them where the
    incoming sheet cell is empty. A non-empty sheet value still overwrites. Keeps
    the manually-populated "Picks of the Month" values (and admin edits) alive
    until the master sheet's OPPORTUNITIES / asset-class columns are filled.
    Mirrors the same logic in src/lib/sheet/import_listings.ts."""
    base = os.environ["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    existing = {}
    offset = 0
    while True:
        u = (f"{base}/rest/v1/incoming_listings"
             f"?select=source_url,property_type,opportunities&limit=1000&offset={offset}")
        req = urllib.request.Request(u, headers={"apikey": key, "Authorization": f"Bearer {key}"})
        with urllib.request.urlopen(req) as resp:
            rows = json.loads(resp.read().decode())
        for r in rows:
            existing[r["source_url"]] = (r.get("property_type"), r.get("opportunities"))
        if len(rows) < 1000:
            break
        offset += 1000
    for r in records:
        ex = existing.get(r["source_url"])
        if not ex:
            continue
        if not r.get("property_type") and ex[0]:
            r["property_type"] = ex[0]
        if not r.get("opportunities") and ex[1]:
            r["opportunities"] = ex[1]


def upsert(records):
    base = os.environ["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
    key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
    url = f"{base}/rest/v1/incoming_listings?on_conflict=source_url"
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=minimal",
    }
    total = 0
    for i in range(0, len(records), 500):
        chunk = records[i:i + 500]
        req = urllib.request.Request(
            url, data=json.dumps(chunk, default=str).encode(), headers=headers, method="POST"
        )
        try:
            with urllib.request.urlopen(req) as resp:
                total += len(chunk)
                print(f"  upserted {total}/{len(records)} (HTTP {resp.status})")
        except urllib.error.HTTPError as e:
            print(f"  ERROR on chunk {i}-{i+len(chunk)}: HTTP {e.code} {e.read().decode()[:400]}")
            raise
    return total


def main():
    records, skipped = build_records()
    print(f"Parsed {len(records)} records ({skipped} non-data rows skipped).")
    from collections import Counter
    dist = Counter((r["source_status"] or "(blank)") for r in records)
    print("source_status distribution:")
    for s, n in dist.most_common():
        print(f"  {s:<18} {n}")
    print("\nfirst 3 mapped records:")
    for r in records[:3]:
        print("  " + json.dumps({k: r[k] for k in
              ["code", "state", "price", "stated_yield", "cashflow",
               "property_type", "web_url", "source_url"]}, default=str))

    if DRY:
        print("\n[dry-run] nothing written. Re-run without --dry-run to upsert.")
        return
    print("\nPreserving existing Property Type / Opportunities where sheet is empty…")
    preserve_existing(records)
    print(f"Upserting {len(records)} rows into incoming_listings…")
    n = upsert(records)
    print(f"\n✅ done — {n} rows upserted")


if __name__ == "__main__":
    main()
