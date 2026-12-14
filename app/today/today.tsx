"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { button, panel, primary, types, type Activity } from "../activities/activity-form";
import { useSupabase } from "../supabase";
import { calendarDate, scheduleForToday } from "./schedule";

type TodayActivity = Pick<Activity,
  "id" | "title" | "type" | "status" | "start_date" | "end_date" | "due_date" |
  "repeat_mode" | "weekdays" | "times_per_week" | "watched"
> & { goal: { title: string } | null };

const columns = "id,title,type,status,start_date,end_date,due_date,repeat_mode,weekdays,times_per_week,watched,goal:goals!activities_goal_owner_fk(title)";
const pageSize = 200;

function subscribeToDate(refresh: () => void) {
  const interval = window.setInterval(refresh, 15_000);
  window.addEventListener("focus", refresh);
  return () => {
    window.clearInterval(interval);
    window.removeEventListener("focus", refresh);
  };
}

function browserDate() {
  return calendarDate(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
}

function ActivityLink({ activity, daysLate }: { activity: TodayActivity; daysLate?: number }) {
  const weeklyTarget = activity.type === "habit" && activity.repeat_mode === "weekly" ? activity.times_per_week : null;
  return (
    <Link href={`/activities?edit=${activity.id}`}
      className={`${panel} block min-h-14 hover:border-silver/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-silver`}>
      <span className="block font-semibold [overflow-wrap:anywhere]">{activity.title}</span>
      <span className="mt-1 block text-sm text-silver [overflow-wrap:anywhere]">
        {types[activity.type]}{activity.goal ? ` · ${activity.goal.title}` : ""}
      </span>
      {daysLate !== undefined ? (
        <span className="mt-2 block border-l-2 border-crimson pl-2 text-sm text-ink">
          {daysLate} {daysLate === 1 ? "day" : "days"} overdue
        </span>
      ) : weeklyTarget !== null && (
        <span className="mt-2 block text-sm text-silver">
          {weeklyTarget} {weeklyTarget === 1 ? "time" : "times"} this week
        </span>
      )}
    </Link>
  );
}

export default function Today() {
  const client = useSupabase();
  const [userId, setUserId] = useState<string | null>();
  const today = useSyncExternalStore<string | null>(subscribeToDate, browserDate, () => null);
  const [result, setResult] = useState<{ owner: string; date: string; activities: TodayActivity[] }>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (!client || !userId || !today) return;
    const owner = userId;
    const date = today;
    const controller = new AbortController();

    async function load() {
      if (!client) return;
      const activities: TodayActivity[] = [];

      for (let offset = 0; !controller.signal.aborted; offset += pageSize) {
        const { data, error } = await client.from("activities").select(columns)
          .eq("user_id", owner).eq("status", "active").lte("start_date", date)
          .order("id").range(offset, offset + pageSize - 1).abortSignal(controller.signal)
          .returns<TodayActivity[]>();
        if (controller.signal.aborted) return;
        if (error) throw error;
        activities.push(...data);
        if (data.length < pageSize) break;
      }

      if (!controller.signal.aborted) {
        setResult({ owner, date, activities });
        setFailed(false);
      }
    }

    void load().catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [client, userId, today, revision]);

  const activities = result && result.owner === userId && result.date === today ? result.activities : null;
  const schedule = activities && today ? scheduleForToday(activities, today) : null;

  return (
    <>
      <h1 className="mb-4 text-3xl font-semibold">Today</h1>
      <details className={`mb-5 ${panel} py-2`}>
        <summary className="min-h-11 cursor-pointer py-2.5">Help with today <span aria-hidden="true">?</span></summary>
        <div className="space-y-2 pb-2 text-silver">
          <p>Overdue shows active activities with a deadline that has passed. Due today shows activities and habits scheduled for today.</p>
          <p>Tap an activity to edit it. Habits with a weekly target appear each day. Weeks start on Monday.</p>
        </div>
      </details>
      {client === null || userId === null ? (
        <section className={panel}>
          <p className="mb-4">Sign in to see what’s on your plan today.</p>
          <Link className={primary} href="/">Go to sign-in</Link>
        </section>
      ) : failed ? (
        <div className={panel}>
          <p role="alert">Could not load Today. Check your connection and try again.</p>
          <button className={`mt-3 ${button}`} onClick={() => {
            setFailed(false);
            setRevision((value) => value + 1);
          }}>Try again</button>
        </div>
      ) : !schedule ? (
        <p role="status">Loading today’s activities…</p>
      ) : schedule.overdue.length === 0 && schedule.dueToday.length === 0 ? (
        <p className={panel}>You’re all set for today. When an activity is due, it will appear here.</p>
      ) : (
        <div className="space-y-7">
          {schedule.overdue.length > 0 && (
            <section aria-labelledby="overdue-heading">
              <h2 id="overdue-heading" className="text-xl font-semibold">Overdue</h2>
              <p className="mb-3 mt-1 text-silver">These activities are still on your plan. Open one if you’d like to adjust it.</p>
              <ul className="space-y-2">
                {schedule.overdue.map(({ activity, daysLate }) => (
                  <li key={activity.id}><ActivityLink activity={activity} daysLate={daysLate} /></li>
                ))}
              </ul>
            </section>
          )}
          <section aria-labelledby="due-heading">
            <h2 id="due-heading" className="mb-3 text-xl font-semibold">Due today</h2>
            {schedule.dueToday.length ? (
              <ul className="space-y-2">
                {schedule.dueToday.map((activity) => <li key={activity.id}><ActivityLink activity={activity} /></li>)}
              </ul>
            ) : <p className="text-silver">Nothing new is due today.</p>}
          </section>
        </div>
      )}
    </>
  );
}
