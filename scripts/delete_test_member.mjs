#!/usr/bin/env node
// Delete a test member created by the /join opt-in flow, so signup can be
// re-tested with the same email. Live DB — deletes the auth user, which
// cascades to user_profiles.
//
//   node scripts/delete_test_member.mjs someone@example.com
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

for (const line of readFileSync(".env.local", "utf8").split("\n")) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
}

const email = (process.argv[2] || "").trim().toLowerCase();
if (!email) {
  console.error("usage: node scripts/delete_test_member.mjs <email>");
  process.exit(1);
}

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } },
);

let found = null;
for (let page = 1; page <= 50 && !found; page++) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
  if (error) throw error;
  const users = data?.users ?? [];
  found = users.find((u) => (u.email ?? "").toLowerCase() === email) ?? null;
  if (users.length < 200) break;
}

if (!found) {
  console.log(`No account for ${email}.`);
  process.exit(0);
}

const { data: profile } = await admin
  .from("user_profiles")
  .select("role")
  .eq("id", found.id)
  .maybeSingle();

if (profile && !["free_vip", "elite_vip"].includes(profile.role)) {
  console.error(`Refusing: ${email} has role "${profile.role}", not a VIP member.`);
  process.exit(1);
}

const { error } = await admin.auth.admin.deleteUser(found.id);
if (error) throw error;
console.log(`Deleted ${email} (${found.id}).`);
