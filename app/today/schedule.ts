import type { Activity } from "../activities/activity-form";

type ScheduleFields = Pick<Activity,
  "type" | "status" | "start_date" | "end_date" | "due_date" | "repeat_mode" | "weekdays" | "watched">;

export function calendarDate(instant: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, calendar: "gregory", numberingSystem: "latn", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(instant);
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value).join("-");
}

const millisecondsPerDay = 86_400_000;

// Dates in the database are calendar dates. UTC here is only for calendar arithmetic.
function calendarMidnight(date: string) {
  return new Date(date + "T00:00:00Z");
}

export function scheduleForToday<T extends ScheduleFields & { title: string }>(activities: T[], today: string) {
  const overdue: { activity: T; deadline: string; daysLate: number }[] = [];
  const dueToday: T[] = [];
  const todayMidnight = calendarMidnight(today);
  const weekday = todayMidnight.getUTCDay() || 7;

  for (const activity of activities) {
    if (activity.status !== "active" || activity.start_date > today || (activity.type === "video" && activity.watched)) continue;

    const deadlines = [activity.due_date, activity.end_date]
      .filter((date): date is string => date !== null && date < today)
      .sort();
    const deadline = deadlines[0];
    if (deadline) {
      const daysLate = (todayMidnight.getTime() - calendarMidnight(deadline).getTime()) / millisecondsPerDay;
      overdue.push({ activity, deadline, daysLate });
      continue;
    }

    if (activity.type === "task") {
      if (activity.due_date === today) dueToday.push(activity);
    } else if (activity.type === "habit") {
      const scheduled = activity.repeat_mode === "daily" || activity.repeat_mode === "weekly"
        || (activity.repeat_mode === "weekdays" && activity.weekdays?.includes(weekday));
      if (scheduled) dueToday.push(activity);
    } else if (activity.end_date === today) {
      dueToday.push(activity);
    }
  }

  overdue.sort((left, right) => left.deadline.localeCompare(right.deadline)
    || left.activity.title.localeCompare(right.activity.title));
  dueToday.sort((left, right) => left.title.localeCompare(right.title));
  return { overdue, dueToday };
}
