import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { createClient } from "@supabase/supabase-js";
import { recentMissedHabitDays, reduceHabit, rescheduleActivity } from "../app/planning.ts";
import { loadRecentOutcomes, savePlanChange } from "../app/today/plan-adjustments.ts";

const today = "2027-01-11";
const owner = "00000000-0000-4000-8000-000000000001";
const habit = {
  id: "habit", title: "Practise", type: "habit", status: "active", goal_id: null,
  start_date: "2027-01-04", createdDate: "2027-01-04", end_date: null, due_date: null,
  repeat_mode: "weekdays", weekdays: [1, 3], times_per_week: null,
};

test("finds recent scheduled misses while ignoring rest days, future plans, and flexible targets", () => {
  const history = [
    { activity_id: habit.id, local_date: "2027-01-04", status: "partly_done" },
    { activity_id: habit.id, local_date: "2027-01-06", status: "skipped" },
  ];
  const activities = [
    habit,
    { ...habit, id: "future", start_date: today },
    { ...habit, id: "archived", status: "archived" },
    { ...habit, id: "flexible", repeat_mode: "weekly", times_per_week: 3, weekdays: null },
  ];
  deepEqual([...recentMissedHabitDays(today, activities, history)], [[habit.id, "2027-01-06"]]);
  history[1].status = "done";
  equal(recentMissedHabitDays(today, [habit], history).size, 0);
  equal(recentMissedHabitDays("2027-01-18", [{ ...habit, end_date: "2027-01-06" }], []).size, 0);
});

test("rescheduling sets a valid new deadline and keeps a habit's repeat pattern usable", () => {
  const task = { ...habit, type: "task", end_date: "2027-01-10" };
  deepEqual(rescheduleActivity(task, today, today), { due_date: today, end_date: today });
  deepEqual(rescheduleActivity({ ...habit, type: "course" }, "2027-01-12", today), { end_date: "2027-01-12" });
  deepEqual(rescheduleActivity({ ...habit, end_date: "2027-01-10" }, "2027-01-12", today), {
    start_date: "2027-01-12", end_date: "2027-01-13",
  });
  equal(rescheduleActivity(task, "2027-02-31", today), null);
  equal(rescheduleActivity(task, "2027-01-10", today), null);
});

test("reducing a habit only allows a smaller subset or a smaller weekly target", () => {
  deepEqual(reduceHabit(habit, [3]), { repeat_mode: "weekdays", weekdays: [3], times_per_week: null });
  deepEqual(reduceHabit({ ...habit, repeat_mode: "daily" }, [5, 1]), {
    repeat_mode: "weekdays", weekdays: [1, 5], times_per_week: null,
  });
  equal(reduceHabit(habit, []), null);
  equal(reduceHabit(habit, [1, 3]), null);
  equal(reduceHabit(habit, [2]), null);
  const flexible = { ...habit, repeat_mode: "weekly", times_per_week: 3 };
  deepEqual(reduceHabit(flexible, 2), { times_per_week: 2 });
  equal(reduceHabit(flexible, 3), null);
  equal(reduceHabit(flexible, 1.5), null);
});

test("the adjustment flow reads only recent outcomes and updates only the owner's active activity", async () => {
  const calls = [];
  const client = createClient("https://first-arc.test", "test-fixture", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async (input, options) => {
      const url = new URL(input);
      calls.push([url.pathname, options.method]);
      equal(url.searchParams.get("user_id"), `eq.${owner}`);
      if (url.pathname.endsWith("/check_ins")) {
        deepEqual(url.searchParams.getAll("local_date"), ["gte.2027-01-04", `lt.${today}`]);
        equal(url.searchParams.get("select"), "activity_id,local_date,status");
        return Response.json([{ activity_id: habit.id, local_date: "2027-01-06", status: "skipped" }]);
      }
      equal(url.pathname, "/rest/v1/activities");
      equal(url.searchParams.get("id"), "eq.habit");
      equal(url.searchParams.get("type"), "eq.habit");
      equal(url.searchParams.get("status"), "eq.active");
      deepEqual(JSON.parse(options.body), { status: "archived" });
      return Response.json({ id: habit.id });
    } },
  });
  const rows = await loadRecentOutcomes(client, owner, "2027-01-04", today, new AbortController().signal);
  equal(rows.length, 1);
  await savePlanChange(client, owner, habit, { status: "archived" });
  deepEqual(calls, [["/rest/v1/check_ins", "GET"], ["/rest/v1/activities", "PATCH"]]);
});
