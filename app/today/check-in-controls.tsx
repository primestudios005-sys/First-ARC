"use client";

import { useState, type FormEvent } from "react";
import { button, field, primary } from "../activities/activity-form";
import { checkInLabels, type CheckIn, type CheckInInput, type CheckInStatus } from "./check-ins";
import type { TodayActivity } from "./load-today";

export default function CheckInControls({ activity, entry, onChange }: {
  activity: TodayActivity;
  entry?: CheckIn;
  onChange: (value: CheckInInput | null) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState<CheckInStatus>();
  const [note, setNote] = useState("");
  const [learned, setLearned] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const asksLearning = (activity.type === "course" || activity.type === "video")
    && (draft === "done" || draft === "partly_done");

  function choose(status: CheckInStatus) {
    if (!draft) {
      setNote(entry?.note ?? "");
      setLearned(entry?.learned ?? "");
    }
    setError("");
    setDraft(status);
  }

  async function update(value: CheckInInput | null) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      if (await onChange(value)) setDraft(undefined);
      else setError(value ? "Could not save your check-in. Try again." : "Could not undo your check-in. Try again.");
    } finally {
      setPending(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft) void update({
      status: draft,
      note: note.trim() || null,
      learned: asksLearning ? learned.trim() || null : null,
    });
  }

  return (
    <div className="space-y-3 border-t border-silver/20 px-4 pb-4 pt-3 sm:px-6">
      {entry && !draft && (
        <div className="space-y-2 text-silver">
          <p className="font-semibold text-ink">{checkInLabels[entry.status]}</p>
          {entry.note && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{entry.note}</p>}
          {entry.learned && <p className="whitespace-pre-wrap [overflow-wrap:anywhere]"><strong>Learned</strong> {entry.learned}</p>}
        </div>
      )}
      {(!entry || draft) ? (
        <div className="flex flex-wrap gap-2" role="group" aria-label={`Check-in options for ${activity.title}`}>
          {Object.entries(checkInLabels).map(([status, label]) => (
            <button key={status} className={`${button} aria-pressed:border-silver aria-pressed:bg-silver aria-pressed:text-background`}
              disabled={pending} aria-pressed={draft === status}
              onClick={() => choose(status as CheckInStatus)}>{label}</button>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={pending} onClick={() => choose(entry.status)}>Change check-in</button>
          <button className={button} disabled={pending} onClick={() => void update(null)}>
            {pending ? "Undoing…" : "Undo check-in"}
          </button>
        </div>
      )}
      {draft && (
        <form className="space-y-3" onSubmit={submit}>
          <label className="block space-y-1">Note <span className="text-silver">(optional)</span>
            <textarea className={field} rows={2} maxLength={2000} disabled={pending}
              value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          {asksLearning && (
            <label className="block space-y-1">What did you learn? <span className="text-silver">(optional)</span>
              <textarea className={field} rows={2} maxLength={2000} disabled={pending}
                value={learned} onChange={(event) => setLearned(event.target.value)} />
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <button className={primary} disabled={pending}>{pending ? "Saving…" : "Save check-in"}</button>
            <button type="button" className={button} disabled={pending}
              onClick={() => { setDraft(undefined); setError(""); }}>Cancel</button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="border-l-2 border-crimson pl-3">{error}</p>}
    </div>
  );
}
