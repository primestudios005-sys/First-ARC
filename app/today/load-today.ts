import type { SupabaseClient } from "@supabase/supabase-js";
import type { Activity } from "../activities/activity-form";

type ActivityRow = Pick<Activity,
  "id" | "title" | "type" | "status" | "start_date" | "end_date" | "due_date" |
  "repeat_mode" | "weekdays" | "times_per_week" | "watched" | "goal_id"
> & { created_at: string };

export type TodayActivity = ActivityRow & { goalTitle: string | null };

const columns = "id,title,type,status,start_date,end_date,due_date,repeat_mode,weekdays,times_per_week,watched,goal_id,created_at";
const pageSize = 200;
const goalBatchSize = 100;

export function describeTodayError(error: unknown, resource: "activities" | "goals" | "check_ins") {
  const response = error && typeof error === "object" ? error as { code?: unknown; message?: unknown } : {};
  const code = typeof response.code === "string" && /^(?:[\dA-Z]{5}|PGRST\d{3})$/.test(response.code)
    ? response.code : undefined;
  const message = (typeof response.message === "string" ? response.message : "No error message returned")
    .replace(/\b(?:https?:\/\/|postgres(?:ql)?:\/\/)[^\s"'<>]+/gi, "[URL redacted]")
    .replace(/\bBearer\s+[^\s"'<>]+/gi, "Bearer [redacted]")
    .replace(/\b(?:eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_(?:secret|publishable)_[\w-]+|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})\b/gi, "[redacted]")
    .replace(/\b(?:api[_-]?key|authorization|access[_-]?token|refresh[_-]?token|password)\s*[:=]\s*["']?[^\s,"'<>]+/gi, "[credential redacted]")
    .replace(/[\r\n\t]+/g, " ").slice(0, 400);

  let reason: string;
  if (code === "42501" || code === "PGRST301" || code === "PGRST303") {
    reason = "Access was denied. Sign out and sign in again.";
  } else if (code === "PGRST205" || code === "42P01") {
    reason = resource === "activities"
      ? "This Supabase project cannot find the Activities table. Check that the Activities migration was applied to the preview database."
      : resource === "check_ins"
        ? "The Check-ins table is missing. Apply the Check-ins migration and try again."
        : "This Supabase project cannot find the Goals table.";
  } else if (["42703", "PGRST200", "PGRST204"].includes(code ?? "")) {
    reason = "The database setup does not match this preview.";
  } else if (["22007", "22008", "22P02"].includes(code ?? "")) {
    reason = "The database rejected the date or filter.";
  } else if (/failed to fetch|network|load failed|fetch failed/i.test(message)) {
    reason = "The activity service could not be reached. Check your connection.";
  } else {
    reason = "The activity service returned an unexpected error.";
  }

  return { resource, code, message, reason };
}

export async function loadToday(
  client: SupabaseClient,
  owner: string,
  date: string,
  signal: AbortSignal,
  checkedIds: string[] = [],
) {
  const rows: ActivityRow[] = [];
  for (let offset = 0; ; offset += pageSize) {
    signal.throwIfAborted();
    const { data, error } = await client.from("activities").select(columns)
      .eq("user_id", owner).eq("status", "active").lte("start_date", date)
      .order("id").range(offset, offset + pageSize - 1).abortSignal(signal)
      .returns<ActivityRow[]>();
    signal.throwIfAborted();
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) break;
  }

  // Done tasks and manually changed activities can fall out of the active query.
  const activeIds = new Set(rows.map((row) => row.id));
  const missingIds = checkedIds.filter((id) => !activeIds.has(id));
  for (let offset = 0; offset < missingIds.length; offset += goalBatchSize) {
    signal.throwIfAborted();
    const { data, error } = await client.from("activities").select(columns)
      .eq("user_id", owner).in("id", missingIds.slice(offset, offset + goalBatchSize))
      .abortSignal(signal).returns<ActivityRow[]>();
    signal.throwIfAborted();
    if (error) throw error;
    rows.push(...data);
  }

  const goalIds = Array.from(new Set(rows.map((row) => row.goal_id).filter((id): id is string => id !== null)));
  const goalTitles = new Map<string, string>();
  let goalError: unknown;
  for (let offset = 0; offset < goalIds.length; offset += goalBatchSize) {
    signal.throwIfAborted();
    const { data, error } = await client.from("goals").select("id,title")
      .eq("user_id", owner).in("id", goalIds.slice(offset, offset + goalBatchSize)).abortSignal(signal);
    signal.throwIfAborted();
    if (error) {
      goalError = error;
      break;
    }
    for (const goal of data) goalTitles.set(goal.id, goal.title);
  }

  const activities: TodayActivity[] = rows.map((row) => ({
    ...row,
    goalTitle: row.goal_id ? goalTitles.get(row.goal_id) ?? null : null,
  }));
  return { activities, goalError };
}
