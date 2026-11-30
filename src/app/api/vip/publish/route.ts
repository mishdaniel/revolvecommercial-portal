import { NextResponse } from "next/server";
import { getCurrentUser, isManager } from "@/lib/auth";
import { getPropertyByCode, setPublished } from "@/lib/data/repository";

/**
 * Publish or unpublish a property to a month's VIP list (the member-facing
 * "Pick of the Month"). Manager-only. Body: { code, month, publish }.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isManager(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    code?: string;
    month?: string;
    publish?: boolean;
  } | null;
  const code = body?.code?.trim();
  const month = body?.month?.trim();
  if (!code || !month || !/^\d{4}-\d{2}$/.test(month)) {
    return NextResponse.json({ error: "code and month (YYYY-MM) are required" }, { status: 400 });
  }

  const property = await getPropertyByCode(code);
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await setPublished(month, property.id, body?.publish !== false, user.id);
  return NextResponse.json({ ok: true, published: body?.publish !== false });
}
