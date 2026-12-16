"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useSupabase } from "../supabase";
import { useAccountTimeZone, useLocalDate } from "../use-local-date";
import ActivityForm, {
  button, days, field, panel, primary, statuses, types, webUrl,
  type Activity, type ActivityFields, type ActivityType, type GoalOption, type Status,
} from "./activity-form";

const columns = "id,title,type,notes,goal_id,start_date,end_date,scheduled_time,status,due_date,repeat_mode,weekdays,times_per_week,url,provider,watched";
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });
const readError = "Could not load activities. Check your connection. If this is a new setup, run the Activities migration, then try again.";

function displayDate(value: string) {
  return dateFormat.format(new Date(value + "T00:00:00Z"));
}

function habitSchedule(activity: Activity) {
  if (activity.repeat_mode === "daily") return "Every day";
  if (activity.repeat_mode === "weekdays") return days.filter((_, index) => activity.weekdays?.includes(index + 1)).join(", ");
  if (activity.times_per_week === 1) return "Once per week";
  return `${activity.times_per_week} times per week`;
}

export default function Activities() {
  const supabase = useSupabase();
  const router = useRouter();
  const search = useSearchParams();
  const editId = search.get("edit");
  const startNew = search.get("new") === "1";
  const hasValidEditId = editId !== null && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(editId);
  const [session, setSession] = useState<{ client: NonNullable<ReturnType<typeof useSupabase>>; id: string } | null>();
  const today = useLocalDate(useAccountTimeZone(supabase, session?.id));
  const [data, setData] = useState<{ owner: string; activities: Activity[]; goals: GoalOption[]; requestedId: string | null; requested: Activity | null }>();
  const [status, setStatus] = useState<Status>("active");
  const [type, setType] = useState<ActivityType | "all">("all");
  const [goal, setGoal] = useState("all");
  const [editor, setEditor] = useState<Activity | "new" | null>(startNew ? "new" : null);
  const [deleteId, setDeleteId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession((current) => {
        const id = nextSession?.user.id;
        if (!id) return null;
        return current?.id === id ? current : { client, id };
      });
    });
    return () => data.subscription.unsubscribe();
  }, [supabase]);

  useEffect(() => {
    if (!session) return;
    const { client, id } = session;
    const controller = new AbortController();
    async function load() {
      const [activities, goals, requested] = await Promise.all([
        client.from("activities").select(columns).eq("user_id", id)
          .order("created_at", { ascending: false }).abortSignal(controller.signal),
        client.from("goals").select("id,title").eq("user_id", id)
          .order("title").abortSignal(controller.signal),
        hasValidEditId ? client.from("activities").select(columns).eq("id", editId).eq("user_id", id)
          .abortSignal(controller.signal).maybeSingle() : null,
      ]);
      if (controller.signal.aborted) return;
      if (activities.error || goals.error || requested?.error) throw new Error(readError);
      setData({ owner: id, activities: activities.data as Activity[], goals: goals.data,
        requestedId: editId, requested: (requested?.data as Activity | null | undefined) ?? null });
      setLoadError(false);
    }
    void load().catch(() => {
      if (!controller.signal.aborted) setLoadError(true);
    });
    return () => controller.abort();
  }, [session, revision, editId, hasValidEditId]);

  if (supabase === null || session === null) {
    return <section className={panel}>
      <h1 className="text-2xl font-semibold">Activities</h1>
      <p className="my-4">Sign in to plan and manage your activities.</p>
      <Link className={primary} href="/sign-in">Go to sign-in</Link>
    </section>;
  }
  if (!session) return <p role="status">Loading activities…</p>;

  const { client, id: userId } = session;
  const current = data?.owner === userId ? data : undefined;
  const goals = current?.goals ?? [];
  const linked = current?.requestedId === editId ? current?.requested : undefined;
  const editing = linked ?? (editor === "new" || current?.activities.some((item) => item.id === editor?.id) ? editor : null);
  const unavailable = editId !== null && current?.requestedId === editId && !linked;
  const visible = current?.activities.filter((item) =>
    item.status === status && (type === "all" || item.type === type)
      && (goal === "all" || (goal === "none" ? item.goal_id === null : item.goal_id === goal))) ?? [];

  async function change(request: () => PromiseLike<{ error: unknown }>, message: string) {
    if (busy) return false;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { error } = await request();
      if (error) throw error;
      setRevision((value) => value + 1);
      setNotice(message);
      return true;
    } catch {
      setError("Could not save that change. Check your connection and try again. If a linked goal was deleted, reload and choose another goal.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function closeEditor() {
    setEditor(null);
    setError("");
    if (editId || startNew) router.replace("/activities", { scroll: false });
  }

  async function save(values: ActivityFields) {
    const saved = await change(
      () => editing && editing !== "new"
        ? client.from("activities").update(values).eq("id", editing.id).eq("user_id", userId).select("id").single()
        : client.from("activities").insert(values).select("id").single(),
      editing === "new" ? "Activity added." : "Activity updated.",
    );
    if (saved) {
      if (editing === "new") {
        setStatus("active");
        setType("all");
        setGoal("all");
      }
      closeEditor();
    }
  }

  async function move(activity: Activity, next: Status) {
    const saved = await change(
      () => client.from("activities").update({ status: next }).eq("id", activity.id).eq("user_id", userId).select("id").single(),
      next === "active" ? "Activity restored." : next === "completed" ? "Activity completed." : "Activity archived.",
    );
    if (saved) {
      setStatus(next);
      setDeleteId(undefined);
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Activities</h1>
        <button className={primary} disabled={!current || loadError || !!editing || busy}
          onClick={() => { setEditor("new"); setDeleteId(undefined); setError(""); }}>Add activity</button>
      </div>
      <details className={`mb-5 ${panel} py-2`}>
        <summary className="min-h-11 arc-help py-2.5">Help with activities <span aria-hidden="true">?</span></summary>
        <div className="space-y-2 pb-2 text-muted">
          <p>Choose Add activity, pick a type, and enter a title and start date. You can link it to a goal or leave it on its own.</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>A task is something you do once, with a due date if you need one.</li>
            <li>A habit repeats daily, on selected days, or a number of times each week. Weeks start on Monday.</li>
            <li>A course is a class or programme. You can add its link and provider.</li>
            <li>A video needs a web link. Open it when you’re ready and mark it watched when you finish.</li>
          </ul>
        </div>
      </details>
      <fieldset aria-label="Filter activities" className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <label className="block space-y-1">Status
          <select className={field} value={status} onChange={(event) => { setStatus(event.target.value as Status); setDeleteId(undefined); }}>
            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="block space-y-1">Type
          <select className={field} value={type} onChange={(event) => { setType(event.target.value as ActivityType | "all"); setDeleteId(undefined); }}>
            <option value="all">All types</option>
            {Object.entries(types).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="col-span-2 block min-w-0 space-y-1 sm:col-span-1">Goal
          <select className={field} value={goal} onChange={(event) => { setGoal(event.target.value); setDeleteId(undefined); }}>
            <option value="all">All goals</option>
            <option value="none">No goal</option>
            {goals.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
        </label>
      </fieldset>
      {notice && <p role="status" className="mb-4">{notice}</p>}
      {error && <p role="alert" className="mb-4 border-l-2 border-accent pl-3">{error}</p>}
      {loadError && (
        <div className={panel}><p role="alert">{readError}</p>
          <button className={`mt-3 ${button}`} onClick={() => { setLoadError(false); setRevision((value) => value + 1); }}>Try again</button>
        </div>
      )}
      {!loadError && !current && <p role="status">Loading activities…</p>}
      {unavailable && !loadError && <p role="status" className="mb-4">This activity is unavailable. Choose another activity from the list.</p>}
      {current && editing && <div className="mb-5">
        <ActivityForm today={today ?? undefined} key={editing === "new" ? "new" : editing.id} activity={editing === "new" ? undefined : editing}
          goals={goals} busy={busy} onCancel={closeEditor} onSave={save} />
      </div>}
      {current && !loadError && !editing && visible.length === 0 && (
        <p className={panel}>{status === "active" && type === "all" && goal === "all"
          ? "No active activities yet. Add one to start planning."
          : "No activities match these filters. Try a different status, type, or goal."}</p>
      )}
      <ul className="space-y-4">
        {visible.map((activity) => {
          const linkedGoal = goals.find((item) => item.id === activity.goal_id);
          const url = activity.url ? webUrl(activity.url) : null;
          return (
            <li key={activity.id} className={panel}>
              <p className="break-words text-sm text-muted">{types[activity.type]}{linkedGoal ? ` · ${linkedGoal.title}` : ""}</p>
              <h2 className="mt-1 text-xl font-semibold [overflow-wrap:anywhere]">{activity.title}</h2>
              {activity.notes && <p className="mt-2 whitespace-pre-wrap text-muted [overflow-wrap:anywhere]">{activity.notes}</p>}
              <p className="mt-2 text-sm text-muted">
                Starts {displayDate(activity.start_date)}
                {activity.scheduled_time && ` at ${activity.scheduled_time.slice(0, 5)}`}
                {activity.end_date && ` · Ends ${displayDate(activity.end_date)}`}
                {activity.due_date && ` · Due ${displayDate(activity.due_date)}`}
              </p>
              {activity.type === "habit" && <p className="mt-1 text-sm text-muted">{habitSchedule(activity)}</p>}
              {activity.provider && <p className="mt-1 break-words text-sm text-muted">{activity.provider}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                {url && <a className={button} href={url} target="_blank" rel="noreferrer">
                  {activity.type === "video" ? "Open video" : "Open course"}
                </a>}
                {activity.type === "video" && (
                  <label className={`${button} gap-2`}>
                    <input className="size-5 accent-crimson" type="checkbox" checked={activity.watched} disabled={busy || !!editing}
                      onChange={(event) => {
                        const watched = event.target.checked;
                        void change(() => client.from("activities").update({ watched })
                          .eq("id", activity.id).eq("user_id", userId).select("id").single(), watched ? "Video marked watched." : "Video marked unwatched.");
                      }} />Watched
                  </label>
                )}
                <button className={button} disabled={busy || !!editing} onClick={() => {
                  setEditor(activity); setDeleteId(undefined); setError("");
                }}>Edit</button>
                {activity.status === "active" ? (
                  <button className={button} disabled={busy || !!editing} onClick={() => move(activity, "completed")}>Complete</button>
                ) : (
                  <button className={button} disabled={busy || !!editing} onClick={() => move(activity, "active")}>Restore</button>
                )}
                {activity.status !== "archived" && <button className={button} disabled={busy || !!editing}
                  onClick={() => move(activity, "archived")}>Archive</button>}
                <button className={button} disabled={busy || !!editing} onClick={() => setDeleteId(activity.id)}>Delete</button>
              </div>
              {deleteId === activity.id && (
                <div className="mt-4 space-y-3 border-t border-line pt-4">
                  <p>Delete this activity permanently?</p>
                  <div className="flex flex-wrap gap-2">
                    <button className={primary} disabled={busy} onClick={async () => {
                      if (await change(() => client.from("activities").delete().eq("id", activity.id)
                        .eq("user_id", userId).select("id").single(), "Activity deleted.")) setDeleteId(undefined);
                    }}>Delete permanently</button>
                    <button className={button} disabled={busy} onClick={() => setDeleteId(undefined)}>Cancel</button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
