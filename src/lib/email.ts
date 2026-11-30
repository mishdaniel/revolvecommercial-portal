// ============================================================================
// Transactional email — SERVER ONLY.
//
// Dependency-free Resend HTTP sender (no SDK). Used for the async property-report
// flow: when an Elite member requests a due-diligence report we generate it in
// the background (Trigger.dev) and email them when it's ready — per Mish's call
// ("thank you for requesting the review… it will be sent to your mailbox").
//
// No-ops with a warning when RESEND_API_KEY / EMAIL_FROM aren't set, so local /
// demo mode keeps working. Configure both, plus NEXT_PUBLIC_APP_URL, in prod.
// ============================================================================

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/** The public base URL for links in emails (no trailing slash). */
export function appBaseUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");
  return raw.replace(/\/$/, "");
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ sent: boolean }> {
  if (!emailConfigured()) {
    console.warn(`[email] RESEND_API_KEY/EMAIL_FROM not set — skipping "${opts.subject}" to ${opts.to}`);
    return { sent: false };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [opts.to],
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
    }),
  });
  if (!res.ok) {
    throw new Error(`Resend send failed (${res.status}): ${await res.text().catch(() => "")}`);
  }
  return { sent: true };
}

/** Build the "your due-diligence report is ready" email. */
export function reportReadyEmail(opts: {
  recipientName: string | null;
  propertyLabel: string;
  code: string;
}): { subject: string; html: string; text: string } {
  const base = appBaseUrl();
  const url = base ? `${base}/vip/${opts.code}` : "";
  const hi = opts.recipientName ? `Hi ${opts.recipientName},` : "Hi,";
  const cta = url
    ? `<p style="margin:24px 0"><a href="${url}" style="background:#111;color:#F5F1EA;text-decoration:none;padding:12px 22px;font-family:Arial,sans-serif;font-size:14px;letter-spacing:0.04em;text-transform:uppercase;display:inline-block">View your report</a></p>`
    : "";
  const ctaText = url ? `\nView your report: ${url}\n` : "";

  const subject = `Your due-diligence report is ready — ${opts.code}`;
  const html = `<div style="font-family:Arial,sans-serif;color:#111;max-width:560px;margin:0 auto;line-height:1.6">
    <p style="color:#B8860B;text-transform:uppercase;letter-spacing:0.08em;font-size:12px;margin:0 0 8px">Revolve Commercial</p>
    <p>${hi}</p>
    <p>Thank you for requesting a due-diligence report on <strong>${opts.propertyLabel}</strong> (${opts.code}).</p>
    <p>Your report is now ready. It includes the full property review — title &amp; ownership, tenancy, planning &amp; zoning, rates &amp; taxes, flood &amp; hazard, the sale process and a due-diligence checklist — plus the numbers and an executive summary.</p>
    ${cta}
    <p style="color:#666;font-size:13px">Prepared by Revolve Commercial &middot; <a href="https://revolvecommercial.com.au" style="color:#666">revolvecommercial.com.au</a></p>
  </div>`;
  const text = `${hi}

Thank you for requesting a due-diligence report on ${opts.propertyLabel} (${opts.code}).

Your report is now ready — it includes the full property review, the numbers and an executive summary.
${ctaText}
Prepared by Revolve Commercial · revolvecommercial.com.au`;

  return { subject, html, text };
}

/**
 * Build the Free VIP welcome email — "you're in, here are your login details".
 *
 * The opt-in form (Page 1 of Funnel 1) has no password field, so the portal
 * mints one, signs the member in immediately and sends it here so they can get
 * back in later (Option A, agreed 2026-09-09).
 */
export function vipWelcomeEmail(opts: {
  recipientName: string | null;
  email: string;
}): { subject: string; html: string; text: string } {
  const base = appBaseUrl();
  const loginUrl = base ? `${base}/login` : "";
  const hi = opts.recipientName ? `Hi ${opts.recipientName},` : "Hi,";
  const cta = loginUrl
    ? `<p style="margin:24px 0"><a href="${loginUrl}" style="background:#0A1628;color:#F5F1EA;text-decoration:none;padding:12px 22px;font-family:Arial,sans-serif;font-size:14px;letter-spacing:0.04em;text-transform:uppercase;display:inline-block">Open the VIP portal</a></p>`
    : "";
  const ctaText = loginUrl ? `\nSign in any time: ${loginUrl}\n` : "";

  const subject = "You're in — welcome to the Revolve Commercial VIP list";
  const html = `<div style="font-family:Arial,sans-serif;color:#0A1628;max-width:560px;margin:0 auto;line-height:1.6">
    <p style="color:#B8893E;text-transform:uppercase;letter-spacing:0.08em;font-size:12px;margin:0 0 8px">Revolve Commercial</p>
    <p>${hi}</p>
    <p>You're on the VIP list. Each month we review over a thousand commercial listings and hand-pick the best cash-flow deals — and they're waiting for you in your portal right now.</p>
    <p style="background:#F5F1EA;border:1px solid #D9CFB8;padding:16px 18px;margin:20px 0">
      <strong style="display:block;margin-bottom:8px">Your account</strong>
      Sign in with <strong>${opts.email}</strong> and the password you chose.
    </p>
    <p>Forgotten it later? Use the &ldquo;Forgot your password?&rdquo; link on the sign-in page and we will email you a reset link.</p>
    ${cta}
    <p style="color:#6B7280;font-size:13px">Revolve Commercial &middot; <a href="https://revolvecommercial.com.au" style="color:#6B7280">revolvecommercial.com.au</a></p>
  </div>`;
  const text = `${hi}

You're on the VIP list. Each month we review over a thousand commercial listings and hand-pick the best cash-flow deals — and they're waiting for you in your portal right now.

Your account
Sign in with ${opts.email} and the password you chose.

Forgotten it later? Use the "Forgot your password?" link on the sign-in page and we will email you a reset link.
${ctaText}
Revolve Commercial · revolvecommercial.com.au`;

  return { subject, html, text };
}

