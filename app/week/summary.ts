export type WeekActivity = {
  id: string;
  title: string;
  goal_id: string | null;
  type: "task" | "habit" | "course" | "video";
  status: "active" | "completed" | "archived";
  start_date: string;
  end_date: string | null;
  due_date: string | null;
  repeat_mode: "daily" | "weekdays" | "weekly" | null;
  weekdays: number[] | null;
  times_per_week: number | null;
  createdDate: string;
};

export type WeekCheckIn = {
  activity_id: string;
  local_date: string;
  status: "done" | "partly_done" | "skipped";
};
export type WeekGoal = { id: string; title: string };
export type Totals = { planned: number; done: number; partly_done: number; skipped: number; notCheckedIn: number };

const midnight = (date: string) => new Date(date + "T00:00:00Z");
const blank = (): Totals => ({ planned: 0, done: 0, partly_done: 0, skipped: 0, notCheckedIn: 0 });

export function addDays(date: string, days: number) {
  const value = midnight(date);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function mondayOf(date: string) {
  const weekday = midnight(date).getUTCDay() || 7;
  return addDays(date, 1 - weekday);
}

export function summarizeWeek({
  monday, today, activities, entries, goals,
}: {
  monday: string;
  today: string;
  activities: WeekActivity[];
  entries: WeekCheckIn[];
  goals: WeekGoal[];
}) {
  const days = Array.from({ length: 7 }, (_, offset) => ({
    date: addDays(monday, offset), totals: blank(),
  }));
  const sunday = days[6].date;
  const dayTotals = new Map(days.map((day) => [day.date, day.totals]));
  const goalNames = new Map(goals.map((goal) => [goal.id, goal.title]));
  const byGoal = new Map<string | null, { goalId: string | null; title: string; totals: Totals }>();
  const byActivity = new Map<string, WeekCheckIn[]>();
  const targets: { id: string; title: string; goalTitle: string; totals: Totals; unlogged: number }[] = [];

  for (const entry of entries) {
    if (!dayTotals.has(entry.local_date)) continue;
    const recorded = byActivity.get(entry.activity_id);
    if (recorded) recorded.push(entry);
    else byActivity.set(entry.activity_id, [entry]);
  }

  for (const activity of activities) {
    const recorded = byActivity.get(activity.id) ?? [];
    const recordedDates = new Set(recorded.map((entry) => entry.local_date));
    const goalId = activity.goal_id;
    const goalTitle = goalId === null ? "No goal" : goalNames.get(goalId) ?? "Goal unavailable";
    const group = byGoal.get(goalId) ?? { goalId, title: goalTitle, totals: blank() };
    const start = activity.start_date > activity.createdDate ? activity.start_date : activity.createdDate;
    const inRange = (date: string) => date >= start && (activity.end_date === null || date <= activity.end_date);
    const flexible = activity.type === "habit" && activity.repeat_mode === "weekly";
    let hasPlan = false;

    for (const entry of recorded) {
      const totals = dayTotals.get(entry.local_date);
      if (totals) totals[entry.status]++;
      group.totals[entry.status]++;
    }

    if (activity.status !== "archived") {
      if (flexible && activity.status === "active" && activity.times_per_week && days.some((day) => inRange(day.date))) {
        const totals = blank();
        totals.planned = activity.times_per_week;
        for (const entry of recorded) totals[entry.status]++;
        const unlogged = Math.max(0, totals.planned - recorded.length);
        if (sunday < today) {
          totals.notCheckedIn = unlogged;
          group.totals.notCheckedIn += unlogged;
        }
        group.totals.planned += totals.planned;
        targets.push({ id: activity.id, title: activity.title, goalTitle, totals, unlogged });
        hasPlan = true;
      } else if (!flexible) {
        for (const [index, day] of days.entries()) {
          if (day.date < start || (activity.type === "habit" && !inRange(day.date))) continue;
          const planned = activity.type === "habit"
            ? activity.status === "active" && (
                activity.repeat_mode === "daily" ||
                (activity.repeat_mode === "weekdays" && activity.weekdays?.includes(index + 1))
              )
            : day.date === (activity.type === "task" ? activity.due_date ?? activity.end_date : activity.end_date);
          if (!planned) continue;
          hasPlan = true;
          day.totals.planned++;
          group.totals.planned++;
          if (day.date <= today && !recordedDates.has(day.date)) {
            day.totals.notCheckedIn++;
            group.totals.notCheckedIn++;
          }
        }
      }
    }

    if (hasPlan || recorded.length > 0) byGoal.set(goalId, group);
  }

  return {
    days,
    goals: [...byGoal.values()].sort((left, right) => left.title.localeCompare(right.title)),
    targets: targets.sort((left, right) => left.title.localeCompare(right.title)),
  };
}
