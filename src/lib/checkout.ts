// ============================================================================
// Checkout link helpers.
//
// Elite is sold in Kartra, and the portal grants access by matching the PAYING
// email to a registered member (POST /api/kartra/upgrade → setMemberTierByEmail).
// If a member registers as bob@gmail.com and then pays as bob@work.com, no match
// is found and they end up with a second, orphaned Elite account while their
// real login still shows the Free list.
//
// So when a signed-in member follows a checkout link we prefill their details on
// it, making the paying email default to the one we can actually match. It is
// the member's own address going to Mish's own checkout, and it is only a
// default — they can still type something else, which is why the webhook also
// flags unmatched payments.
//
// Param names are env-overridable in case Kartra expects different keys:
//   KARTRA_PREFILL_EMAIL_PARAM       (default "email")
//   KARTRA_PREFILL_FIRST_NAME_PARAM  (default "first_name")
//   KARTRA_PREFILL_LAST_NAME_PARAM   (default "last_name")
//   KARTRA_PREFILL_DISABLED=1        turns the whole thing off
// ============================================================================

export type PrefillMember = {
  email?: string | null;
  firstName?: string | null;
  lastName?: string | null;
};

export function withMemberPrefill(url: string, member: PrefillMember | null): string {
  if (!member?.email) return url;
  if (process.env.KARTRA_PREFILL_DISABLED === "1") return url;

  try {
    const parsed = new URL(url);
    const set = (envKey: string, fallback: string, value: string | null | undefined) => {
      const name = process.env[envKey] || fallback;
      if (value && !parsed.searchParams.has(name)) parsed.searchParams.set(name, value);
    };
    set("KARTRA_PREFILL_EMAIL_PARAM", "email", member.email);
    set("KARTRA_PREFILL_FIRST_NAME_PARAM", "first_name", member.firstName);
    set("KARTRA_PREFILL_LAST_NAME_PARAM", "last_name", member.lastName);
    return parsed.toString();
  } catch {
    // Not an absolute URL (or malformed) — leave it alone rather than break the link.
    return url;
  }
}
