"use client";

import Link from "next/link";
import { Preferences } from "../reminders/reminder-settings";
import AccountDetails from "./account-details";
import { LegalLinks } from "../legal-links";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { button, field, panel, primary } from "../activities/activity-form";
import { useSupabase } from "../supabase";
import { ThemeSettings } from "../theme";
import { deleteAccount, exportAccount, loadAccountSettings, saveAccountSettings, type AccountSettings } from "./account-data";

function ProfileForm({ client, owner, initial, onSaved }: { client: SupabaseClient; owner: string; initial: AccountSettings | null; onSaved: (settings: AccountSettings) => void }) {
  const [name, setName] = useState(initial?.display_name ?? "");
  const [zone, setZone] = useState(initial?.time_zone ?? "");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zones = [...new Set(["UTC", deviceZone, initial?.time_zone ?? "UTC", ...Intl.supportedValuesOf("timeZone")])].sort();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const result = await saveAccountSettings(client, owner, { display_name: name, time_zone: zone || null });
      onSaved(result);
      setName(result.display_name);
      setZone(result.time_zone ?? "");
      setNotice("Settings saved.");
    } catch {
      setError("Could not save your settings. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form id="profile" className={`${panel} space-y-4`} onSubmit={submit}>
      <h2 className="text-xl font-semibold">Profile</h2>
      <label className="block space-y-1">Display name
        <input className={field} value={name} maxLength={80} disabled={busy} autoComplete="name"
          onChange={(event) => { setName(event.target.value); setNotice(""); }} />
      </label>
      <label className="block space-y-1">Time zone
        <select className={field} value={zone} disabled={busy}
          onChange={(event) => { setZone(event.target.value); setNotice(""); }}>
          <option value="">Use device time zone ({deviceZone})</option>
          {zones.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
        </select>
      </label>
      <p className="text-sm text-muted">A saved time zone applies to Today, streaks, Week, and email reminders. With device time selected, reminders keep the time zone saved in their own preferences.</p>
      <button className={primary} disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert" className="border-l-2 border-accent pl-3">{error}</p>}
    </form>
  );
}

function AccountControls({ client, user, preview }: { client: SupabaseClient; user: User; preview: boolean }) {
  const router = useRouter();
  const [profile, setProfile] = useState<AccountSettings | null>();
  const [profileError, setProfileError] = useState("");
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState<"export" | "delete" | "sign-out">();
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void loadAccountSettings(client, user.id, controller.signal).then((value) => {
      if (!controller.signal.aborted) setProfile(value);
    }).catch((error: { code?: string } | null) => {
      if (!controller.signal.aborted) setProfileError(error?.code === "PGRST205" || error?.code === "42P01"
        ? "Apply the Account Settings migration, then try again."
        : "Could not load your settings. Check your connection and try again.");
    });
    return () => controller.abort();
  }, [client, user.id, retry]);

  async function download() {
    if (pending) return;
    setPending("export");
    setError("");
    setNotice("");
    try {
      const data = await exportAccount(client, user.id);
      const url = URL.createObjectURL(new Blob([JSON.stringify({ ...data, email: user.email ?? null }, null, 2)], {
        type: "application/json",
      }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "first-arc-export.json";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setNotice("Download started.");
    } catch {
      setError("Could not export your data. Check your connection and try again.");
    } finally {
      setPending(undefined);
    }
  }

  const [signOutError, setSignOutError] = useState("");

  async function signOut() {
    if (pending) return;
    setPending("sign-out");
    setSignOutError("");
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) setSignOutError("Could not sign out. Try again shortly.");
      else router.replace("/sign-in");
    } catch {
      setSignOutError("Could not sign out. Try again shortly.");
    } finally {
      setPending(undefined);
    }
  }

  async function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || confirmation !== "DELETE") return;
    setPending("delete");
    setError("");
    setNotice("");
    try {
      await deleteAccount(client, user.id, confirmation);
    } catch {
      setError("Could not confirm account deletion. Check your connection and try again.");
      setPending(undefined);
      return;
    }
    try {
      await client.auth.signOut({ scope: "local" });
    } finally {
      router.replace("/sign-in");
    }
  }

  return (
    <div className="space-y-4">
      <section className={`${panel} space-y-3`}>
        <h2 className="text-xl font-semibold">Account</h2>
        <p className="break-words text-muted">{user.email}</p>
        <div className="flex flex-wrap gap-2">
          <Link className={primary} href="/today">Open Today</Link>
          <button className={button} type="button" onClick={() => void signOut()} disabled={!!pending}>
            {pending === "sign-out" ? "Signing out…" : "Sign out"}
          </button>
        </div>
        <AccountDetails client={client} user={user} />
        {signOutError && <p role="alert" className="border-l-2 border-accent pl-3">{signOutError}</p>}
      </section>
      {profileError ? (
        <section className={panel}>
          <p role="alert">{profileError}</p>
          <button className={`mt-3 ${button}`} onClick={() => { setProfileError(""); setRetry((count) => count + 1); }}>Try again</button>
        </section>
      ) : profile === undefined ? <p role="status">Loading your settings…</p>
        : <ProfileForm client={client} owner={user.id} initial={profile} onSaved={setProfile} />}
      <section id="email-reminders" className="space-y-3">
        <h2 className="text-xl font-semibold">Email reminders</h2>
        <p className="text-sm text-muted">Choose a local time for a daily email. Your saved account time zone takes precedence.</p>
        {preview && <p className="text-sm text-muted">This preview saves preferences. Email delivery is disabled here.</p>}
        {profileError ? <p className="text-sm text-muted">Reload your profile settings above to manage reminders.</p>
          : profile === undefined ? <p role="status">Loading your reminder preferences…</p>
            : <Preferences client={client} owner={user.id} accountZone={profile?.time_zone ?? null} />}
      </section>
      <section className={`${panel} space-y-3`}>
        <h2 className="text-xl font-semibold">Your data</h2>
        <p className="text-muted">Download your goals, milestones, activities, check-ins, weekly reviews, settings, and reminder preferences as JSON.</p>
        <button className={button} disabled={!!pending} onClick={() => void download()}>
          {pending === "export" ? "Preparing download…" : "Download my data"}
        </button>
        <details>
          <summary className="min-h-11 arc-help py-2.5 text-muted">Delete my account</summary>
          <p className="mb-3">This permanently deletes your account and its First Arc data. Download anything you want to keep first.</p>
          <form className="space-y-3" onSubmit={remove}>
            <label className="block space-y-1">Type DELETE to confirm
              <input className={field} value={confirmation} disabled={!!pending}
                onChange={(event) => setConfirmation(event.target.value)} autoComplete="off" />
            </label>
            <button className={primary} disabled={!!pending || confirmation !== "DELETE"}>
              {pending === "delete" ? "Deleting…" : "Permanently delete account"}
            </button>
          </form>
        </details>
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert" className="border-l-2 border-accent pl-3">{error}</p>}
      </section>
    </div>
  );
}

export default function Settings({ preview }: { preview: boolean }) {
  const client = useSupabase();
  const [user, setUser] = useState<User | null>();
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, [client]);

  return (
    <>
      <h1 className="mb-4 text-3xl font-semibold">Settings</h1>
      <details className={`mb-5 ${panel} py-2`}>
        <summary className="min-h-11 arc-help py-2.5">Help with settings <span aria-hidden="true">?</span></summary>
        <p className="pb-2 text-muted">Change your email or password, check your sign-in methods, update your name or time zone, manage reminders under Email reminders, download a copy of your data before deleting your account, or send feedback about First Arc.</p>
      </details>
      <div className="mb-4"><ThemeSettings /></div>
      <Link className={`mb-4 ${button}`} href="/tour">Replay the tour</Link>
      {client === null || user === null ? <Link className={primary} href="/sign-in">Go to sign-in</Link>
        : !client || !user ? <p role="status">Loading your account…</p>
        : <AccountControls key={user.id} client={client} user={user} preview={preview} />}
      <Link className={`mt-5 ${button}`} href="/feedback?from=settings">Send feedback</Link>
      <nav aria-label="Legal" className="mt-5 flex flex-wrap gap-2"><LegalLinks /></nav>
    </>
  );
}
