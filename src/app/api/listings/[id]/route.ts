import { NextResponse } from "next/server";
import { z } from "zod";
import { updateListing } from "@/lib/data/repository";
import { getCurrentUser, isManager } from "@/lib/auth";

// Edit the user-maintained fields on an incoming listing (Approve queue
// drill-down): client name, comments and other info. `null` clears a field;
// omitting a key leaves it unchanged.
const schema = z.object({
  client_name: z.string().trim().max(200).nullable().optional(),
  comments: z.string().trim().max(5000).nullable().optional(),
  other_info: z.string().trim().max(5000).nullable().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } },
) {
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
    const listing = await updateListing(params.id, parsed.data);
    if (!listing) {
      return NextResponse.json(
        { error: "Listing not found or nothing to update" },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true, listing });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Update failed" },
      { status: 400 },
    );
  }
}
