"use client";

import { useState, type FormEvent } from "react";
import { button, days, field, panel, primary } from "../activities/activity-form";
import { fixedHabitDays, reduceHabit, rescheduleActivity, type PlanChange } from "../planning";
import type { TodayActivity } from "./load-today";

export type Adjustment = { activity: TodayActivity; message: string };
type Save = (activity: TodayActivity, change: PlanChange, message: string) => Promise<boolean>;

function AdjustmentForm({ activity, today, save }: { activity: TodayActivity; today: string; save: Save }) {
  const repeatDays = fixedHabitDays(activity);
  const weeklyTarget = activity.type === "habit" && activity.repeat_mode === "weekly" ? activity.times_per_week ?? 0 : 0;
  const canReduce = repeatDays.length > 1 || weeklyTarget > 1;
  const [mode, setMode] = useState<"move" | "reduce">();
  const [date, setDate] = useState("");
  const [chosen, setChosen] = useState(repeatDays);
  const [target, setTarget] = useState(String(weeklyTarget - 1));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function apply(change: PlanChange | null, message: string) {
    if (pending || !change) return;
    setPending(true);
    setError("");
    try {
      if (await save(activity, change, message)) setMode(undefined);
      else setError("Could not update the plan. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "move") {
      const change = rescheduleActivity(activity, date, today);
      if (!change) {
        setError("Choose a valid date on or after today.");
        return;
      }
      void apply(change, "Activity rescheduled.");
      return;
    }

    const change = reduceHabit(activity, weeklyTarget ? Number(target) : chosen);
    if (!change) {
      setError("Choose a smaller repeat target, or set the activity aside.");
      return;
    }
    void apply(change, "Habit schedule updated.");
  }

  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label={`Adjust ${activity.title}`}>
        <button className={button} aria-pressed={mode === "move"} disabled={pending}
          onClick={() => { setMode("move"); setError(""); }}>Reschedule</button>
        <button className={button} aria-pressed={mode === "reduce"} disabled={pending}
          onClick={() => { setMode("reduce"); setError(""); }}>Reduce the plan</button>
      </div>
      {mode && (
        <form className="space-y-3" onSubmit={submit}>
          {mode === "move" ? (
            <label className="block space-y-1">
              <span>{activity.type === "habit" ? "Resume from" : "New date"}</span>
              <input className={field} type="date" required min={today} max="9999-12-31"
                value={date} disabled={pending} onChange={(event) => setDate(event.target.value)} />
              {activity.type === "habit" && <span className="block text-sm text-silver">Your existing repeat pattern still applies.</span>}
            </label>
          ) : canReduce && weeklyTarget ? (
            <label className="block space-y-1">
              <span>New times per week</span>
              <input className={field} type="number" required min={1} max={weeklyTarget - 1}
                value={target} disabled={pending} onChange={(event) => setTarget(event.target.value)} />
            </label>
          ) : canReduce ? (
            <fieldset disabled={pending}>
              <legend className="mb-1">Keep the days that work for you</legend>
              <div className="flex flex-wrap gap-2">
                {repeatDays.map((day) => (
                  <label key={day} className={`${button} gap-2`}>
                    <input className="size-5 accent-crimson" type="checkbox" value={day} checked={chosen.includes(day)}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setChosen((current) => checked ? [...current, day] : current.filter((item) => item !== day));
                      }} />
                    {days[day - 1]}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          {mode === "reduce" && (
            <p className="text-sm text-silver">You can also set this activity aside. It moves to Archived in Activities, where you can restore it later.</p>
          )}
          <div className="flex flex-wrap gap-2">
            {(mode === "move" || canReduce) && (
              <button className={primary} disabled={pending}>{pending ? "Saving…" : "Save change"}</button>
            )}
            {mode === "reduce" && (
              <button className={button} type="button" disabled={pending}
                onClick={() => void apply({ status: "archived" }, "Activity set aside. You can restore it in Activities.")}>
                Set aside
              </button>
            )}
            <button className={button} type="button" disabled={pending}
              onClick={() => { setMode(undefined); setError(""); }}>Cancel</button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="border-l-2 border-crimson pl-3">{error}</p>}
    </div>
  );
}

export default function AdjustPlan({ items, today, save }: { items: Adjustment[]; today: string; save: Save }) {
  return (
    <details className={`mb-5 ${panel} py-2`}>
      <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">Want to adjust your plan?</summary>
      <p className="pb-3 text-silver">If your plans changed, you can pick a new date, keep fewer repeats, or set an activity aside.</p>
      <ul className="divide-y divide-silver/20 border-t border-silver/20">
        {items.map(({ activity, message }) => (
          <li key={activity.id} className="py-4">
            <h2 className="font-semibold [overflow-wrap:anywhere]">{activity.title}</h2>
            <p className="mt-1 text-sm text-silver">{message}</p>
            <AdjustmentForm activity={activity} today={today} save={save} />
          </li>
        ))}
      </ul>
    </details>
  );
}
