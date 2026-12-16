import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { calendarDate } from "../app/today/schedule.ts";
import { addDays, mondayOf, summarizeWeek } from "../app/planning.ts";

const monday = "2027-01-04";
const tuesday = "2027-01-05";
const sunday = "2027-01-10";

function activity(id, values = {}) {
  return {
    id, title: id, type: "task", status: "active", goal_id: null,
    createdDate: "2027-01-01", start_date: "2027-01-01", end_date: null, due_date: monday,
    repeat_mode: null, weekdays: null, times_per_week: null, ...values,
  };
}

function entry(activity_id, local_date, status) {
  return { activity_id, local_date, status };
}

function summary(activities, entries = [], today = sunday) {
  return summarizeWeek({ monday, today, activities, entries, goals: [{ id: "goal", title: "Study" }] });
}

test("a week runs Monday through Sunday using the user's local date", () => {
  const instant = new Date("2027-01-04T00:30:00Z");
  equal(mondayOf(calendarDate(instant, "UTC")), monday);
  equal(mondayOf(calendarDate(instant, "America/Los_Angeles")), "2026-12-28");
  equal(addDays(monday, 6), sunday);
  equal(addDays(monday, -7), "2026-12-28");
  deepEqual(summary([]).days.map((day) => day.date), [
    monday, tuesday, "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", sunday,
  ]);
});

test("keeps all four outcomes separate by day and by goal, including standalone plans", () => {
  const items = [
    activity("done", { goal_id: "goal", status: "completed" }),
    activity("partial", { goal_id: "goal" }),
    activity("skipped"),
    activity("missing"),
    activity("future", { due_date: tuesday }),
  ];
  const result = summary(items, [
    entry("done", monday, "done"), entry("partial", monday, "partly_done"), entry("skipped", monday, "skipped"),
  ], monday);

  deepEqual(result.days[0].totals, { planned: 4, done: 1, partly_done: 1, skipped: 1, notCheckedIn: 1 });
  deepEqual(result.days[1].totals, { planned: 1, done: 0, partly_done: 0, skipped: 0, notCheckedIn: 0 });
  deepEqual(result.goals.map(({ title, totals }) => [title, totals]), [
    ["No goal", { planned: 3, done: 0, partly_done: 0, skipped: 1, notCheckedIn: 1 }],
    ["Study", { planned: 2, done: 1, partly_done: 1, skipped: 0, notCheckedIn: 0 }],
  ]);
});

test("weekly habits contribute one goal target and no fixed daily plan slots", () => {
  const habit = activity("Flexible habit", {
    type: "habit", repeat_mode: "weekly", times_per_week: 3, start_date: tuesday,
  });
  const entries = [entry(habit.id, tuesday, "done"), entry(habit.id, sunday, "partly_done")];
  const result = summary([habit], entries, "2027-01-11");
  equal(result.days.every((day) => day.totals.planned === 0), true);
  equal(result.days[1].totals.done, 1);
  equal(result.days[6].totals.partly_done, 1);
  equal(result.targets[0].unlogged, 1);
  deepEqual(result.goals[0].totals, { planned: 3, done: 1, partly_done: 1, skipped: 0, notCheckedIn: 1 });
  equal(summary([habit], entries).goals[0].totals.notCheckedIn, 0);
});

test("daily and weekday habits respect date ranges, selected weekdays, and when they were created", () => {
  const result = summary([
    activity("Monday and Sunday", { type: "habit", repeat_mode: "weekdays", weekdays: [1, 7], createdDate: tuesday }),
    activity("Two days", { type: "habit", repeat_mode: "daily", start_date: tuesday, end_date: "2027-01-06" }),
    activity("Course", { type: "course", end_date: sunday }),
    activity("Video", { type: "video", end_date: sunday }),
  ]);
  deepEqual(result.days.map((day) => day.totals.planned), [0, 1, 1, 0, 0, 0, 3]);
});

test("keeps past check-ins visible after moves, completion, and archive and counts them on their actual dates", () => {
  const result = summary([
    activity("rescheduled", { due_date: "2027-01-18", start_date: "2027-01-15" }),
    activity("archived", { status: "archived" }),
    activity("completed", { status: "completed" }),
  ], [
    entry("rescheduled", monday, "partly_done"), entry("archived", tuesday, "skipped"),
    entry("completed", tuesday, "done"), entry("rescheduled", "2027-01-11", "done"),
  ]);
  equal(result.days[0].totals.partly_done, 1);
  equal(result.days[0].totals.notCheckedIn, 1);
  equal(result.days[1].totals.skipped, 1);
  equal(result.days[1].totals.done, 1);
  equal(result.goals[0].totals.done, 1);
});

test("the activity matrix shows local check-in dates, plans and blanks grouped by goal", () => {
  const result = summary([
    activity("linked", { goal_id: "goal" }),
    activity("standalone", { due_date: tuesday }),
    activity("flexible", { type: "habit", repeat_mode: "weekly", times_per_week: 3 }),
  ], [entry("linked", tuesday, "partly_done"), entry("flexible", sunday, "done")]);
  deepEqual(result.goals.map(({ title, rows }) => [title, rows.map(({ id, cells }) => [id, cells])]), [
    ["No goal", [
      ["standalone", [null, "planned", null, null, null, null, null]],
      ["flexible", [null, null, null, null, null, null, "done"]],
    ]],
    ["Study", [["linked", ["planned", "partly_done", null, null, null, null, null]]]],
  ]);
});
