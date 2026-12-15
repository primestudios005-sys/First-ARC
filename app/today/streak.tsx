"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { button, panel } from "../activities/activity-form";
import { currentStreak } from "../planning";
import { loadPlanningHistory } from "../week/load-week";

export default function Streak({ client, owner, today, savedTimeZone, revision }: {
  client: SupabaseClient;
  owner: string;
  today: string;
  savedTimeZone: string | null;
  revision: number;
}) {
  const [days, setDays] = useState<number | null>();
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeZone = savedTimeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    void loadPlanningHistory(client, owner, null, today, timeZone, controller.signal).then(({ activities, entries }) => {
      if (!controller.signal.aborted) setDays(currentStreak(today, activities, entries));
    }).catch(() => {
      if (!controller.signal.aborted) setDays(null);
    });
    return () => controller.abort();
  }, [client, owner, today, savedTimeZone, revision, retry]);

  return (
    <section className={`mb-5 ${panel}`} aria-labelledby="streak-heading">
      <h2 id="streak-heading" className="font-semibold">Current streak</h2>
      {days === undefined ? <p className="mt-1 text-sm text-silver">Loading streak…</p>
        : days === null ? (
          <div className="mt-1">
            <p className="text-sm text-silver" role="status">Could not load your streak.</p>
            <button className={`mt-2 ${button}`} onClick={() => {
              setDays(undefined);
              setRetry((value) => value + 1);
            }}>Try again</button>
          </div>
        ) : (
          <p className="mt-1 text-silver" aria-live="polite">
            <strong className="mr-2 text-2xl text-ink">{days} {days === 1 ? "day" : "days"}</strong>
            {days === 0 ? "Mark a scheduled activity Done or Partly done to start." : "Days off don’t break your streak."}
          </p>
        )}
    </section>
  );
}
