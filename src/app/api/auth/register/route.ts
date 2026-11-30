import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/data/repository";
import { createFreeMember, SignupError } from "@/lib/provision";
import { pushLeadToKartra } from "@/lib/kartra";
import { sendEmail, vipWelcomeEmail } from "@/lib/email";

/**
 * Public Free-VIP opt-in (Page 1 of Funnel 1 — the Kartra opt-in button points
 * here). Mirrors the Kartra form: first name, last name, phone, email, consent.
 *
 * The member chooses their own password; the client signs in with it straight
 * away and lands on /vip, so nobody has to retype credentials they just set.
 * The role is set via the service-role client, never from the browser.
 *
 * The lead is ALSO pushed to Kartra so Mish's VIP welcome nurture and monthly
 * broadcast still fire — best-effort, never blocking the signup.
 */
export async function POST(req: Request) {
  if (isDemoMode()) {
    return NextResponse.json(
      { error: "Signups require the live database." },
      { status: 400 },
    );
  }

  const body = (await req.json().catch(() => null)) as {
    firstName?: string;
    lastName?: string;
    phone?: string;
    email?: string;
    password?: string;
    consent?: boolean;
  } | null;

  const email = body?.email?.trim().toLowerCase();
  const firstName = body?.firstName?.trim() ?? "";
  const lastName = body?.lastName?.trim() ?? "";
  const phone = body?.phone?.trim() ?? "";
  const password = body?.password ?? "";

  if (!firstName) {
    return NextResponse.json({ error: "First name is required." }, { status: 400 });
  }
  if (!lastName) {
    return NextResponse.json({ error: "Last name is required." }, { status: 400 });
  }
  if (!phone) {
    return NextResponse.json({ error: "Phone number is required." }, { status: 400 });
  }
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "A valid email is required." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json(
      { error: "Password must be at least 8 characters." },
      { status: 400 },
    );
  }
  if (!body?.consent) {
    return NextResponse.json(
      { error: "Please accept the terms to receive the VIP list." },
      { status: 400 },
    );
  }

  try {
    await createFreeMember(email, password, {
      firstName,
      lastName,
      phone,
      consent: true,
    });
  } catch (e) {
    if (e instanceof SignupError) {
      const status = e.code === "exists" ? 409 : e.code === "config" ? 503 : 400;
      return NextResponse.json({ error: e.message }, { status });
    }
    return NextResponse.json({ error: "Signup failed." }, { status: 500 });
  }

  // Everything past this point is best-effort — the account exists, so a Kartra
  // or Resend failure must not turn into a failed signup.
  await pushLeadToKartra({ email, firstName, lastName, phone }).catch(() => undefined);

  try {
    const mail = vipWelcomeEmail({ recipientName: firstName, email });
    await sendEmail({ to: email, ...mail });
  } catch (e) {
    console.error(`[register] welcome email failed for ${email}:`, e);
  }

  return NextResponse.json({ ok: true });
}
