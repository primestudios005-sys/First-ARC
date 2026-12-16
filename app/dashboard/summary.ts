import { addDays, currentStreak, mondayOf, summarizeWeek, weekTotals, type WeekActivity, type WeekCheckIn } from "../planning";
import { scheduleForToday } from "../today/schedule";

export type DashboardGoal = {
  id: string;
  title: string;
  status: "active" | "completed" | "archived";
  target_date: string | null;
  milestones: { completed: boolean }[];
};

export function dashboardSummary(today: string, activities: (WeekActivity & { watched: boolean })[],
  entries: WeekCheckIn[], goals: DashboardGoal[]) {
  const monday = mondayOf(today);
  const source = { today, activities, entries, goals };
  const week = summarizeWeek({ ...source, monday });
  const previousWeek = summarizeWeek({ ...source, monday: addDays(monday, -7) });
  const totals = weekTotals(week.goals);
  const scheduled = scheduleForToday(activities, today);
  const checked = new Map(entries.filter((entry) => entry.local_date === today)
    .map((entry) => [entry.activity_id, entry.status]));
  const overdue = scheduled.overdue.map(({ activity }) => ({
    id: activity.id, title: activity.title, state: checked.get(activity.id) ?? "Overdue",
  }));
  const dueToday = scheduled.dueToday.map((activity) => ({
    id: activity.id, title: activity.title, state: checked.get(activity.id) ?? "Due today",
  }));
  const listed = new Set([...overdue, ...dueToday].map(({ id }) => id));
  for (const activity of activities) {
    const status = checked.get(activity.id);
    if (status && !listed.has(activity.id)) dueToday.push({ id: activity.id, title: activity.title, state: status });
  }

  const streak = currentStreak(today, activities, entries);
  return {
    week, totals, overdue, dueToday, streak,
    outstandingToday: [...overdue, ...dueToday].filter(({ state }) => state === "Due today").length,
    outstandingOverdue: overdue.filter(({ state }) => state === "Overdue").length,
    activeGoals: goals.filter(({ status }) => status === "active"),
    completedGoals: goals.filter(({ status }) => status === "completed").length,
    hasStandalone: activities.some(({ goal_id, status }) => goal_id === null && status === "active") || week.goals.some(({ goalId }) => goalId === null),
    activeActivities: activities.filter(({ status }) => status === "active").length,
    missedStreak: streak === 0 && currentStreak(addDays(today, -1), activities, entries) > 0,
    previousWeekHadPlans: previousWeek.goals.length > 0,
  };
}

export function coverageLabel(planned: number, done: number, partlyDone: number) {
  return `${done + partlyDone} of ${planned} covered, ${done} done and ${partlyDone} partly done`;
}
