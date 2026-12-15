import type { SupabaseClient } from "@supabase/supabase-js";

export type AccountSettings = { display_name: string; time_zone: string | null };
const columns = "display_name,time_zone";

export async function loadAccountSettings(client: SupabaseClient, owner: string, signal: AbortSignal) {
  const { data, error } = await client.from("account_settings").select(columns)
    .eq("user_id", owner).abortSignal(signal).maybeSingle();
  signal.throwIfAborted();
  if (error) throw error;
  return data as AccountSettings | null;
}

export async function saveAccountSettings(client: SupabaseClient, owner: string, value: AccountSettings) {
  const { data, error } = await client.from("account_settings")
    .upsert({ ...value, display_name: value.display_name.trim(), user_id: owner }, { onConflict: "user_id" })
    .select(columns).single();
  if (error) throw error;
  return data as AccountSettings;
}

export async function exportAccount(client: SupabaseClient, owner: string) {
  const { data, error } = await client.rpc("export_first_arc_data");
  if (error) throw error;
  if (!data || typeof data !== "object" || data.user_id !== owner) throw new Error("Account changed.");
  return data;
}

export async function deleteAccount(client: SupabaseClient, owner: string, confirmation: string) {
  const { data, error } = await client.rpc("delete_first_arc_account", {
    p_expected_user: owner, p_confirmation: confirmation,
  });
  if (error) throw error;
  if (!data) throw new Error("Account unavailable.");
}
