"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { button, panel, primary } from "../activities/activity-form";
import { useSupabase } from "../supabase";
import { useAccountTimeZone, useLocalDate } from "../use-local-date";
import { loadWeek } from "./load-week";
import WeeklyReview from "./weekly-review";
import { addDays, mondayOf, summarizeWeek, type Totals } from "../planning";

const dateRange = new Intl.DateTimeFormat(undefined, { timeZone: "UTC", dateStyle: "medium" });
const dayLabel = new Intl.DateTimeFormat(undefined, { timeZone: "UTC", weekday: "long", month: "short", day: "numeric" });
const midnight = (date: string) => new Date(date + "T00:00:00Z");
const outcomeColors: Record<string, string> = { done: "text-done", partly_done: "text-partly", skipped: "text-skipped" };

const labels = [
  ["planned", "Planned"], ["done", "Done"], ["partly_done", "Partly done"],
  ["skipped", "Skipped"], ["notCheckedIn", "Not checked in"],
] as const;

function Counts({ totals }: { totals: Totals }) {
  return (
    <dl className="mt-3 grid grid-cols-5 gap-1 text-sm sm:gap-3">
      {labels.map(([key, label]) => (
        <div key={key} className="min-w-0 border-t border-line pt-2">
          <dt className="text-xs leading-tight text-muted sm:text-sm">{label}</dt>
          <dd className={`mt-1 text-lg font-semibold tabular-nums ${outcomeColors[key] ?? ""}`}>{totals[key]}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function Week({ previousReview }: { previousReview: boolean }) {
  const client = useSupabase();
  const [owner, setOwner] = useState<string | null>();
  const savedTimeZone = useAccountTimeZone(client, owner);
  const today = useLocalDate(savedTimeZone);
  const [selected, setSelected] = useState<string | "previous" | null>(previousReview ? "previous" : null);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    owner: string;
    monday: string;
    data: Awaited<ReturnType<typeof loadWeek>> | null;
  }>();
  const currentMonday = today ? mondayOf(today) : null;
  const monday = selected === "previous" ? currentMonday && addDays(currentMonday, -7) : selected ?? currentMonday;
  const sunday = monday ? addDays(monday, 6) : null;

  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => setOwner(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (!client || !owner || !monday || !sunday) return;
    const controller = new AbortController();
    const timeZone = savedTimeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    void loadWeek(client, owner, monday, sunday, timeZone, controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult({ owner, monday, data });
    }).catch(() => {
      if (!controller.signal.aborted) setResult({ owner, monday, data: null });
    });
    return () => controller.abort();
  }, [client, owner, monday, sunday, savedTimeZone, revision]);

  const current = result && result.owner === owner && result.monday === monday ? result : undefined;
  const summary = current?.data && monday && today ? summarizeWeek({ monday, today, ...current.data }) : null;
  const historical = monday !== currentMonday;

  return (
    <>
      <h1 className="mb-4 text-3xl font-semibold">Week</h1>
      <details className={`mb-5 ${panel} py-2`}>
        <summary className="min-h-11 arc-help py-2.5">Help with week <span aria-hidden="true">?</span></summary>
        <div className="space-y-2 pb-2 text-muted">
          <p>Compare what you planned with your check-ins from Monday to Sunday. Check-ins count on the day you recorded them, even when the activity was planned for another day.</p>
          <p>Flexible habits have weekly targets and use no fixed day slots. Not checked in counts planned days through today, plus unrecorded flexible slots after a week ends.</p>
        </div>
      </details>
      {client === null || owner === null ? (
        <div className={panel}>
          <p className="mb-4">Sign in to see your week.</p>
          <Link className={primary} href="/sign-in">Go to sign-in</Link>
        </div>
      ) : !monday || !sunday || !currentMonday || !owner ? (
        <p role="status">Loading your week…</p>
      ) : (
        <>
          <div className={`mb-4 ${panel}`}>
            <p className="text-sm text-muted">{historical ? "Earlier week" : "This week"}</p>
            <h2 className="mt-1 text-xl font-semibold" aria-live="polite">
              {dateRange.formatRange(midnight(monday), midnight(sunday))}
            </h2>
            <div className="mt-4 flex flex-wrap gap-2" aria-label="Choose a week">
              <button className={button} onClick={() => setSelected(addDays(monday, -7))}>Previous week</button>
              {historical && <>
                <button className={button} onClick={() => {
                  const next = addDays(monday, 7);
                  setSelected(next >= currentMonday ? null : next);
                }}>Next week</button>
                <button className={button} onClick={() => setSelected(null)}>This week</button>
              </>}
            </div>
          </div>
          <p className="mb-5 text-sm text-muted">
            Planned totals use your current schedules and goal links. Earlier weeks are estimates. Saved check-ins keep their recorded dates and outcomes.
          </p>
          {client && <WeeklyReview key={`${owner}:${monday}`} client={client} owner={owner} monday={monday} />}
          {current?.data === null ? (
            <div className={panel}>
              <p role="alert">Could not load Week. Check your connection and that the Check-ins migration is applied.</p>
              <button className={`mt-3 ${button}`} onClick={() => {
                setResult(undefined);
                setRevision((value) => value + 1);
              }}>Try again</button>
            </div>
          ) : !summary ? (
            <p role="status">Loading your week…</p>
          ) : (
            <div className="space-y-7">
              {summary.goals.length === 0 && <p className={panel}>No planned activities or check-ins for this week.</p>}
              <section aria-labelledby="week-days">
                <h2 id="week-days" className="mb-3 text-xl font-semibold">By day</h2>
                <ol className="space-y-2">
                  {summary.days.map(({ date, totals }) => (
                    <li className={panel} key={date}>
                      <h3 className="font-semibold"><time dateTime={date}>{dayLabel.format(midnight(date))}</time></h3>
                      <Counts totals={totals} />
                    </li>
                  ))}
                </ol>
              </section>
              {summary.goals.length > 0 && (
                <section aria-labelledby="week-goals">
                  <h2 id="week-goals" className="mb-3 text-xl font-semibold">By goal</h2>
                  <ul className="space-y-2">
                    {summary.goals.map(({ goalId, title, totals }) => (
                      <li className={panel} key={goalId ?? "none"}>
                        <h3 className="font-semibold [overflow-wrap:anywhere]">{title}</h3>
                        <Counts totals={totals} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {summary.targets.length > 0 && (
                <section aria-labelledby="week-targets">
                  <h2 id="week-targets" className="mb-3 text-xl font-semibold">Weekly habit targets</h2>
                  <ul className="space-y-2">
                    {summary.targets.map(({ id, title, goalTitle, totals, unlogged }) => (
                      <li className={panel} key={id}>
                        <h3 className="font-semibold [overflow-wrap:anywhere]">{title}</h3>
                        <p className="mt-1 text-sm text-muted">{goalTitle} · {totals.planned} {totals.planned === 1 ? "time" : "times"} this week</p>
                        <Counts totals={{ ...totals, notCheckedIn: unlogged }} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
