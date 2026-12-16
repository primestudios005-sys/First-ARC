import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, mondayOf } from "../planning";
import { allRows, loadPlanningHistory } from "../week/load-week";
import { dashboardSummary, type DashboardGoal } from "./summary";

export async function loadDashboard(client: SupabaseClient, owner: string, today: string, timeZone: string, signal: AbortSignal) {
  const previousMonday = addDays(mondayOf(today), -7);
  const [history, goals, review] = await Promise.all([
    loadPlanningHistory(client, owner, null, today, timeZone, signal),
    allRows<DashboardGoal>((from, to) => client.from("goals").select("id,title,status,target_date,milestones(completed)")
      .eq("user_id", owner).order("title").order("id").range(from, to).abortSignal(signal).returns<DashboardGoal[]>(), signal),
    client.from("weekly_reviews").select("week_start")
      .eq("user_id", owner).eq("week_start", previousMonday).abortSignal(signal).maybeSingle(),
  ]);
  signal.throwIfAborted();
  if (review.error) throw review.error;
  return { ...dashboardSummary(today, history.activities, history.entries, goals), hasReview: !!review.data };
}