/**
 * Build the "here are your member documents" email.
 *
 * Links, not attachments. The due-diligence book alone is 54 MB — past Gmail's
 * 25 MB ceiling and Resend's own limit — so attaching it would simply bounce.
 * The links point at the portal, which checks the plan before serving the file,
 * so forwarding the email does not give the documents away.
 */
export function planResourcesEmail(opts: {
  recipientName: string | null;
  plan: string;
  resources: { slug: string; title: string; blurb: string; pages: number }[];
}): { subject: string; html: string; text: string } {
  const base = appBaseUrl();
  const hi = opts.recipientName ? `Hi ${opts.recipientName},` : "Hi,";
  const many = opts.resources.length > 1;

  const rows = opts.resources
    .map(
      (r) => `<tr><td style="padding:14px 0;border-top:1px solid #D9CFB8">
      <strong style="font-size:15px">${r.title}</strong>
      <div style="color:#6B7280;font-size:13px;margin:4px 0 10px">${r.blurb} PDF &middot; ${r.pages} pages</div>
      ${
        base
          ? `<a href="${base}/api/resources/${r.slug}" style="background:#B8893E;color:#FFFFFF;text-decoration:none;padding:9px 16px;font-family:Arial,sans-serif;font-size:13px;display:inline-block">Download</a>`
          : ""
      }
    </td></tr>`,
    )
    .join("");

  const subject = `Your ${opts.plan} membership — ${many ? "your documents are" : "your document is"} ready`;
  const html = `<div style="font-family:Arial,sans-serif;color:#0A1628;max-width:560px;margin:0 auto;line-height:1.6">
    <p style="color:#B8893E;text-transform:uppercase;letter-spacing:0.08em;font-size:12px;margin:0 0 8px">Revolve Commercial</p>
    <p>${hi}</p>
    <p>Thank you for joining Elite VIP ${opts.plan}. You will be asked to sign in first &mdash; ${
      many ? "they are" : "it is"
    } only available to members. ${
      many ? "These come with your membership" : "This comes with your membership"
    } &mdash; yours to keep for as long as your plan runs.</p>
    <table style="width:100%;border-collapse:collapse;margin:20px 0">${rows}</table>
    ${
      base
        ? `<p style="color:#6B7280;font-size:13px">You can also find ${many ? "them" : "it"} below the VIP list at <a href="${base}/vip" style="color:#6B7280">${base.replace(/^https?:\/\//, "")}/vip</a>.</p>`
        : ""
    }
    <p style="color:#6B7280;font-size:13px">Revolve Commercial &middot; <a href="https://revolvecommercial.com.au" style="color:#6B7280">revolvecommercial.com.au</a></p>
  </div>`;

  const text = `${hi}

Thank you for joining Elite VIP ${opts.plan}. You will be asked to sign in first — ${many ? "they are" : "it is"} only available to members. ${many ? "These come" : "This comes"} with your membership — yours to keep for as long as your plan runs.

${opts.resources.map((r) => `${r.title} (PDF, ${r.pages} pages)${base ? `\n  ${base}/api/resources/${r.slug}` : ""}`).join("\n\n")}
${base ? `\nYou can also find ${many ? "them" : "it"} below the VIP list at ${base}/vip\n` : ""}
Revolve Commercial · revolvecommercial.com.au`;

  return { subject, html, text };
}

/**
 * Build the "reset your password" email.
 *
 * We send this ourselves rather than letting Supabase do it, so the link can
 * carry a token_hash instead of a PKCE code. A PKCE code needs a verifier held
 * by the browser that requested the reset, which fails the moment someone asks
 * on a phone and opens the mail on a laptop.
 */
export function passwordResetEmail(opts: {
  recipientName: string | null;
  link: string;
}): { subject: string; html: string; text: string } {
  const hi = opts.recipientName ? `Hi ${opts.recipientName},` : "Hi,";
  const subject = "Reset your Revolve Commercial password";
  const html = `<div style="font-family:Arial,sans-serif;color:#0A1628;max-width:560px;margin:0 auto;line-height:1.6">
    <p style="color:#B8860B;text-transform:uppercase;letter-spacing:0.08em;font-size:12px;margin:0 0 8px">Revolve Commercial</p>
    <p>${hi}</p>
    <p>We received a request to reset your password. Follow the link below to choose a new one.</p>
    <p style="margin:24px 0"><a href="${opts.link}" style="background:#0A1628;color:#F5F1EA;text-decoration:none;padding:12px 22px;font-family:Arial,sans-serif;font-size:14px;letter-spacing:0.04em;text-transform:uppercase;display:inline-block">Reset password</a></p>
    <p style="color:#666;font-size:13px">This link can only be used once, and expires in an hour. If you didn't request it, you can safely ignore this email — your password stays as it is.</p>
    <p style="color:#666;font-size:13px">Revolve Commercial &middot; <a href="https://revolvecommercial.com.au" style="color:#666">revolvecommercial.com.au</a></p>
  </div>`;
  const text = `${hi}

We received a request to reset your password. Follow the link below to choose a new one.

${opts.link}

This link can only be used once, and expires in an hour. If you didn't request it, you can safely ignore this email — your password stays as it is.

Revolve Commercial · revolvecommercial.com.au`;
  return { subject, html, text };
}
