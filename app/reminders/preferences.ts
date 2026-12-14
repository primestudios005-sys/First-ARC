import type { SupabaseClient } from "@supabase/supabase-js";

export type ReminderPreferences = { enabled: boolean; remind_at: string; time_zone: string };
const columns = "enabled,remind_at,time_zone";

export async function loadPreferences(client: SupabaseClient, owner: string, signal: AbortSignal) {
  const { data, error } = await client.from("email_reminder_preferences").select(columns)
    .eq("user_id", owner).abortSignal(signal).maybeSingle();
  signal.throwIfAborted();
  if (error) throw error;
  return data ? { ...data, remind_at: data.remind_at.slice(0, 5) } : null;
}

export async function savePreferences(client: SupabaseClient, owner: string, preferences: ReminderPreferences) {
  const { data, error } = await client.from("email_reminder_preferences")
    .upsert({ ...preferences, user_id: owner }, { onConflict: "user_id" })
    .select(columns).single();
  if (error) throw error;
  return { ...data, remind_at: data.remind_at.slice(0, 5) };
}
