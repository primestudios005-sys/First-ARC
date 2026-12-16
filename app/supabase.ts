import { useSyncExternalStore } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

function getClient() {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;

  try {
    client = createClient(url, key, { auth: { flowType: "pkce", detectSessionInUrl: false } });
    return client;
  } catch {
    return null;
  }
}

function subscribe() {
  return () => {};
}

export function useSupabase() {
  return useSyncExternalStore(subscribe, getClient, () => undefined);
}
