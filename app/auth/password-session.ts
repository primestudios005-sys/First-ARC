import type { SupabaseClient } from "@supabase/supabase-js";

export function authEmailReturn(path: "/auth/email" | "/reset-password") {
  return new URL(path, window.location.origin).href;
}

export async function finishPasswordChange(client: SupabaseClient) {
  try {
    const { error } = await client.auth.signOut({ scope: "others" });
    if (!error) return "Password saved. Other sessions were signed out.";
  } catch {}
  return "Password saved. We couldn’t confirm that other sessions were signed out.";
}
