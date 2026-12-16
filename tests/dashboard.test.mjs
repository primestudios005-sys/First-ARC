import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";

register(new URL("data:text/javascript," + encodeURIComponent(`
  export function resolve(specifier, context, nextResolve) {
    if (context.parentURL?.endsWith("/dashboard/summary.ts") && ["../planning", "../today/schedule"].includes(specifier)) {
      return nextResolve(specifier + ".ts", context);
    }
    return nextResolve(specifier, context);
  }
`)));
const { dashboardSummary, coverageLabel } = await import("../app/dashboard/summary.ts");
const { summarizeWeek, weekTotals } = await import("../app/planning.ts");

const today = "2026-12-16";
const monday = "2026-12-14";
const item = (id, fields = {}) => ({
  id, title: id, goal_id: null, type: "task", status: "active", start_date: "2026-12-01",
  createdDate: "2026-12-01", end_date: null, due_date: today, repeat_mode: null,
  weekdays: null, times_per_week: null, watched: false, ...fields,
});
const goal = { id: "goal", title: "Study", status: "active", target_date: null, milestones: [] };
const entry = (activity_id, status, local_date = today) => ({ activity_id, local_date, status });

test("no schedules or check-ins produce no planned target", () => {
  const result = dashboardSummary(today, [], [], []);
  assert.equal(result.totals.planned, 0);
  assert.equal(result.dueToday.length, 0);
  assert.equal(result.hasStandalone, false);
  assert.equal(result.streak, 0);
});

test("arc uses Week totals with every outcome, a flexible target, overdue work, and a goal without a plan", () => {
  const activities = [
    item("done", { status: "completed" }), item("partial"), item("skipped"), item("unlogged"),
    item("late", { due_date: monday }), item("habit", { type: "habit", repeat_mode: "weekly", times_per_week: 2 }),
  ];
  const entries = [entry("done", "done"), entry("partial", "partly_done"), entry("skipped", "skipped"), entry("habit", "done", monday)];
  const result = dashboardSummary(today, activities, entries, [goal]);
  assert.deepEqual(result.totals, weekTotals(summarizeWeek({ monday, today, activities, entries, goals: [goal] }).goals));
  assert.deepEqual(result.totals, { planned: 7, done: 2, partly_done: 1, skipped: 1, notCheckedIn: 2 });
  assert.equal(result.overdue[0].title, "late");
  assert.equal(result.dueToday.find(({ id }) => id === "done").state, "done");
  assert.equal(result.hasStandalone, true);
  assert.equal(result.week.goals.some(({ goalId }) => goalId === "goal"), false);
  assert.equal(coverageLabel(7, 2, 1), "3 of 7 covered, 2 done and 1 partly done");
});

test("a week with no check-ins keeps its plan and recognises a missed streak day", () => {
  const activity = item("daily", { type: "habit", repeat_mode: "daily", start_date: monday, goal_id: "goal" });
  assert.equal(dashboardSummary(today, [activity], [], [goal]).totals.planned, 7);
  const missed = dashboardSummary(today, [activity], [entry(activity.id, "partly_done", monday)], [goal]);
  assert.equal(missed.missedStreak, true);
  assert.equal(missed.hasStandalone, false);
});
