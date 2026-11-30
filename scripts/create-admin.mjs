// ============================================================================
// Bootstrap the first user. Creates (or updates) a confirmed Supabase Auth user
// and sets their role in user_profiles. Run once after applying the migration.
//
//   npm run create-admin -- <email> <password> ["Display Name"] [role]
//
// role defaults to 'admin'. Reads NEXT_PUBLIC_SUPABASE_URL +
// SUPABASE_SERVICE_ROLE_KEY from .env.local (via node --env-file).
// ============================================================================

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const [, , email, password, displayNameArg, roleArg] = process.argv;
const displayName = displayNameArg ?? email;
const role = roleArg ?? "admin";

function die(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

if (!url || !serviceKey) {
  die(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.\n" +
      "  Run via: npm run create-admin -- <email> <password> [\"Display Name\"] [role]\n" +
      "  (the npm script loads them from .env.local)",
  );
}
if (!email || !password) {
  die('Usage: npm run create-admin -- <email> <password> ["Display Name"] [role]');
}
if (!["admin", "management", "staff"].includes(role)) {
  die(`role must be one of admin | management | staff (got "${role}")`);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// Pre-flight: confirm the schema migration has been applied.
const probe = await supabase.from("user_profiles").select("id").limit(1);
if (probe.error && /relation .* does not exist|could not find the table/i.test(probe.error.message)) {
  die(
    "The `user_profiles` table doesn't exist — apply the schema first:\n" +
      "  psql \"$DATABASE_URL\" -f supabase/migrations/0001_init.sql\n" +
      "  (Supabase → SQL Editor also works: paste the file contents and run.)",
  );
}

console.log(`\nCreating user ${email} (role: ${role})…`);

let userId;
const created = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: { display_name: displayName },
});

if (created.error) {
  const alreadyExists = /already.*registered|already been registered|email.*exists/i.test(
    created.error.message,
  );
  if (!alreadyExists) die(`Failed to create user: ${created.error.message}`);

  // User already exists — find them and reset the password instead.
  console.log("User already exists — updating password + role…");
  const { data: list, error: listErr } = await supabase.auth.admin.listUsers();
  if (listErr) die(`Could not list users: ${listErr.message}`);
  const existing = list.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!existing) die("User reportedly exists but could not be found.");
  userId = existing.id;
  const upd = await supabase.auth.admin.updateUserById(userId, {
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (upd.error) die(`Could not update existing user: ${upd.error.message}`);
} else {
  userId = created.data.user.id;
}

// Upsert the profile with the requested role (the auth trigger may have created
// a default 'staff' row already — upsert overrides it).
const { error: profErr } = await supabase
  .from("user_profiles")
  .upsert({ id: userId, display_name: displayName, role }, { onConflict: "id" });
if (profErr) die(`Created the user but failed to set role: ${profErr.message}`);

console.log(`\n✔ Done. Sign in at /login with:\n  email:    ${email}\n  password: (the one you provided)\n  role:     ${role}\n`);
