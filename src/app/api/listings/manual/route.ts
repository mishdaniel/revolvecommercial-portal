import { NextResponse } from "next/server";
import { getCurrentUser, isManager } from "@/lib/auth";
import { addManualListing } from "@/lib/data/repository";

/**
 * Add a listing manually (admin) — now the only intake path. Manager-only.
 * The listing is APPROVED automatically and promoted into the VIP pool for the
 * chosen month. Numeric fields arrive as strings from the form; yield is entered
 * as a percentage and stored as decimal.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isManager(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const num = (v: unknown) => {
    const n = typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) ? n : null;
  };

  const code = str(body.code);
  const address = str(body.address);
  const price = num(body.price);
  // Require at least something identifying so we don't create empty rows.
  if (!code && !address && price == null) {
    return NextResponse.json(
      { error: "Enter at least a code, an address, or a price." },
      { status: 400 },
    );
  }

  const yieldPct = num(body.yield_pct);
  // Month the property belongs to ('YYYY-MM'); defaults to the current month.
  const monthRaw = str(body.listing_month);
  const listing_month = monthRaw && /^\d{4}-\d{2}$/.test(monthRaw) ? monthRaw : null;

  try {
    const listing = await addManualListing(
      {
        code,
        address,
        suburb: str(body.suburb),
        state: str(body.state),
        price,
        stated_yield: yieldPct != null ? yieldPct / 100 : null,
        net_income: num(body.net_income),
        asset_class: str(body.asset_class),
        source_status: str(body.source_status),
        web_url: str(body.web_url),
        im_url: str(body.im_url),
        client_name: str(body.client_name),
        opportunities: str(body.opportunities),
        listing_month,
      },
      user.id,
    );
    return NextResponse.json({ ok: true, listing });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Could not add the listing.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
