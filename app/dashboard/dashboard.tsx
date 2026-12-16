"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { homeDescription, homeHeadline } from "../home-copy";
import { checkOnboarding } from "../onboarding/state";
import { useEffect, useState } from "react";
import { button, panel } from "../activities/activity-form";
import { GoalProgress } from "../goals/goal-progress";
import { loadAccountSettings, type AccountSettings } from "../settings/account-data";
import { useSupabase } from "../supabase";
import { useLocalDate } from "../use-local-date";
import { loadDashboard } from "./load-dashboard";
import WeeklyArc from "./weekly-arc";

type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
const longDate = new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });
const midnight = (value: string) => new Date(value + "T00:00:00Z");
const stateLabels: Record<string, string> = { done: "Done", partly_done: "Partly done", skipped: "Skipped" };
const quickActions = [["New goal", "/goals?new=1"], ["New activity", "/activities?new=1"], ["Check in", "/today"]] as const;
const quietLink = "inline-flex min-h-11 items-center text-sm underline underline-offset-4";

function Alignment({ data }: { data: DashboardData }) {
  const rows = new Map(data.week.goals.map((goal) => [goal.goalId, goal.totals]));
  const items = data.activeGoals.map((goal) => ({ id: goal.id, title: goal.title, goal }));
  const list = data.hasStandalone ? [...items, { id: null, title: "No goal", goal: null }] : items;
  return <section className="space-y-3" aria-labelledby="alignment-title">
    <h2 id="alignment-title" className="text-xl font-semibold">Goal alignment</h2>
    <p className="text-sm text-muted">See how many activities linked to each goal you planned and covered this week.</p>
    {list.length === 0 ? <p className="text-muted">No active goals yet.</p> : <ul className="space-y-3">
      {list.map(({ id, title, goal }) => {
        const totals = rows.get(id);
        const planned = totals?.planned ?? 0;
        const covered = (totals?.done ?? 0) + (totals?.partly_done ?? 0);
        return <li key={id ?? "standalone"} className={goal ? panel : "border-y border-line py-3"}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 basis-36">
              <h3 className="break-words font-semibold">{title}</h3>
              {goal && <p className="text-sm text-muted">{goal.target_date ? `Target ${shortDate.format(midnight(goal.target_date))}` : "No target date"}</p>}
              <p className="mt-2 text-sm">{planned || covered ? `${covered} covered · ${planned} planned` : "Nothing planned this week"}</p>
              {planned > 0 && <div aria-hidden="true" className="mt-2 h-1 bg-control">
                <div className="h-full bg-crimson" style={{ width: `${Math.min(100, covered * 100 / planned)}%` }} />
              </div>}
            </div>
            {goal && <GoalProgress goal={goal} />}
          </div>
        </li>;
      })}
    </ul>}
  </section>;
}

