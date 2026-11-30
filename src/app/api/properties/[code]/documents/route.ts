import { NextResponse } from "next/server";
import { getPropertyByCode, addDocument, isDemoMode } from "@/lib/data/repository";
import { getCurrentUser, isManager } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(
  req: Request,
  { params }: { params: { code: string } },
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isManager(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const property = await getPropertyByCode(params.code);
  if (!property) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const form = await req.formData();
  const file = form.get("file") as File | null;
  const type = (form.get("type") as string) || "lease";
  if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });
  if (file.type !== "application/pdf") {
    return NextResponse.json({ error: "Only PDF files are supported." }, { status: 400 });
  }

  let storagePath: string | null = null;

  // Live mode: upload bytes to Supabase Storage (bucket: 'documents').
  if (!isDemoMode()) {
    const admin = createAdminClient();
    if (admin) {
      const path = `${property.id}/${Date.now()}-${file.name}`;
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { error } = await admin.storage
        .from("documents")
        .upload(path, bytes, { contentType: "application/pdf", upsert: false });
      if (!error) storagePath = path;
    }
  }

  const record = await addDocument(property, {
    type,
    filename: file.name,
    storage_path: storagePath,
    uploaded_by: user.id,
  });

  // Live mode: kick off lease extraction (the extract_lease_data Trigger job).
  if (!isDemoMode() && storagePath) {
    try {
      const { tasks } = await import("@trigger.dev/sdk/v3");
      await tasks.trigger("extract-lease-data", { documentId: record.id });
    } catch {
      // Trigger not configured in this environment — extraction stays pending.
    }
  }

  return NextResponse.json({ ok: true, documentId: record.id });
}
