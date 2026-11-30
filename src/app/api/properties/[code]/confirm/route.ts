import { NextResponse } from "next/server";
import { toggleConfirm } from "@/lib/data/repository";
import { getCurrentUser, isManager } from "@/lib/auth";

export async function POST(
  _req: Request,
  { params }: { params: { code: string } },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isManager(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updated = await toggleConfirm(params.code, user.id);
  if (!updated) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ confirmed: updated.confirmed });
}
