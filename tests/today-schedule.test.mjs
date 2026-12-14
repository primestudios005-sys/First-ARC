import { deepEqual, equal } from "node:assert/strict";
import { test } from "node:test";
import { calendarDate, scheduleForToday } from "../app/today/schedule.ts";

const monday = "2027-01-04";
const tuesday = "2027-01-05";

function activity(title, fields = {}) {
  return {
    title, type: "task", status: "active", start_date: "2027-01-01",
    end_date: null, due_date: null, repeat_mode: null, weekdays: null, watched: false,
    ...fields,
  };
}

test("puts yesterday in Overdue, today in Due today, and leaves tomorrow out", () => {
  const yesterday = activity("Yesterday", { due_date: "2027-01-03" });
  const today = activity("Today", { due_date: monday });
  const tomorrow = activity("Tomorrow", { due_date: tuesday });
  const older = activity("Old video", { type: "video", end_date: "2027-01-02" });
  const result = scheduleForToday([tomorrow, yesterday, older, today], monday);

  deepEqual(result.overdue.map(({ activity, daysLate }) => [activity.title, daysLate]), [
    ["Old video", 2],
    ["Yesterday", 1],
  ]);
  deepEqual(result.dueToday, [today]);
});

test("uses Monday as day one and shows a selected weekday habit only on its selected days", () => {
  const habit = activity("Practice", { type: "habit", repeat_mode: "weekdays", weekdays: [1, 7] });
  deepEqual(scheduleForToday([habit], "2027-01-03").dueToday, [habit]);
  deepEqual(scheduleForToday([habit], monday).dueToday, [habit]);
  deepEqual(scheduleForToday([habit], tuesday).dueToday, []);
});

test("shows a weekly target each day while active and respects habit start and end dates", () => {
  const habit = activity("Practise three times", {
    type: "habit", start_date: monday, end_date: tuesday, repeat_mode: "weekly", times_per_week: 3,
  });
  deepEqual(scheduleForToday([habit], "2027-01-03").dueToday, []);
  deepEqual(scheduleForToday([habit], monday).dueToday, [habit]);
  deepEqual(scheduleForToday([habit], tuesday).dueToday, [habit]);
  equal(scheduleForToday([habit], "2027-01-06").overdue[0].daysLate, 1);
  const daily = activity("Daily", { type: "habit", repeat_mode: "daily" });
  deepEqual(scheduleForToday([daily], monday).dueToday, [daily]);
  deepEqual(scheduleForToday([daily], tuesday).dueToday, [daily]);
});

test("uses the user’s date when it differs from the server date near midnight", () => {
  const instant = new Date("2027-01-05T00:30:00Z");
  const item = activity("Monday task", { due_date: monday });
  const userDate = calendarDate(instant, "America/Los_Angeles");
  const serverDate = calendarDate(instant, "UTC");
  equal(userDate, monday);
  equal(serverDate, tuesday);
  deepEqual(scheduleForToday([item], userDate).dueToday, [item]);
  equal(scheduleForToday([item], serverDate).overdue[0].daysLate, 1);
});

test("includes courses and unwatched videos ending today and excludes inactive, future, and watched items", () => {
  const course = activity("Course", { type: "course", end_date: monday });
  const video = activity("Video", { type: "video", end_date: monday });
  const watched = activity("Watched", { type: "video", end_date: "2027-01-03", watched: true });
  const completed = activity("Completed", { status: "completed", due_date: "2027-01-03" });
  const archived = activity("Archived", { status: "archived", due_date: monday });
  const future = activity("Future", { start_date: tuesday, due_date: monday });
  const schedule = scheduleForToday([video, watched, completed, archived, future, course], monday);
  deepEqual(schedule.overdue, []);
  deepEqual(schedule.dueToday, [course, video]);
});

test("puts an activity past either deadline in Overdue only, using the first missed date", () => {
  const task = activity("Task", { end_date: "2027-01-02", due_date: monday });
  const both = activity("Two deadlines", { end_date: "2027-01-03", due_date: "2027-01-02" });
  const schedule = scheduleForToday([task, both], monday);
  deepEqual(schedule.dueToday, []);
  deepEqual(schedule.overdue.map((entry) => entry.daysLate), [2, 2]);
});
