#!/usr/bin/env python3
"""
Create (or reset) VIP test users in Supabase Auth and set their role.

Idempotent: if the email already exists, its password is reset and the role is
re-applied, so you can re-run it any time to get known credentials.

Usage:
  set -a; . ./.env.local; set +a
  python3 scripts/create_test_users.py                 # create the default set
  python3 scripts/create_test_users.py EMAIL PASS ROLE # create/reset one user
"""
import os, sys, json, urllib.request, urllib.error

BASE = os.environ["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
HDR = {"apikey": KEY, "Authorization": f"Bearer {KEY}", "Content-Type": "application/json"}

DEFAULT_USERS = [
    ("freevip@revolvetest.com", "Revolve!Free1", "free_vip", "Free VIP (test)"),
    ("elitevip@revolvetest.com", "Revolve!Elite1", "elite_vip", "Elite VIP (test)"),
]


def api(method, path, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(f"{BASE}{path}", data=data, headers=HDR, method=method)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read() or "null")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or "null")


def find_user_id(email):
    # The admin list endpoint doesn't filter by email server-side, so scan pages.
    page = 1
    while True:
        status, d = api("GET", f"/auth/v1/admin/users?per_page=200&page={page}")
        users = d.get("users", []) if isinstance(d, dict) else (d or [])
        if not users:
            return None
        for u in users:
            if (u.get("email") or "").lower() == email.lower():
                return u["id"]
        page += 1


def ensure_user(email, password, role, display_name):
    # 1. Create the auth user (email pre-confirmed so it can log in immediately).
    status, d = api("POST", "/auth/v1/admin/users", {
        "email": email,
        "password": password,
        "email_confirm": True,
        "user_metadata": {"display_name": display_name},
    })
    uid = d.get("id") if isinstance(d, dict) else None
    if not uid:
        # Already exists (or similar) → look up and reset the password.
        uid = find_user_id(email)
        if not uid:
            print(f"  ✗ {email}: could not create or find (HTTP {status}: {d})")
            return
        api("PUT", f"/auth/v1/admin/users/{uid}", {"password": password, "email_confirm": True})

    # 2. Upsert the role in user_profiles (trigger creates the row as 'staff').
    st, _ = api("POST", "/rest/v1/user_profiles?on_conflict=id", None)  # noop to warm
    req = urllib.request.Request(
        f"{BASE}/rest/v1/user_profiles?on_conflict=id",
        data=json.dumps({"id": uid, "role": role, "display_name": display_name}).encode(),
        headers={**HDR, "Prefer": "resolution=merge-duplicates,return=minimal"},
        method="POST",
    )
    try:
        urllib.request.urlopen(req)
    except urllib.error.HTTPError as e:
        print(f"  ! {email}: profile upsert HTTP {e.code}: {e.read().decode()[:200]}")
    print(f"  ✓ {email}  ·  password: {password}  ·  role: {role}")


def main():
    if len(sys.argv) == 4:
        users = [(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[1])]
    else:
        users = DEFAULT_USERS
    print(f"Provisioning {len(users)} user(s) on {BASE} …")
    for u in users:
        ensure_user(*u)
    print("\nDone. These accounts can log in at /login (password mode).")


if __name__ == "__main__":
    main()
