// ============================================================================
// Member resources — the documents that come with a paid plan.
//
// These are products Mish sells, so they are NOT served as static files. They
// live in the private `member-resources` Supabase Storage bucket and are only
// ever handed out as short-lived signed URLs, by /api/resources/[slug], after
// the member's plan has been checked. Nothing here is reachable by guessing a
// URL, and a link that leaks stops working within the minute.
// ============================================================================

export const RESOURCE_BUCKET = "member-resources";

/** Plans in ascending order — a plan includes everything below it. */
const PLAN_RANK: Record<string, number> = { Basic: 1, Pro: 2, Premium: 3 };

export interface MemberResource {
  slug: string;
  title: string;
  blurb: string;
  /** Path inside the private bucket. */
  path: string;
  /** Filename the member's browser saves it as. */
  filename: string;
  pages: number;
  /** Lowest plan that includes it. */
  minPlan: "Pro" | "Premium";
}

export const MEMBER_RESOURCES: MemberResource[] = [
  {
    slug: "due-diligence-checklist",
    title: "100+ Point Due-Diligence Checklist",
    blurb:
      "Every check to run before you commit — title, tenancy, planning, building, " +
      "environmental and settlement, in the order they matter.",
    path: "pro/100-point-due-diligence-checklist.pdf",
    filename: "Revolve Commercial - 100+ Point Due Diligence Checklist.pdf",
    pages: 20,
    minPlan: "Pro",
  },
  {
    slug: "due-diligence-book",
    title: "Commercial Real Estate Due-Diligence Book",
    blurb:
      "The full method behind the checklist: how to read a lease, price a risk " +
      "and decide whether a deal is worth pursuing.",
    path: "premium/commercial-real-estate-due-diligence-book.pdf",
    filename: "Revolve Commercial - CRE Due Diligence Book.pdf",
    pages: 131,
    minPlan: "Premium",
  },
  {
    slug: "legal-conveyancing-booklet",
    title: "Legal & Conveyancing Booklet",
    blurb:
      "What happens between offer and settlement, what your solicitor needs from " +
      "you, and where commercial conveyancing differs from residential.",
    path: "premium/legal-and-conveyancing-booklet.pdf",
    filename: "Revolve Commercial - Legal and Conveyancing Booklet.pdf",
    pages: 76,
    minPlan: "Premium",
  },
];

export function resourceBySlug(slug: string): MemberResource | undefined {
  return MEMBER_RESOURCES.find((r) => r.slug === slug);
}

/**
 * Does this plan include this resource?
 *
 * Judged on the plan name alone, so a member who bought a one-off property
 * analysis — Elite, but on no plan — does not get the books with it.
 */
export function planIncludes(
  plan: string | null | undefined,
  resource: MemberResource,
): boolean {
  const rank = PLAN_RANK[(plan ?? "").trim()] ?? 0;
  return rank >= PLAN_RANK[resource.minPlan];
}

export interface ResourceListing extends MemberResource {
  unlocked: boolean;
}

/** The whole catalogue, each marked as available or not. Internal staff see all. */
export function resourcesForPlan(
  plan: string | null | undefined,
  internal = false,
): ResourceListing[] {
  return MEMBER_RESOURCES.map((r) => ({
    ...r,
    unlocked: internal || planIncludes(plan, r),
  }));
}
