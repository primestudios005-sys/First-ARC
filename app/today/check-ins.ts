import type { SupabaseClient } from "@supabase/supabase-js";

export const checkInLabels = { done: "Done", partly_done: "Partly done", skipped: "Skipped" } as const;
export type CheckInStatus = keyof typeof checkInLabels;
export type CheckInInput = { status: CheckInStatus; note: string | null; learned: string | null };
export type CheckIn = CheckInInput & { activity_id: string };

export async function loadCheckIns(client: SupabaseClient, owner: string, date: string, signal: AbortSignal) {
  const entries: CheckIn[] = [];
  const pageSize = 200;
  for (let offset = 0; ; offset += pageSize) {
    signal.throwIfAborted();
    const { data, error } = await client.from("check_ins").select("activity_id,status,note,learned")
      .eq("user_id", owner).eq("local_date", date).order("activity_id")
      .range(offset, offset + pageSize - 1).abortSignal(signal).returns<CheckIn[]>();
    signal.throwIfAborted();
    if (error) throw error;
    entries.push(...data);
    if (data.length < pageSize) return entries;
  }
}

export function splitCheckedIn<T extends { id: string }>(activities: T[], entries: CheckIn[]) {
  const byActivity = new Map(entries.map((entry) => [entry.activity_id, entry]));
  const scheduled: T[] = [];
  const checked: { activity: T; entry: CheckIn }[] = [];

  for (const activity of activities) {
    const entry = byActivity.get(activity.id);
    if (entry) checked.push({ activity, entry });
    else scheduled.push(activity);
  }

  return { scheduled, checked };
}
