import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlanChange, WeekCheckIn } from "../planning";
import type { TodayActivity } from "./load-today";

export async function loadRecentOutcomes(
  client: SupabaseClient, owner: string, first: string, today: string, signal: AbortSignal,
) {
  const rows: WeekCheckIn[] = [];
  const pageSize = 200;
  for (let offset = 0; ; offset += pageSize) {
    signal.throwIfAborted();
    const { data, error } = await client.from("check_ins").select("activity_id,local_date,status")
      .eq("user_id", owner).gte("local_date", first).lt("local_date", today)
      .order("local_date").order("activity_id").range(offset, offset + pageSize - 1)
      .abortSignal(signal).returns<WeekCheckIn[]>();
    signal.throwIfAborted();
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

export async function savePlanChange(
  client: SupabaseClient, owner: string, activity: Pick<TodayActivity, "id" | "type">, change: PlanChange,
) {
  const { error } = await client.from("activities").update(change)
    .eq("id", activity.id).eq("user_id", owner).eq("status", "active").eq("type", activity.type)
    .select("id").single();
  if (error) throw error;
}
