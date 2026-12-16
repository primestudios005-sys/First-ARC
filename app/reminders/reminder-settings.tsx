"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { button, field, panel, primary } from "../activities/activity-form";
import { useSupabase } from "../supabase";
import { useAccountTimeZone } from "../use-local-date";
import { loadPreferences, savePreferences, type ReminderPreferences } from "./preferences";

function ReminderForm({ client, owner, initial, accountZone }: {
  client: SupabaseClient;
  owner: string;
  initial: ReminderPreferences | null;
  accountZone: string | null;
}) {
  const [draft, setDraft] = useState<ReminderPreferences>(() => initial ?? {
    enabled: false, remind_at: "09:00", time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  function edit(change: Partial<ReminderPreferences>) {
    setDraft((value) => ({ ...value, ...change }));
    setNotice("");
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const preferences = await savePreferences(client, owner, { ...draft, time_zone: accountZone ?? draft.time_zone });
      setDraft(preferences);
      setNotice(preferences.enabled ? "Email reminders are on." : "Email reminders are off.");
    } catch {
      setError("Could not save your reminder preferences. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={`${panel} space-y-4`} onSubmit={submit}>
      <fieldset className="min-w-0 space-y-4" disabled={busy}>
        <label className="flex min-h-11 items-center gap-3 font-semibold">
          <input type="checkbox" className="size-5 accent-crimson" checked={draft.enabled}
            onChange={(event) => edit({ enabled: event.target.checked })} />
          Send me a daily email reminder
        </label>
        {draft.enabled && (
          <>
            <label className="block max-w-52 space-y-1">Reminder time
              <input className={field} type="time" required value={draft.remind_at}
                onChange={(event) => edit({ remind_at: event.target.value })} />
            </label>
            <div className="space-y-2">
              <p className="text-muted">Time zone: <span className="text-ink">{(accountZone ?? draft.time_zone).replaceAll("_", " ")}</span></p>
              <Link className="inline-flex min-h-11 items-center text-muted underline" href="/settings#profile">Manage account time zone</Link>
              {!accountZone && <button type="button" className={button}
                onClick={() => edit({ time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone })}>
                Use this device’s time zone
              </button>}
            </div>
          </>
        )}
      </fieldset>
      <button className={primary} disabled={busy}>{busy ? "Saving…" : "Save preferences"}</button>
      {notice && <p role="status" className="text-muted">{notice}</p>}
      {error && <p role="alert" className="border-l-2 border-accent pl-3">{error}</p>}
    </form>
  );
}

export function Preferences({ client, owner, accountZone }: { client: SupabaseClient; owner: string; accountZone: string | null }) {
  const [preferences, setPreferences] = useState<ReminderPreferences | null>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void loadPreferences(client, owner, controller.signal).then((data) => {
      if (!controller.signal.aborted) setPreferences(data);
    }).catch((error: { code?: string } | null) => {
      if (controller.signal.aborted) return;
      setError(error?.code === "PGRST205" || error?.code === "42P01"
        ? "Apply the Email reminders migration, then try again."
        : "Could not load your reminder preferences. Check your connection and try again.");
    });
    return () => controller.abort();
  }, [client, owner, revision]);

  if (error) return (
    <div className={panel}>
      <p role="alert">{error}</p>
      <button className={`mt-3 ${button}`} onClick={() => {
        setError("");
        setRevision((value) => value + 1);
      }}>Try again</button>
    </div>
  );
  if (preferences === undefined) return <p role="status">Loading your reminder preferences…</p>;
  return <ReminderForm client={client} owner={owner} initial={preferences} accountZone={accountZone} />;
}

export default function ReminderSettings({ preview }: { preview: boolean }) {
  const client = useSupabase();
  const [owner, setOwner] = useState<string | null>();
  const accountZone = useAccountTimeZone(client, owner);

  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => setOwner(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, [client]);

  return (
    <>
      <h1 className="mb-4 text-3xl font-semibold">Email reminders</h1>
      <details className={`mb-5 ${panel} py-2`}>
        <summary className="min-h-11 arc-help py-2.5">Help with email reminders <span aria-hidden="true">?</span></summary>
        <p className="pb-2 text-muted">Choose a time for a daily email to your sign-in address. An account time zone overrides the reminder time zone. Otherwise, reminders use the time zone saved here. To stop emails, clear the checkbox and save.</p>
      </details>
      {preview && <p className="mb-4 text-sm text-muted">This preview saves preferences. Email delivery is disabled here.</p>}
      {client === null || owner === null ? (
        <div className={panel}><p className="mb-4">Sign in to manage your email reminders.</p>
          <Link className={primary} href="/sign-in">Go to sign-in</Link></div>
      ) : !client || !owner || accountZone === undefined ? (
        <p role="status">Loading your reminder preferences…</p>
      ) : <Preferences key={owner} client={client} owner={owner} accountZone={accountZone} />}
    </>
  );
}
