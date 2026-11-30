// ============================================================================
// Kartra lead push — SERVER ONLY.
//
// The Free VIP opt-in form moved off Kartra and into the portal (/register), so
// Kartra no longer sees the lead on its own. Without this push Mish loses the
// 7-email VIP welcome nurture and the standing monthly list broadcast, which
// are the whole point of the opt-in. So every portal signup is also created as
// a Kartra lead and subscribed to the VIP list (and optionally tagged).
//
// Dependency-free form-encoded call to the Kartra API, mirroring lib/email.ts:
// no-ops with a warning when unconfigured (local/demo), and NEVER throws into
// the signup path — a Kartra outage must not stop someone joining.
//
// Env:
//   KARTRA_APP_ID, KARTRA_API_KEY, KARTRA_API_PASSWORD  — API credentials
//   KARTRA_LIST_ID                                       — VIP list to subscribe to
//   KARTRA_TAG            (optional)                     — tag to assign
//   KARTRA_API_URL        (optional)                     — override endpoint
// ============================================================================

const DEFAULT_ENDPOINT = "https://app.kartra.com/api";

export function kartraConfigured(): boolean {
  return Boolean(
    process.env.KARTRA_APP_ID &&
      process.env.KARTRA_API_KEY &&
      process.env.KARTRA_API_PASSWORD,
  );
}

export type KartraLead = {
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
};

/**
 * Create (or update) the lead in Kartra and subscribe them to the VIP list.
 *
 * Best-effort: returns { pushed: false, reason } instead of throwing so the
 * caller can log and carry on. Kartra upserts on email, so re-running is safe.
 */
export async function pushLeadToKartra(
  lead: KartraLead,
): Promise<{ pushed: boolean; reason?: string }> {
  if (!kartraConfigured()) {
    console.warn(`[kartra] credentials not set — skipping lead push for ${lead.email}`);
    return { pushed: false, reason: "not_configured" };
  }

  const form = new URLSearchParams();
  form.set("app_id", process.env.KARTRA_APP_ID!);
  form.set("api_key", process.env.KARTRA_API_KEY!);
  form.set("api_password", process.env.KARTRA_API_PASSWORD!);

  // The lead this request acts on (Kartra identifies leads by email).
  form.set("lead[email]", lead.email);
  if (lead.firstName) form.set("lead[first_name]", lead.firstName);
  if (lead.lastName) form.set("lead[last_name]", lead.lastName);
  if (lead.phone) form.set("lead[phone]", lead.phone);

  // Actions are applied in order: create the lead, then list-subscribe, then tag.
  let n = 0;
  form.set(`actions[${n}][cmd]`, "create_lead");
  n += 1;

  const listId = process.env.KARTRA_LIST_ID;
  if (listId) {
    form.set(`actions[${n}][cmd]`, "subscribe_lead_to_list");
    form.set(`actions[${n}][list][list_id]`, listId);
    n += 1;
  }

  const tag = process.env.KARTRA_TAG;
  if (tag) {
    form.set(`actions[${n}][cmd]`, "assign_tag");
    form.set(`actions[${n}][tag][tag_name]`, tag);
    n += 1;
  }

  const endpoint = process.env.KARTRA_API_URL || DEFAULT_ENDPOINT;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
    });
    const text = await res.text().catch(() => "");
    if (!res.ok) {
      console.error(`[kartra] push failed (${res.status}) for ${lead.email}: ${text.slice(0, 400)}`);
      return { pushed: false, reason: `http_${res.status}` };
    }
    // Kartra answers 200 with { status: "Success" | "Error", ... }. Treat an
    // explicit Error as a failure so it shows up in the logs rather than
    // silently losing the lead.
    if (/"status"\s*:\s*"Error"/i.test(text)) {
      console.error(`[kartra] push rejected for ${lead.email}: ${text.slice(0, 400)}`);
      return { pushed: false, reason: "rejected" };
    }
    return { pushed: true };
  } catch (e) {
    console.error(`[kartra] push threw for ${lead.email}:`, e);
    return { pushed: false, reason: "network" };
  }
}
