"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

export const types = { task: "Task", habit: "Habit", course: "Course", video: "Video" } as const;
export const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const statuses = { active: "Active", completed: "Completed", archived: "Archived" } as const;
export type ActivityType = keyof typeof types;
export type Status = keyof typeof statuses;
export type GoalOption = { id: string; title: string };
export type ActivityFields = {
  title: string;
  type: ActivityType;
  notes: string | null;
  goal_id: string | null;
  start_date: string;
  end_date: string | null;
  scheduled_time: string | null;
  due_date: string | null;
  repeat_mode: "daily" | "weekdays" | "weekly" | null;
  weekdays: number[] | null;
  times_per_week: number | null;
  url: string | null;
  provider: string | null;
  watched: boolean;
};
export type Activity = ActivityFields & { id: string; status: Status };

export const field = "block min-h-11 w-full min-w-0 rounded-sm border border-silver/40 bg-background px-3 py-2";
export const button = "inline-flex min-h-11 items-center justify-center rounded-sm border border-silver/35 px-3 py-2 disabled:opacity-50";
export const primary = "inline-flex min-h-11 items-center justify-center rounded-sm bg-crimson px-4 py-2 font-semibold disabled:opacity-50";
export const panel = "rounded-sm border border-silver/20 bg-panel p-4 sm:p-6";

function localToday() {
  const date = new Date();
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((value) => String(value).padStart(2, "0")).join("-");
}

