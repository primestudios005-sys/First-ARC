"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useSupabase } from "../supabase";
import { GoalProgress } from "./goal-progress";

type Status = "active" | "completed" | "archived";
type Milestone = { id: string; title: string; completed: boolean; created_at: string };
type Goal = {
  id: string;
  title: string;
  reason: string;
  target_date: string | null;
  status: Status;
  milestones: Milestone[];
};
export type GoalValues = Pick<Goal, "title" | "reason" | "target_date">;

const statuses: { key: Status; label: string }[] = [
  { key: "active", label: "Active" },
  { key: "completed", label: "Completed" },
  { key: "archived", label: "Archived" },
];
const input = "mt-1 block min-h-11 w-full rounded-sm border border-silver/40 bg-background px-3 py-2";
const button = "inline-flex min-h-11 items-center justify-center rounded-sm border border-silver/35 px-3 py-2 disabled:opacity-50";
const primary = "inline-flex min-h-11 items-center justify-center rounded-sm bg-crimson px-4 py-2 font-semibold disabled:opacity-50";
const panel = "rounded-sm border border-silver/20 bg-panel p-4 sm:p-6";
const readError = "Could not load goals. Check your connection and try again. If this is a new setup, apply the Goals migration in the README.";
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });

export function GoalForm({ goal, busy, onCancel, onSave, cancelLabel = "Cancel" }: {
  goal?: Goal;
  cancelLabel?: string;
  busy: boolean;
  onCancel: () => void;
  onSave: (values: GoalValues) => void;
}) {
  const [title, setTitle] = useState(goal?.title ?? "");
  const [reason, setReason] = useState(goal?.reason ?? "");
  const [date, setDate] = useState(goal?.target_date ?? "");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (title.trim()) onSave({ title: title.trim(), reason: reason.trim(), target_date: date || null });
  }

  return (
    <form onSubmit={submit} className={`${panel} space-y-4`}>
      <h2 className="text-xl font-semibold">{goal ? "Edit goal" : "New goal"}</h2>
      <label className="block">Goal title
        <input className={input} autoFocus required maxLength={120} value={title}
          onChange={(event) => setTitle(event.target.value)} placeholder="Finish my portfolio" />
      </label>
      <label className="block">Why it matters <span className="text-silver">(optional)</span>
        <textarea className={input} rows={3} maxLength={1000} value={reason}
          onChange={(event) => setReason(event.target.value)} />
      </label>
      <label className="block">Target date <span className="text-silver">(optional)</span>
        <input className={input} type="date" min="0001-01-01" max="9999-12-31" value={date} onChange={(event) => setDate(event.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button className={primary} disabled={busy || !title.trim()}>{busy ? "Saving…" : "Save goal"}</button>
        <button className={button} type="button" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
      </div>
    </form>
  );
}

function Milestones({ goal, busy, add, toggle, remove }: {
  goal: Goal;
  busy: boolean;
  add: (title: string) => Promise<boolean>;
  toggle: (milestone: Milestone) => void;
  remove: (milestone: Milestone) => void;
}) {
  const [title, setTitle] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (title.trim() && await add(title.trim())) setTitle("");
  }

  return (
    <section className="mt-5 space-y-2" aria-label={`Milestones for ${goal.title}`}>
      <h3 className="font-semibold">Milestones</h3>
      {goal.milestones.length > 0 && (
        <ul className="divide-y divide-silver/15">
          {goal.milestones.map((milestone) => (
            <li key={milestone.id} className="flex items-center justify-between gap-3 py-1">
              <label className="flex min-h-11 min-w-0 items-center gap-3">
                <input type="checkbox" className="size-5 shrink-0 accent-crimson" checked={milestone.completed}
                  disabled={busy} onChange={() => toggle(milestone)} />
                <span className="break-words [overflow-wrap:anywhere]">{milestone.title}</span>
              </label>
              <button type="button" className="min-h-11 px-2 text-sm text-silver underline disabled:opacity-50"
                disabled={busy} aria-label={`Remove milestone ${milestone.title}`}
                onClick={() => remove(milestone)}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      <form className="flex flex-wrap items-end gap-2" onSubmit={submit}>
        <label className="min-w-36 flex-1 text-sm text-silver">New milestone
          <input className={input} required maxLength={120} value={title} onChange={(event) => setTitle(event.target.value)}
            placeholder="Draft my first case study" />
        </label>
        <button className={button} disabled={busy || !title.trim()}>Add milestone</button>
      </form>
    </section>
  );
}

export default function Goals() {
  const client = useSupabase();
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loadedOwner, setLoadedOwner] = useState<string>();
  const [filter, setFilter] = useState<Status>("active");
  const [editor, setEditor] = useState<Goal | "new" | null>(null);
  const [deleteId, setDeleteId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (!client || !userId) return;
    const controller = new AbortController();
    async function loadGoals() {
      if (!client || !userId) return;
      setLoadFailed(false);
      setError("");
      const result = await client.from("goals")
        .select("id,title,reason,target_date,status,milestones(id,title,completed,created_at)")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .order("created_at", { referencedTable: "milestones", ascending: true })
        .abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      if (result.error) {
        setLoadFailed(true);
        return;
      }
      setGoals(result.data as Goal[]);
      setLoadedOwner(userId);
    }
    void loadGoals().catch(() => {
      if (!controller.signal.aborted) setLoadFailed(true);
    });
    return () => controller.abort();
  }, [client, userId, revision]);

  async function change(request: () => PromiseLike<{ error: unknown }>, message: string) {
    if (busy) return false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { error } = await request();
      if (error) throw error;
      setNotice(message);
      setRevision((value) => value + 1);
      return true;
    } catch {
      setError("Could not save that change. Check your connection or reload the page, then try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (client === undefined || (client && userId === undefined)) return <p role="status">Loading goals…</p>;
  if (!client || !userId) {
    return <div className={panel}><h1 className="text-2xl font-semibold">Goals</h1>
      <p className="my-4">Sign in to see or create your goals.</p>
      <Link className={primary} href="/">Go to sign-in</Link>
    </div>;
  }
  const visible = loadedOwner === userId ? goals.filter((goal) => goal.status === filter) : [];

  async function saveGoal(values: GoalValues) {
    if (!client || !editor) return;
    const saved = await change(
      () => editor === "new"
        ? client.from("goals").insert(values).select("id").single()
        : client.from("goals").update(values).eq("id", editor.id).select("id").single(),
      editor === "new" ? "Goal added." : "Goal updated.",
    );
    if (saved) {
      if (editor === "new") setFilter("active");
      setEditor(null);
    }
  }

  async function setStatus(goal: Goal, status: Status) {
    if (!client) return;
    const saved = await change(
      () => client.from("goals").update({ status }).eq("id", goal.id).select("id").single(),
      status === "active" ? "Goal moved to Active." : status === "completed" ? "Goal completed." : "Goal archived.",
    );
    if (saved) setFilter(status);
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Goals</h1>
        <button className={primary} disabled={busy || !!editor || loadFailed || loadedOwner !== userId}
          onClick={() => setEditor("new")}>Add goal</button>
      </div>
      <details className={`mb-5 ${panel} py-2`}>
        <summary className="min-h-11 cursor-pointer py-2.5">Help with goals <span aria-hidden="true">?</span></summary>
        <p className="pb-2 text-silver">Add a goal, then list smaller steps as milestones. Check off each milestone as you go.
          Complete a finished goal or archive one you want to set aside. Find it again using the filters.</p>
      </details>
      <div aria-label="Filter goals" className="mb-5 flex flex-wrap gap-2">
        {statuses.map(({ key, label }) => (
          <button key={key} className={`${button} aria-pressed:border-silver aria-pressed:bg-silver aria-pressed:text-background`}
            aria-pressed={filter === key} disabled={busy || !!editor}
            onClick={() => { setFilter(key); setDeleteId(undefined); }}>{label}</button>
        ))}
      </div>
      {notice && <p role="status" className="mb-4">{notice}</p>}
      {error && <p role="alert" className="mb-4 border-l-2 border-crimson pl-3">{error}</p>}
      {loadFailed && <div className={panel}><p role="alert">{readError}</p>
        <button className={`mt-3 ${button}`} onClick={() => setRevision((value) => value + 1)}>Try again</button>
      </div>}
      {!loadFailed && loadedOwner !== userId && <p role="status">Loading goals…</p>}
      {editor && <div className="mb-5"><GoalForm key={editor === "new" ? "new" : editor.id}
        goal={editor === "new" ? undefined : editor} busy={busy} onSave={saveGoal} onCancel={() => setEditor(null)} /></div>}
      {!loadFailed && loadedOwner === userId && !editor && visible.length === 0 && (
        <div className={panel}>
          <p>{filter === "active" ? "No active goals yet. Add a goal to get started." : `No ${filter} goals yet. Switch to Active to see goals you’re working on.`}</p>
        </div>
      )}
      {!loadFailed && <ul className="space-y-4">
        {visible.map((goal) => (
          <li key={goal.id} className={panel}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1 basis-32">
                <h2 className="break-words text-xl font-semibold [overflow-wrap:anywhere]">{goal.title}</h2>
                {goal.reason && <p className="mt-2 whitespace-pre-wrap break-words text-silver">{goal.reason}</p>}
                {goal.target_date && <p className="mt-2 text-sm text-silver">
                  Target date <time dateTime={goal.target_date}>{dateFormat.format(new Date(goal.target_date + "T00:00:00Z"))}</time>
                </p>}
              </div>
              <GoalProgress goal={goal} />
            </div>
            <Milestones goal={goal} busy={busy || !!editor}
              add={(title) => change(() => client.from("milestones").insert({ goal_id: goal.id, title }).select("id").single(), "Milestone added.")}
              toggle={(item) => void change(() => client.from("milestones").update({ completed: !item.completed }).eq("id", item.id).select("id").single(), "Milestone updated.")}
              remove={(item) => void change(() => client.from("milestones").delete().eq("id", item.id).select("id").single(), "Milestone removed.")} />
            <div className="mt-5 flex flex-wrap gap-2">
              <button className={button} disabled={busy || !!editor} onClick={() => { setDeleteId(undefined); setEditor(goal); }}>Edit goal</button>
              {goal.status === "active" ? (
                <button className={button} disabled={busy || !!editor} onClick={() => setStatus(goal, "completed")}>Complete goal</button>
              ) : (
                <button className={button} disabled={busy || !!editor} onClick={() => setStatus(goal, "active")}>Move to active</button>
              )}
              {goal.status !== "archived" && <button className={button} disabled={busy || !!editor}
                onClick={() => setStatus(goal, "archived")}>Archive</button>}
              <button className={button} disabled={busy || !!editor} onClick={() => setDeleteId(goal.id)}>Delete</button>
            </div>
            {deleteId === goal.id && (
              <div className="mt-4 space-y-3 border-t border-silver/20 pt-4">
                <p>Delete this goal and all its milestones? This is permanent.</p>
                <div className="flex flex-wrap gap-2">
                  <button className={primary} disabled={busy} onClick={async () => {
                    if (await change(() => client.from("goals").delete().eq("id", goal.id).select("id").single(), "Goal deleted.")) {
                      setDeleteId(undefined);
                    }
                  }}>Delete permanently</button>
                  <button className={button} disabled={busy} onClick={() => setDeleteId(undefined)}>Cancel</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>}
    </>
  );
}
