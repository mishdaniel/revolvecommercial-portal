import { NextResponse } from "next/server";
import { getCurrentUser, isManager } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { RESOURCE_BUCKET, planIncludes, resourceBySlug } from "@/lib/resources";

export const dynamic = "force-dynamic";

/** How long a download link stays good. Long enough to click, not to share. */
const LINK_TTL_SECONDS = 120;

/**
 * Hand a member one of the documents included with their plan.
 *
 * The files sit in a PRIVATE bucket, so this route is the only way to them: it
 * checks the plan, then mints a signed URL through the service-role client and
 * redirects. The member never sees a durable URL, and the one they do get
 * expires within two minutes.
 *
 * The plan is read from user_profiles rather than trusted from the request, and
 * read with the admin client so the answer does not depend on the member's own
 * RLS view of their row.
 */
export async function GET(
  req: Request,
  { params }: { params: { slug: string } },
) {
  const resource = resourceBySlug(params.slug);
  if (!resource) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const user = await getCurrentUser();
  // These links are emailed, so a signed-out click is ordinary. Send them to
  // sign in rather than showing raw JSON.
  if (!user) {
    return NextResponse.redirect(new URL("/login", new URL(req.url).origin), 303);
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: "Downloads are not configured." }, { status: 503 });
  }

  const { data: profile } = await admin
    .from("user_profiles")
    .select("membership_plan")
    .eq("id", user.id)
    .maybeSingle();

  const plan = (profile?.membership_plan as string) ?? null;
  // Managers need to check what members are being sent.
  if (!isManager(user.role) && !planIncludes(plan, resource)) {
    return NextResponse.json(
      {
        error: `Included with ${resource.minPlan}.`,
        requires: resource.minPlan,
      },
      { status: 403 },
    );
  }

  const { data, error } = await admin.storage
    .from(RESOURCE_BUCKET)
    .createSignedUrl(resource.path, LINK_TTL_SECONDS, { download: resource.filename });

  if (error || !data?.signedUrl) {
    console.error(
      `[resources] could not sign ${resource.path}: ${error?.message ?? "no url"}`,
    );
    return NextResponse.json(
      { error: "That document is not available yet." },
      { status: 503 },
    );
  }

  return NextResponse.redirect(data.signedUrl, 303);
}
