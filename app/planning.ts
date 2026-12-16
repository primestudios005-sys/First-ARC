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
export type WeekCell = WeekCheckIn["status"] | "planned" | null;

export type Totals = { planned: number; done: number; partly_done: number; skipped: number; notCheckedIn: number };

const midnight = (date: string) => new Date(date + "T00:00:00Z");
function weekdayOf(date: string) {
  return midnight(date).getUTCDay() || 7;
}

function planStart(activity: WeekActivity) {
  return activity.start_date > activity.createdDate ? activity.start_date : activity.createdDate;
}

function includesHabitDate(activity: WeekActivity, date: string) {
  return date >= planStart(activity) && (activity.end_date === null || date <= activity.end_date);
}

function deadline(activity: WeekActivity) {
  return activity.type === "task" ? activity.due_date ?? activity.end_date : activity.end_date;
}

function isFixedPlanDay(activity: WeekActivity, date: string) {
  if (date < planStart(activity)) return false;
  if (activity.type !== "habit") return date === deadline(activity);
  if (!includesHabitDate(activity, date)) return false;
  return activity.repeat_mode === "daily" ||
    (activity.repeat_mode === "weekdays" && !!activity.weekdays?.includes(weekdayOf(date)));
}

const blank = (): Totals => ({ planned: 0, done: 0, partly_done: 0, skipped: 0, notCheckedIn: 0 });

export function addDays(date: string, days: number) {
  const value = midnight(date);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function mondayOf(date: string) {
  const weekday = weekdayOf(date);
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
  const byGoal = new Map<string | null, { goalId: string | null; title: string; totals: Totals; rows: { id: string; title: string; cells: WeekCell[] }[] }>();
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
    const group = byGoal.get(goalId) ?? { goalId, title: goalTitle, totals: blank(), rows: [] };
    const flexible = activity.type === "habit" && activity.repeat_mode === "weekly";
    let hasPlan = false;
    const cells: WeekCell[] = days.map(({ date }) => recorded.find((entry) => entry.local_date === date)?.status ?? null);

    for (const entry of recorded) {
      const totals = dayTotals.get(entry.local_date);
      if (totals) totals[entry.status]++;
      group.totals[entry.status]++;
    }

    if (activity.status !== "archived") {
      if (flexible && activity.status === "active" && activity.times_per_week && days.some((day) => includesHabitDate(activity, day.date))) {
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
          if (activity.type === "habit" && activity.status !== "active") continue;
          if (!isFixedPlanDay(activity, day.date)) continue;
          hasPlan = true;
          cells[index] ??= "planned";
          day.totals.planned++;
          group.totals.planned++;
          if (day.date <= today && !recordedDates.has(day.date)) {
            day.totals.notCheckedIn++;
            group.totals.notCheckedIn++;
          }
        }
      }
    }

    if (hasPlan || recorded.length > 0) {
      if (cells.some((cell) => cell !== null)) group.rows.push({ id: activity.id, title: activity.title, cells });
      byGoal.set(goalId, group);
    }
  }

  return {
    days,
    goals: [...byGoal.values()].sort((left, right) => left.title.localeCompare(right.title)),
    targets: targets.sort((left, right) => left.title.localeCompare(right.title)),
  };
}