export function webUrl(value: string) {
  if (!/^https?:\/\/[^/?#]/i.test(value) || /[\s\\]/.test(value)) return null;
  try {
    const url = new URL(value);
    return url.hostname ? url.href : null;
  } catch {
    return null;
  }
}

export default function ActivityForm({ activity, goals, busy, today, onCancel, onSave, defaultGoalId, cancelLabel = "Cancel" }: {
  activity?: Activity;
  defaultGoalId?: string;
  cancelLabel?: string;
  today?: string;
  goals: GoalOption[];
  busy: boolean;
  onCancel: () => void;
  onSave: (values: ActivityFields) => void;
}) {
  const [type, setType] = useState<ActivityType>(activity?.type ?? "task");
  const [repeat, setRepeat] = useState<NonNullable<ActivityFields["repeat_mode"]>>(activity?.repeat_mode ?? "daily");
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) ?? "").trim();
    const title = read("title");
    const start = read("start_date");
    const end = read("end_date");
    const rawUrl = read("url");
    const url = rawUrl ? webUrl(rawUrl) : null;
    const weekdays = type === "habit" && repeat === "weekdays" ? form.getAll("weekdays").map(Number) : null;

    if (!title || title.length > 120) return setError("Enter a title with 1 to 120 characters.");
    if (!start) return setError("Choose a start date.");
    if (end && end < start) return setError("Choose an end date on or after the start date.");
    if ((type === "video" || rawUrl) && !url) return setError("Enter a full web link starting with https:// or http://.");
    if (weekdays && !weekdays.length) return setError("Choose at least one day for this habit.");

    setError("");
    onSave({
      title, type, url, weekdays,
      notes: read("notes") || null,
      goal_id: read("goal_id") || null,
      start_date: start,
      end_date: end || null,
      scheduled_time: read("scheduled_time") || null,
      due_date: type === "task" ? read("due_date") || null : null,
      repeat_mode: type === "habit" ? repeat : null,
      times_per_week: type === "habit" && repeat === "weekly" ? Number(read("times_per_week")) : null,
      provider: type === "course" ? read("provider") || null : null,
      watched: type === "video" && form.has("watched"),
    });
  }

  return (
    <form className={`${panel} space-y-4`} onSubmit={submit}>
      <h2 ref={heading} tabIndex={-1} className="text-xl font-semibold">{activity ? "Edit activity" : "New activity"}</h2>
      <fieldset disabled={busy} className="min-w-0 space-y-4">
        <label className="block space-y-1">Title
          <input name="title" className={field} maxLength={120} required defaultValue={activity?.title} />
        </label>
        <label className="block space-y-1">Type
          <select className={field} value={type} onChange={(event) => setType(event.target.value as ActivityType)}>
            {Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="block space-y-1">Goal <span className="text-silver">(optional)</span>
          <select name="goal_id" className={field} defaultValue={activity ? activity.goal_id ?? "" : defaultGoalId ?? ""}>
            <option value="">No goal</option>
            {goals.map((goal) => <option key={goal.id} value={goal.id}>{goal.title}</option>)}
          </select>
        </label>
        <label className="block space-y-1">Notes <span className="text-silver">(optional)</span>
          <textarea name="notes" className={field} rows={3} defaultValue={activity?.notes ?? ""} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block min-w-0 space-y-1">Start date
            <input name="start_date" className={field} type="date" min="0001-01-01" max="9999-12-31" required defaultValue={activity?.start_date ?? today ?? localToday()} />
          </label>
          <label className="block min-w-0 space-y-1">End date <span className="text-silver">(optional)</span>
            <input name="end_date" className={field} type="date" min="0001-01-01" max="9999-12-31" defaultValue={activity?.end_date ?? ""} />
          </label>
        </div>
        <label className="block space-y-1">Time of day <span className="text-silver">(optional)</span>
          <input name="scheduled_time" className={field} type="time" defaultValue={activity?.scheduled_time?.slice(0, 5) ?? ""} />
        </label>
        {type === "task" && (
          <label className="block space-y-1">Due date <span className="text-silver">(optional)</span>
            <input name="due_date" className={field} type="date" min="0001-01-01" max="9999-12-31" defaultValue={activity?.due_date ?? ""} />
          </label>
        )}
        {type === "habit" && <>
          <label className="block space-y-1">Repeat
            <select className={field} value={repeat}
              onChange={(event) => setRepeat(event.target.value as NonNullable<ActivityFields["repeat_mode"]>)}>
              <option value="daily">Every day</option>
              <option value="weekdays">Selected weekdays</option>
              <option value="weekly">Number of times per week</option>
            </select>
          </label>
          {repeat === "weekdays" && (
            <fieldset className="flex flex-wrap gap-2">
              <legend className="mb-2">Days of the week</legend>
              {days.map((day, index) => (
                <label key={day} className={`${button} gap-2`}>
                  <input className="size-5 accent-crimson" type="checkbox" name="weekdays" value={index + 1}
                    defaultChecked={activity?.weekdays?.includes(index + 1)} />{day}
                </label>
              ))}
            </fieldset>
          )}
          {repeat === "weekly" && (
            <label className="block space-y-1">Times per week
              <input name="times_per_week" className={field} type="number" min={1} max={32767} step={1}
                required defaultValue={activity?.times_per_week ?? 1} />
            </label>
          )}
        </>}
        {(type === "course" || type === "video") && (
          <label className="block space-y-1">{type === "video" ? "Video link" : "Course link (optional)"}
            <input key={type} name="url" className={field} type="url" inputMode="url" placeholder="https://"
              required={type === "video"} defaultValue={activity?.type === type ? activity.url ?? "" : ""} />
          </label>
        )}
        {type === "course" && (
          <label className="block space-y-1">Provider <span className="text-silver">(optional)</span>
            <input name="provider" className={field} defaultValue={activity?.provider ?? ""} />
          </label>
        )}
        {type === "video" && (
          <label className="flex min-h-11 items-center gap-3">
            <input className="size-5 accent-crimson" type="checkbox" name="watched" defaultChecked={activity?.watched} />
            Watched
          </label>
        )}
      </fieldset>
      {error && <p role="alert" className="border-l-2 border-crimson pl-3">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button className={primary} disabled={busy}>{busy ? "Saving…" : "Save activity"}</button>
        <button className={button} type="button" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
      </div>
    </form>
  );
}
