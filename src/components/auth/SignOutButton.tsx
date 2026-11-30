"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { fontBody, muted, ink } from "@/lib/design/tokens";

export function SignOutButton() {
  const router = useRouter();
  async function signOut() {
    const supabase = createClient();
    if (supabase) await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }
  return (
    <button
      onClick={signOut}
      style={{
        fontFamily: fontBody,
        fontSize: "0.74rem",
        letterSpacing: "0.04em",
        color: muted,
        background: "transparent",
        border: "none",
        cursor: "pointer",
        textTransform: "uppercase",
      }}
      onMouseEnter={(e) => (e.currentTarget.style.color = ink)}
      onMouseLeave={(e) => (e.currentTarget.style.color = muted)}
    >
      Sign out
    </button>
  );
}
