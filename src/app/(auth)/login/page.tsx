import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { isDemoMode } from "@/lib/data/repository";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  // Demo mode has no real auth — go straight to the app.
  if (isDemoMode()) redirect("/picks");
  return <LoginForm />;
}
