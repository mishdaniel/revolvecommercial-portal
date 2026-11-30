import { NextResponse } from "next/server";
import { z } from "zod";
import { deleteListings } from "@/lib/data/repository";
import { getCurrentUser, isManager } from "@/lib/auth";

// Permanently delete one or more listings from the Approve queue, along with any
// property promoted from them (and that property's publications/reports). Used by
// the select-and-delete action on the Approve Listings page. Manager-only.
const schema = z.object({
  listingIds: z.array(z.string()).min(1),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isManager(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request" },
      { status: 400 },
    );
  }

  try {
    const count = await deleteListings(parsed.data.listingIds, user.id);
    return NextResponse.json({ ok: true, count });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Delete failed" },
      { status: 400 },
    );
  }
}