function DashboardContent({ data, today }: { data: DashboardData; today: string }) {
  const { totals } = data;
  const covered = totals.done + totals.partly_done;
  const left = Math.max(0, totals.planned - covered);
  const unplannedGoals = data.activeGoals.filter(({ id }) => !data.week.goals.some(({ goalId, totals }) => goalId === id && totals.planned > 0)).length;
  const needsReview = data.previousWeekHadPlans && !data.hasReview;
  const figures = [
    [data.streak, "Streak days"], [data.activeGoals.length, "Active goals"],
    [data.completedGoals, "Completed goals"], [data.activeActivities, "Active activities"],
  ] as const;
  const rows = [...data.overdue, ...data.dueToday];
  return <div className="space-y-9">
    <dl className="grid grid-cols-4 divide-x divide-line border-y border-line py-3">
      {figures.map(([value, label]) => <div className="min-w-0 px-1.5 text-center sm:px-3" key={label}>
        <dt className="text-xs text-muted sm:text-sm">{label}</dt>
        <dd className="mt-1 text-xl font-semibold tabular-nums sm:text-2xl">{value}</dd>
      </div>)}
    </dl>

    <section className="space-y-3" aria-labelledby="target-title">
      <h2 id="target-title" className="text-xl font-semibold">This week’s target</h2>
      <WeeklyArc planned={totals.planned} done={totals.done} partlyDone={totals.partly_done} />
      <ol className="mx-auto grid w-full max-w-80 grid-cols-7 gap-1 text-center text-xs text-muted" aria-label="Days this week">
        {data.week.days.map(({ date }) => <li key={date} className={date === today ? "border-t-2 border-crimson pt-1.5 font-semibold text-ink" : "border-t border-control pt-2"}>
          <time dateTime={date} aria-current={date === today ? "date" : undefined}>{weekday.format(midnight(date))}</time>
        </li>)}
      </ol>
      {totals.planned > 0 ? <p className="text-center text-sm">{left} left this week · {data.outstandingToday} due today</p>
        : <p className="text-center text-sm">Nothing is scheduled this week. <Link className={quietLink} href="/activities?new=1">Plan an activity</Link></p>}
      <dl className="grid grid-cols-2 gap-2 border-y border-line py-3 text-sm sm:grid-cols-4">
        {[[totals.done, "Done", "border-crimson"], [totals.partly_done, "Partly done", "border-partly"],
          [totals.skipped, "Skipped", "border-control"], [totals.notCheckedIn, "Not checked in", "border-control"]].map(([value, label, line]) =>
          <div key={label} className={`border-l-2 pl-2 ${line}`}>
            <dt className="text-muted">{label}</dt><dd className="font-semibold tabular-nums">{value}</dd>
          </div>)}
      </dl>
      <p className="text-sm text-muted">Your target includes everything planned for your local Monday to Sunday. Done and Partly done count as covered. Check-ins count on the day you record them. Schedule changes can change this week’s target.</p>
      <p className="text-sm text-muted">Skipped stays separate. Not checked in counts planned days through today without a check-in. Flexible habits use weekly targets, with unfilled slots counted after the week ends.</p>
      {covered > totals.planned && <p className="text-sm text-muted">Check-ins can exceed the current target when dates or plans change.</p>}
    </section>

    <section aria-labelledby="dashboard-today">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 id="dashboard-today" className="text-xl font-semibold">Today</h2>
        <Link className={quietLink} href="/today">Open Today</Link>
      </div>
      {rows.length ? <ul className="divide-y divide-line border-y border-line">
        {rows.map(({ id, title, state }) => <li key={id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
          <span className="min-w-0 break-words">{title}</span><span className="shrink-0 text-muted">{stateLabels[state] ?? state}</span>
        </li>)}
      </ul> : <p className="text-sm text-muted">Nothing is due today.</p>}
    </section>

    <Alignment data={data} />

    <section aria-labelledby="by-day-title">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h2 id="by-day-title" className="text-xl font-semibold">This week by day</h2>
        <Link className={quietLink} href="/week">Open Week</Link>
      </div>
      <table className="w-full table-fixed border-y border-line text-center text-xs tabular-nums sm:text-sm">
        <thead><tr><th scope="col" className="sr-only">Metric</th>
          {data.week.days.map(({ date }) => <th key={date} scope="col" className="py-2">
            <time dateTime={date} aria-current={date === today ? "date" : undefined}
              className={date === today ? "underline decoration-2 underline-offset-4" : undefined}>{weekday.format(midnight(date))}
              {date === today && <span className="sr-only">, today</span>}
            </time>
          </th>)}
        </tr></thead>
        <tbody>
          <tr className="border-t border-line"><th scope="row" className="sr-only">Planned</th>
            {data.week.days.map(({ date, totals }) => <td className="py-1.5 text-muted" key={date}>{totals.planned || "–"}</td>)}</tr>
          <tr><th scope="row" className="sr-only">Covered</th>
            {data.week.days.map(({ date, totals }) => <td className="py-1.5 font-semibold" key={date}>{totals.done + totals.partly_done || "–"}</td>)}</tr>
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted">Planned on top, covered below. Flexible habits have weekly targets instead of fixed days.</p>
    </section>

    {(data.outstandingOverdue > 0 || unplannedGoals > 0 || data.missedStreak || needsReview) && <section aria-labelledby="attention-title">
      <h2 id="attention-title" className="text-xl font-semibold">Needs attention</h2>
      <ul className="divide-y divide-line">
        {data.outstandingOverdue > 0 && <li><Link className={quietLink} href="/today">{data.outstandingOverdue} overdue {data.outstandingOverdue === 1 ? "activity" : "activities"}</Link></li>}
        {unplannedGoals > 0 && <li><Link className={quietLink} href="/activities?new=1">{unplannedGoals} {unplannedGoals === 1 ? "goal has" : "goals have"} no activity planned this week</Link></li>}
        {data.missedStreak && <li><Link className={quietLink} href="/today">A scheduled day was missed. Open Today to check in.</Link></li>}
        {needsReview && <li><Link className={quietLink} href="/week?review=previous#weekly-review-heading">Last week’s review is still open</Link></li>}
      </ul>
    </section>}
  </div>;
}

export default function Dashboard() {
  const client = useSupabase();
  const router = useRouter();
  const [owner, setOwner] = useState<string | null>(null);
  const [profile, setProfile] = useState<{ owner: string; data: AccountSettings | null }>();
  const [result, setResult] = useState<{ owner: string; date: string; data: DashboardData | null }>();
  const [failedProfile, setFailedProfile] = useState<string>();
  const [revision, setRevision] = useState(0);
  const settings = owner && profile?.owner === owner ? profile.data : undefined;
  const today = useLocalDate(settings === undefined ? undefined : settings?.time_zone ?? null);

  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => setOwner(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (!client || !owner || new URLSearchParams(window.location.search).get("onboarding") === "done") return;
    const controller = new AbortController();
    void checkOnboarding(client, owner, controller.signal).then((step) => {
      if (step && !controller.signal.aborted) router.replace("/welcome");
    }).catch(() => {});
    return () => controller.abort();
  }, [client, owner, router]);

  useEffect(() => {
    if (!client || !owner) return;
    const controller = new AbortController();
    void loadAccountSettings(client, owner, controller.signal).then((data) => {
      if (!controller.signal.aborted) setProfile({ owner, data });
    }).catch(() => {
      if (!controller.signal.aborted) setFailedProfile(owner);
    });
    return () => controller.abort();
  }, [client, owner, revision]);

  useEffect(() => {
    if (!client || !owner || !today || settings === undefined) return;
    const controller = new AbortController();
    const zone = settings?.time_zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    void loadDashboard(client, owner, today, zone, controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult({ owner, date: today, data });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ owner, date: today, data: null });
    });
    return () => controller.abort();
  }, [client, owner, today, settings, revision]);

  const current = result?.owner === owner && result.date === today ? result.data : undefined;
  const name = settings?.display_name.trim().split(/\s+/)[0];
  const hour = today ? Number(new Intl.DateTimeFormat("en", { hour: "numeric", hourCycle: "h23",
    timeZone: settings?.time_zone ?? undefined }).format(new Date())) : null;
  const greeting = hour === null ? "Home" : hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return <div className="space-y-6">
    <section className="grid items-center gap-6 border-b border-line pb-6 sm:grid-cols-[minmax(0,1fr)_9rem]" aria-labelledby="home-heading">
      <div className="space-y-3">
        <h1 id="home-heading" className="text-3xl font-semibold tracking-tight sm:text-4xl">{homeHeadline}</h1>
        <p className="max-w-prose text-muted">{homeDescription}</p>
        <Link className={quietLink} href="/#how-it-works">How it works</Link>
      </div>
      <Image src="/brand/first-arc-mark.svg" alt="" width={694} height={704} unoptimized className="mx-auto h-auto w-24 sm:w-36" />
    </section>
    <header className="space-y-2">
      {today && <p className="text-sm text-muted">{longDate.format(midnight(today))}</p>}
      <h2 className="break-words text-2xl font-semibold">{greeting}{name && `, ${name}`}</h2>
      <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
        {quickActions.map(([label, href]) => <Link className={button} key={href} href={href}>{label}</Link>)}
      </nav>
    </header>
    <details className="border-y border-line">
      <summary className="min-h-11 arc-help py-2.5">Help with home <span aria-hidden="true">?</span></summary>
      <p className="pb-3 text-sm text-muted">See how your week is going. Open Today to record or change a check-in.</p>
    </details>
    {current === null || (owner && failedProfile === owner) ? <section className="space-y-3" role="alert">
      <p>Could not load your Home page. Check your connection and try again.</p>
      <button type="button" className={button} onClick={() => {
        setResult(undefined); setFailedProfile(undefined); setRevision((value) => value + 1);
      }}>Try again</button>
    </section> : !current || !today ? <div role="status" className="space-y-3 text-center">
      <div aria-hidden="true"><WeeklyArc planned={0} done={0} partlyDone={0} /></div>
      <p className="text-muted">Loading your week…</p>
    </div> : current.activeGoals.length === 0 && current.completedGoals === 0
      && current.activeActivities === 0 && current.totals.planned === 0 && current.week.goals.length === 0
      ? <div className="space-y-3 text-center">
        <WeeklyArc planned={0} done={0} partlyDone={0} />
        <p>Add a goal and plan what you want to do this week.</p>
        <Link className={button} href="/goals?new=1">Add a goal</Link>
      </div> : <DashboardContent data={current} today={today} />}
  </div>;
}
