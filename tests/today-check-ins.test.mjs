import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { loadCheckIns, splitCheckedIn } from "../app/today/check-ins.ts";
import { loadToday } from "../app/today/load-today.ts";
import { scheduleForToday } from "../app/today/schedule.ts";

const owner = "00000000-0000-4000-8000-000000000001";
const date = "2027-01-04";
const activity = {
  id: "00000000-0000-4000-8000-000000000002", title: "Task", status: "active", type: "task",
  start_date: date, due_date: date, end_date: null, repeat_mode: null, weekdays: null,
  times_per_week: null, watched: false, goal_id: null,
};
const entry = { activity_id: activity.id, status: "done", note: "Finished", learned: null };

test("fetches a completed task for the same local date and owner so its check-in stays visible", async () => {
  const client = createClient("https://first-arc.test", "test-fixture", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (input) => {
      const url = new URL(input);
      equal(url.searchParams.get("user_id"), `eq.${owner}`);
      if (url.pathname.endsWith("/check_ins")) {
        equal(url.searchParams.get("local_date"), `eq.${date}`);
        return Response.json([entry]);
      }
      if (url.searchParams.has("status")) return Response.json([]);
      equal(url.searchParams.get("id"), `in.(${activity.id})`);
      return Response.json([{ ...activity, status: "completed" }]);
    } },
  });
  const signal = new AbortController().signal;
  const entries = await loadCheckIns(client, owner, date, signal);
  const { activities } = await loadToday(client, owner, date, signal, entries.map((value) => value.activity_id));
  const groups = splitCheckedIn(activities, entries);
  deepEqual(groups.scheduled, []);
  equal(groups.checked[0].activity.status, "completed");
  deepEqual(groups.checked[0].entry, entry);
});

test("partly done and skipped are shown once, while undo returns an active task to its schedule", () => {
  for (const status of ["partly_done", "skipped"]) {
    const result = splitCheckedIn([activity], [{ ...entry, status }]);
    deepEqual(result.scheduled, []);
    equal(result.checked[0].entry.status, status);
  }
  const undone = splitCheckedIn([activity], []);
  deepEqual(undone.checked, []);
  deepEqual(scheduleForToday(undone.scheduled, date).dueToday, [activity]);
});
