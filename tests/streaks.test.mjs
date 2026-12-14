import { equal } from "node:assert/strict";
import { test } from "node:test";
import { currentStreak } from "../app/planning.ts";
import { calendarDate } from "../app/today/schedule.ts";

const friday = "2027-01-01";
const saturday = "2027-01-02";
const monday = "2027-01-04";
const tuesday = "2027-01-05";
const wednesday = "2027-01-06";

function habit(id, options = {}) {
  return {
    id, title: id, type: "habit", status: "active", goal_id: null,
    createdDate: friday, start_date: friday, end_date: null, due_date: null,
    repeat_mode: "weekdays", weekdays: [1, 2, 3, 4, 5], times_per_week: null, ...options,
  };
}

function check(activity_id, local_date, status = "done") {
  return { activity_id, local_date, status };
}

test("counts one day per local date; Done and Partly done both qualify", () => {
  const activities = [habit("a"), habit("b")];
  const entries = [check("a", friday), check("b", friday, "partly_done"), check("a", monday, "partly_done")];
  equal(currentStreak(monday, activities, entries), 2);
});

test("unscheduled weekend days neither break nor add to a streak", () => {
  const activity = habit("weekday");
  equal(currentStreak(saturday, [activity], [
    check(activity.id, friday), check(activity.id, saturday),
  ]), 1);
  equal(currentStreak(monday, [activity], [check(activity.id, friday)]), 1);
});

test("a missed scheduled day breaks the streak after it ends in the user's time zone", () => {
  const activity = habit("weekday");
  const entries = [check(activity.id, friday), check(activity.id, monday, "skipped")];
  const nearMidnight = new Date("2027-01-05T00:05:00Z");
  equal(currentStreak(calendarDate(nearMidnight, "America/Los_Angeles"), [activity], entries), 1);
  equal(currentStreak(calendarDate(nearMidnight, "UTC"), [activity], entries), 0);
  equal(currentStreak(tuesday, [activity], [...entries, check(activity.id, tuesday)]), 1);
});

test("a qualifying check-in covers the scheduled day even if other activities were skipped", () => {
  const activities = [habit("a"), habit("b")];
  equal(currentStreak(tuesday, activities, [
    check("a", friday), check("a", monday, "skipped"), check("b", monday, "done"),
  ]), 2);
});

test("undo or Skipped removes the only qualifying entry, and completed tasks still earn their planned days", () => {
  const task = { ...habit("task"), type: "task", status: "completed", due_date: monday };
  const activity = habit("weekday");
  const activities = [task, activity];
  equal(currentStreak(tuesday, activities, [check(activity.id, friday), check(task.id, monday)]), 2);
  equal(currentStreak(tuesday, activities, [check(activity.id, friday), check(task.id, monday, "skipped")]), 0);
  equal(currentStreak(tuesday, activities, [check(activity.id, friday)]), 0);
});

test("flexible habits can earn a day without imposing fixed missed days", () => {
  const flexible = habit("flexible", { repeat_mode: "weekly", weekdays: null, times_per_week: 3 });
  equal(currentStreak(wednesday, [flexible], [
    check(flexible.id, friday), check(flexible.id, tuesday, "partly_done"),
  ]), 2);
});

test("archiving keeps matching check-ins but does not create future misses", () => {
  const archived = habit("archived", { status: "archived", repeat_mode: "daily", weekdays: null });
  equal(currentStreak(wednesday, [archived], [check(archived.id, friday)]), 1);
});

test("an overdue task earns no day outside its planned date and future check-ins are ignored", () => {
  const task = { ...habit("task"), type: "task", status: "completed", due_date: friday };
  equal(currentStreak(monday, [task], [check(task.id, monday), check(task.id, tuesday)]), 0);
});
