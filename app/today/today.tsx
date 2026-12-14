"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { button, panel, primary, types } from "../activities/activity-form";
import { useSupabase } from "../supabase";
import { calendarDate, scheduleForToday } from "./schedule";

import { describeTodayError, loadToday, type TodayActivity } from "./load-today";
import { loadCheckIns, splitCheckedIn, type CheckIn, type CheckInInput } from "./check-ins";
import CheckInControls from "./check-in-controls";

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
      className="block min-h-14 px-4 py-4 hover:underline focus-visible:outline-2 focus-visible:outline-silver sm:px-6">
      <span className="block font-semibold [overflow-wrap:anywhere]">{activity.title}</span>
      <span className="mt-1 block text-sm text-silver [overflow-wrap:anywhere]">
        {types[activity.type]}{activity.goalTitle ? ` · ${activity.goalTitle}` : ""}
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
  const [result, setResult] = useState<{ owner: string; date: string; activities: TodayActivity[]; entries: CheckIn[]; missingGoals: boolean }>();
  const [failure, setFailure] = useState<{ owner: string; date: string; reason: string }>();
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");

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

    let resource: "check_ins" | "activities" = "check_ins";
    void loadCheckIns(client, owner, date, controller.signal).then(async (entries) => {
      resource = "activities";
      const { activities, goalError } = await loadToday(client, owner, date, controller.signal, entries.map((entry) => entry.activity_id));
      if (controller.signal.aborted) return;
      if (goalError) console.error("[First Arc] Today goal lookup failed", describeTodayError(goalError, "goals"));
      setResult({ owner, date, entries, activities, missingGoals: !!goalError });
      setFailure(undefined);
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      const diagnostic = describeTodayError(error, resource);
      console.error("[First Arc] Today request failed", diagnostic);
      setFailure({ owner, date, reason: diagnostic.reason });
    });
    return () => controller.abort();
  }, [client, userId, today, revision]);

  const current = result && result.owner === userId && result.date === today ? result : null;
  const reason = failure && failure.owner === userId && failure.date === today ? failure.reason : null;
  const groups = current ? splitCheckedIn(current.activities, current.entries) : null;
  const schedule = groups && today ? scheduleForToday(groups.scheduled, today) : null;

  async function saveCheckIn(activityId: string, value: CheckInInput | null) {
    if (!client || !userId || !today || browserDate() !== today) return false;
    try {
      const { error } = await client.rpc("set_activity_check_in", {
        p_activity_id: activityId,
        p_local_date: today,
        p_status: value?.status ?? null,
        p_note: value?.note ?? null,
        p_learned: value?.learned ?? null,
      });
      if (error) throw error;
      setRevision((revision) => revision + 1);
      setNotice(value ? "Check-in saved." : "Check-in undone.");
      return true;
    } catch (error) {
      console.error("[First Arc] Check-in request failed", describeTodayError(error, "check_ins"));
      return false;
    }
  }

  function activityCard(activity: TodayActivity, daysLate?: number, entry?: CheckIn) {
    return <li key={`${userId}:${today}:${activity.id}`} className={`${panel} p-0 sm:p-0`}>
      <ActivityLink activity={activity} daysLate={daysLate} />
      <CheckInControls activity={activity} entry={entry}
        onChange={(value) => saveCheckIn(activity.id, value)} />
    </li>;
  }

  return (
    <>
      <h1 className="mb-4 text-3xl font-semibold">Today</h1>
      <details className={`mb-5 ${panel} py-2`}>
        <summary className="min-h-11 cursor-pointer py-2.5">Help with today <span aria-hidden="true">?</span></summary>
        <div className="space-y-2 pb-2 text-silver">
          <p>Overdue shows active activities with a deadline that has passed. Due today shows activities and habits scheduled for today.</p>
          <p>Tap an activity to edit it, or choose Done, Partly done, or Skipped to check in. Saved check-ins stay visible here today.</p>
        </div>
      </details>
      {notice && <p role="status" className="mb-4">{notice}</p>}
      {client === null || userId === null ? (
        <section className={panel}>
          <p className="mb-4">Sign in to see what’s on your plan today.</p>
          <Link className={primary} href="/">Go to sign-in</Link>
        </section>
      ) : reason ? (
        <div className={panel}>
          <p role="alert">Could not load Today. {reason}</p>
          <button className={`mt-3 ${button}`} onClick={() => {
            setFailure(undefined);
            setRevision((value) => value + 1);
          }}>Try again</button>
        </div>
      ) : !schedule ? (
        <p role="status">Loading today’s activities…</p>
      ) : schedule.overdue.length === 0 && schedule.dueToday.length === 0 && !groups?.checked.length ? (
        <p className={panel}>You’re all set for today. When an activity is due, it will appear here.</p>
      ) : (
        <div className="space-y-7">
          {current?.missingGoals && <p role="status" className="text-silver">Goal names could not be loaded. Your activities are still shown.</p>}
          {schedule.overdue.length > 0 && (
            <section aria-labelledby="overdue-heading">
              <h2 id="overdue-heading" className="text-xl font-semibold">Overdue</h2>
              <p className="mb-3 mt-1 text-silver">These activities are still on your plan. Open one if you’d like to adjust it.</p>
              <ul className="space-y-2">
                {schedule.overdue.map(({ activity, daysLate }) => activityCard(activity, daysLate))}
              </ul>
            </section>
          )}
          <section aria-labelledby="due-heading">
            <h2 id="due-heading" className="mb-3 text-xl font-semibold">Due today</h2>
            {schedule.dueToday.length ? (
              <ul className="space-y-2">
                {schedule.dueToday.map((activity) => activityCard(activity))}
              </ul>
            ) : <p className="text-silver">Nothing new is due today.</p>}
          </section>
          {!!groups?.checked.length && (
            <section aria-labelledby="check-ins-heading">
              <h2 id="check-ins-heading" className="mb-3 text-xl font-semibold">Checked in today</h2>
              <ul className="space-y-2">
                {groups.checked.map(({ activity, entry }) => activityCard(activity, undefined, entry))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
