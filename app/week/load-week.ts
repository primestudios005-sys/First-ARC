import type { SupabaseClient } from "@supabase/supabase-js";
import { calendarDate } from "../today/schedule";
import type { WeekActivity, WeekCheckIn, WeekGoal } from "../planning";

type ActivityRow = Omit<WeekActivity, "createdDate"> & { created_at: string; watched: boolean };

export async function allRows<T>(
  read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  signal: AbortSignal,
) {
  const pageSize = 200;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    signal.throwIfAborted();
    const { data, error } = await read(from, from + pageSize - 1);
    signal.throwIfAborted();
    if (error) throw error;
    if (!data) throw new Error("The week query returned no data.");
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

export async function loadPlanningHistory(
  client: SupabaseClient,
  owner: string,
  fromDate: string | null,
  throughDate: string,
  timeZone: string,
  signal: AbortSignal,
) {
  const [rows, entries] = await Promise.all([
    allRows<ActivityRow>((from, to) => client.from("activities")
      .select("id,title,type,status,goal_id,start_date,end_date,due_date,repeat_mode,weekdays,times_per_week,created_at,watched")
      .eq("user_id", owner).order("id").range(from, to).abortSignal(signal).returns<ActivityRow[]>(), signal),
    allRows<WeekCheckIn>((from, to) => {
      const query = client.from("check_ins").select("activity_id,local_date,status")
        .eq("user_id", owner).lte("local_date", throughDate);
      const range = fromDate ? query.gte("local_date", fromDate) : query;
      return range.order("local_date").order("activity_id").range(from, to).abortSignal(signal).returns<WeekCheckIn[]>();
    }, signal),
  ]);
  const activities = rows.map(({ created_at, ...activity }) => ({
    ...activity,
    createdDate: calendarDate(new Date(created_at), timeZone),
  }));
  return { activities, entries };
}

export async function loadWeek(
  client: SupabaseClient,
  owner: string,
  monday: string,
  sunday: string,
  timeZone: string,
  signal: AbortSignal,
) {
  const [history, goals] = await Promise.all([
    loadPlanningHistory(client, owner, monday, sunday, timeZone, signal),
    allRows<WeekGoal>((from, to) => client.from("goals").select("id,title")
      .eq("user_id", owner).order("id").range(from, to).abortSignal(signal).returns<WeekGoal[]>(), signal),
  ]);
  return { ...history, goals };
}
