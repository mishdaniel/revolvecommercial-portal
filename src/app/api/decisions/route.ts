import { NextResponse } from "next/server";
import { z } from "zod";
import { decideOnListing, bulkDecide } from "@/lib/data/repository";
import { getCurrentUser, isManager } from "@/lib/auth";

const schema = z.object({
  listingIds: z.array(z.string()).min(1),
  decision: z.enum(["approved", "rejected"]),
  // Reason is optional now (approval is one-click — meeting 2026-10-20); the
  // repository fills a default so the decision-history row is never blank.
  reason: z.string().trim().max(5000).optional(),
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

  const { listingIds, decision, reason } = parsed.data;
  try {
    if (listingIds.length === 1) {
      await decideOnListing(listingIds[0], decision, reason, user.id);
    } else {
      await bulkDecide(listingIds, decision, reason, user.id);
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Decision failed" },
      { status: 400 },
    );
  }

  return NextResponse.json({ ok: true, count: listingIds.length });
}