export function currentStreak(today: string, activities: WeekActivity[], entries: WeekCheckIn[]) {
  const byId = new Map(activities.map((activity) => [activity.id, activity]));
  const earned = new Set<string>();

  for (const entry of entries) {
    if (entry.local_date > today || entry.status === "skipped") continue;
    const activity = byId.get(entry.activity_id);
    if (!activity) continue;
    const isFlexible = activity.type === "habit" && activity.repeat_mode === "weekly";
    const scheduled = isFlexible
      ? includesHabitDate(activity, entry.local_date)
      : isFixedPlanDay(activity, entry.local_date);
    if (scheduled) earned.add(entry.local_date);
  }

  if (earned.size === 0) return 0;
  const earnedDays = [...earned].sort();
  let lastMiss = addDays(earnedDays[0], -1);
  const yesterday = addDays(today, -1);

  for (const activity of activities) {
    if (activity.status === "archived") continue;
    if (activity.type !== "habit") {
      const day = deadline(activity);
      if (day && day > lastMiss && day <= yesterday && isFixedPlanDay(activity, day) && !earned.has(day)) lastMiss = day;
      continue;
    }

    // A flexible weekly target has no fixed day that can be missed.
    if (activity.status !== "active" || activity.repeat_mode === "weekly") continue;
    const end = activity.end_date && activity.end_date < yesterday ? activity.end_date : yesterday;
    const start = planStart(activity);
    for (let day = end; day >= start && day > lastMiss; day = addDays(day, -1)) {
      if (isFixedPlanDay(activity, day) && !earned.has(day)) {
        lastMiss = day;
        break;
      }
    }
  }

  return earnedDays.filter((day) => day > lastMiss).length;
}

export function recentMissedHabitDays(today: string, activities: WeekActivity[], entries: WeekCheckIn[]) {
  const done = new Set(entries.filter((entry) => entry.status !== "skipped")
    .map((entry) => `${entry.activity_id}:${entry.local_date}`));
  const dates = Array.from({ length: 7 }, (_, index) => addDays(today, -index - 1));
  const missed = new Map<string, string>();

  for (const activity of activities) {
    if (activity.type !== "habit" || activity.status !== "active" || activity.repeat_mode === "weekly") continue;
    const day = dates.find((date) => isFixedPlanDay(activity, date) && !done.has(`${activity.id}:${date}`));
    if (day) missed.set(activity.id, day);
  }
  return missed;
}

export type PlanChange = Partial<Pick<WeekActivity,
  "start_date" | "end_date" | "due_date" | "status" | "repeat_mode" | "weekdays" | "times_per_week">>;

type AdjustableActivity = Pick<WeekActivity, "type" | "end_date" | "repeat_mode" | "weekdays" | "times_per_week">;

export function rescheduleActivity(activity: AdjustableActivity, date: string, today: string): PlanChange | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today) return null;
  const calendarDate = midnight(date);
  if (!Number.isFinite(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== date) return null;

  if (activity.type === "task") {
    return { due_date: date, end_date: activity.end_date && activity.end_date < date ? date : activity.end_date };
  }
  if (activity.type === "course" || activity.type === "video") return { end_date: date };

  // Keep the repeat pattern and make sure a bounded habit has at least one eligible day.
  const first = activity.repeat_mode === "weekdays"
    ? Array.from({ length: 7 }, (_, offset) => addDays(date, offset))
      .find((day) => activity.weekdays?.includes(weekdayOf(day)))
    : date;
  if (!first || !/^\d{4}-\d{2}-\d{2}$/.test(first)) return null;
  return { start_date: date, end_date: activity.end_date && activity.end_date < first ? first : activity.end_date };
}

export function fixedHabitDays(activity: AdjustableActivity) {
  if (activity.type !== "habit") return [];
  if (activity.repeat_mode === "daily") return [1, 2, 3, 4, 5, 6, 7];
  return activity.repeat_mode === "weekdays" ? activity.weekdays ?? [] : [];
}

export function reduceHabit(activity: AdjustableActivity, choice: number[] | number): PlanChange | null {
  if (activity.type !== "habit") return null;
  if (typeof choice === "number") {
    if (activity.repeat_mode !== "weekly" || !activity.times_per_week
      || !Number.isInteger(choice) || choice < 1 || choice >= activity.times_per_week) return null;
    return { times_per_week: choice };
  }

  const current = fixedHabitDays(activity);
  const chosen = [...new Set(choice)].sort((left, right) => left - right);
  if (!chosen.length || chosen.length >= current.length || chosen.some((day) => !current.includes(day))) return null;
  return { repeat_mode: "weekdays", weekdays: chosen, times_per_week: null };
}
