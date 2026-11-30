import { NextResponse } from "next/server";
import { getCurrentUser, isManager } from "@/lib/auth";
import { updateProperty } from "@/lib/data/repository";

/**
 * Edit a property's member-facing editorial fields — the Opportunity blurb
 * (`summary`) and asset type. Manager-only. These aren't in the master sheet,
 * so admins fill them in after approval; they show on the VIP list.
 */
export async function PATCH(
  req: Request,
  { params }: { params: { code: string } },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isManager(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    summary?: string | null;
    asset_class?: string | null;
  } | null;
  if (!body) return NextResponse.json({ error: "Invalid body" }, { status: 400 });

  const norm = (s?: string | null) =>
    s === undefined ? undefined : s && s.trim() ? s.trim() : null;

  const updated = await updateProperty(params.code, {
    summary: norm(body.summary),
    asset_class: norm(body.asset_class),
  });
  if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ok: true, property: updated });
}
