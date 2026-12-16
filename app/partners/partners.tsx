"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { button, field, panel, primary } from "../activities/activity-form";
import { useSupabase } from "../supabase";
import {
  cancelPartnerInvite, cheerPresets, createPartnerInvite, loadPartners, redeemPartnerInvite, removePartner,
  sendPartnerCheer, type CheerPreset, type PartnerDashboard, type RedeemResult,
} from "./partner-data";

const redeemMessages: Record<Exclude<RedeemResult, "connected">, string> = {
  invalid: "This code is expired, already used, cancelled, or typed incorrectly. Check the code or ask your friend for a new one.",
  limited: "Too many attempts. Wait an hour before trying again.",
  self: "This is your own code. Enter a code from a friend.",
  duplicate: "You’re already connected to this friend.",
  capacity: "One of you already has five friends. Remove a friend before connecting.",
};

function friendName(name?: string) {
  return !name || name === "Partner" ? "Friend" : name;
}

const calendarDate = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: "UTC" });

function PartnerCard({ partner, disabled, send, remove }: {
  partner: PartnerDashboard["partners"][number];
  disabled: boolean;
  send: (id: string, preset: CheerPreset) => Promise<void>;
  remove: (id: string) => Promise<void>;
}) {
  const [cheer, setCheer] = useState<CheerPreset>(cheerPresets[0]);
  const [confirming, setConfirming] = useState(false);
  const { id, progress } = partner;
  const removeButton = useRef<HTMLButtonElement>(null);

  return (
    <li className={panel}>
      <h3 className="break-words text-lg font-semibold">{friendName(progress.display_name)}</h3>
      <p className="mt-2">Current streak: {progress.current_streak} {progress.current_streak === 1 ? "day" : "days"}</p>
      <p className="text-sm text-muted">Last check-in: {progress.last_check_in
        ? <time dateTime={progress.last_check_in}>{calendarDate.format(new Date(progress.last_check_in))}</time>
        : "None yet"}</p>
      <h4 className="mb-1 mt-4 font-medium">This week</h4>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div><dt className="text-muted">Done</dt><dd>{progress.done}</dd></div>
        <div><dt className="text-muted">Partly done</dt><dd>{progress.partly_done}</dd></div>
        <div><dt className="text-muted">Skipped</dt><dd>{progress.skipped}</dd></div>
        <div><dt className="text-muted">Not checked in</dt><dd>{progress.not_checked_in}</dd></div>
      </dl>
      <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={(event) => {
        event.preventDefault();
        void send(id, cheer);
      }}>
        <label className="min-w-36 flex-1">Choose a cheer
          <select className={field} value={cheer} disabled={disabled}
            onChange={(event) => {
              const preset = cheerPresets.find((option) => option === event.target.value);
              if (preset) setCheer(preset);
            }}>
            {cheerPresets.map((preset) => <option key={preset}>{preset}</option>)}
          </select>
        </label>
        <button className={primary} disabled={disabled}>Send cheer</button>
      </form>
      <button type="button" ref={removeButton} className={`mt-3 ${button}`} aria-expanded={confirming}
        disabled={disabled} onClick={() => setConfirming((value) => !value)}>Remove friend</button>
      {confirming && <div className="mt-3 space-y-2">
        <p>Remove {friendName(progress.display_name)}? You’ll both lose access to each other’s progress.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primary} disabled={disabled} onClick={() => void remove(id)}>Confirm removal</button>
          <button type="button" className={button} disabled={disabled} onClick={() => {
            setConfirming(false);
            removeButton.current?.focus();
          }}>Keep friend</button>
        </div>
      </div>}
    </li>
  );
}

function PartnerControls({ client }: { client: SupabaseClient }) {
  const [dashboard, setDashboard] = useState<PartnerDashboard>();
  const [loadError, setLoadError] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const reading = useRef<AbortController | null>(null);
  const writing = useRef(false);
  const mounted = useRef(false);
  const inviteInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    if (!mounted.current) return;
    reading.current?.abort();
    const controller = new AbortController();
    reading.current = controller;
    try {
      const data = await loadPartners(client, controller.signal);
      if (!controller.signal.aborted) {
        setLoadError("");
        setDashboard(data);
      }
    } catch (cause) {
      if (controller.signal.aborted) return;
      setDashboard(undefined);
      const code = (cause as { code?: string } | null)?.code;
      setLoadError(code === "PGRST202"
        ? "The Friends page isn’t set up on this database yet. Ask First Arc support for help."
        : "Could not load Friends. Check your connection and try again.");
    }
  }, [client]);

  useEffect(() => {
    mounted.current = true;
    const initialLoad = window.setTimeout(() => void refresh(), 0);
    function refreshVisible() {
      if (!writing.current && document.visibilityState === "visible") void refresh();
    }
    document.addEventListener("visibilitychange", refreshVisible);
    window.addEventListener("focus", refreshVisible);
    const timer = window.setInterval(refreshVisible, 30_000);
    return () => {
      mounted.current = false;
      reading.current?.abort();
      document.removeEventListener("visibilitychange", refreshVisible);
      window.removeEventListener("focus", refreshVisible);
      window.clearTimeout(initialLoad);
      window.clearInterval(timer);
    };
  }, [refresh]);

  async function change(action: () => Promise<string | undefined>) {
    if (writing.current) return;
    writing.current = true;
    setPending(true);
    setNotice("");
    setError("");
    try {
      const message = await action();
      if (!mounted.current) return;
      if (message) setNotice(message);
      await refresh();
    } catch {
      if (mounted.current) setError("Could not make that change. Check your connection and try again.");
    } finally {
      writing.current = false;
      if (mounted.current) setPending(false);
    }
  }

  async function join(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!code.trim()) return;
    await change(async () => {
      const result = await redeemPartnerInvite(client, code);
      if (result !== "connected") {
        setError(redeemMessages[result]);
        return;
      }
      setCode("");
      return "You’re connected.";
    });
  }

  function cheer(id: string, preset: CheerPreset) {
    return change(async () => {
      const result = await sendPartnerCheer(client, id, preset);
      if (result === "sent") return "Cheer sent.";
      setError(result === "limited"
        ? "You’ve sent three cheers to this friend today. You can send more after midnight UTC."
        : "This friend is no longer connected.");
    });
  }

  async function copyInvite(value: string) {
    setNotice("");
    setError("");
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Invite code copied.");
    } catch {
      inviteInput.current?.focus();
      inviteInput.current?.select();
      setNotice("The code is selected. Use your device’s Copy command.");
    }
  }

  const invite = dashboard?.invite;
  return (
    <div className="space-y-4">
      <div className="sticky top-2 z-[1] empty:hidden">
        {notice && <p role="status" className={panel}>{notice}</p>}
        {error && <p role="alert" className={`${panel} border-l-2 border-l-accent`}>{error}</p>}
      </div>
      {loadError && <div className={panel}>
        <p role="alert">{loadError}</p>
        <button type="button" className={`mt-2 ${button}`} onClick={() => void refresh()}>Try again</button>
      </div>}
      {!dashboard && !loadError && <p role="status">Loading friends…</p>}
      {dashboard && <>
        <section className={`${panel} space-y-3`}>
          <h2 className="text-xl font-semibold">Invite a friend</h2>
          <p className="text-muted">Share your code with one friend. It works once and expires after seven days.</p>
          {invite ? <>
            <label className="block">Your invite code
              <input className={`${field} w-40 font-mono tracking-widest`} ref={inviteInput} readOnly
                value={invite.code} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primary} disabled={pending}
                onClick={() => void copyInvite(invite.code)}>Copy code</button>
              <button type="button" className={button} disabled={pending} onClick={() => void change(async () => {
                await cancelPartnerInvite(client);
                return "Invite cancelled.";
              })}>Cancel invite</button>
            </div>
          </> : <button type="button" className={primary} disabled={pending} onClick={() => void change(async () => {
            await createPartnerInvite(client);
            return "Invite code created.";
          })}>Create invite code</button>}
        </section>
        <form className={`${panel} space-y-3`} onSubmit={(event) => void join(event)}>
          <h2 className="text-xl font-semibold">Enter a friend’s code</h2>
          <label className="block">Friend’s invite code
            <input className={field} value={code} onChange={(event) => setCode(event.target.value.toUpperCase())}
              maxLength={32} autoComplete="off" autoCapitalize="characters" spellCheck={false} required disabled={pending} />
          </label>
          <button className={primary} disabled={pending || !code.trim()}>Connect</button>
        </form>
        <section aria-labelledby="partner-list">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 id="partner-list" className="text-xl font-semibold">Your friends · {dashboard.partners.length} of 5</h2>
            <button type="button" className={button} disabled={pending} onClick={() => void refresh()}>Refresh friends</button>
          </div>
          {dashboard.partners.length ? <ul className="space-y-3">
            {dashboard.partners.map((partner) => <PartnerCard key={partner.id} partner={partner} disabled={pending}
              send={cheer} remove={(id) => change(async () => {
                await removePartner(client, id);
                return "Friend removed.";
              })} />)}
          </ul> : <p className={panel}>No friends yet. Share your code or enter a friend’s code to connect.</p>}
        </section>
        <section className={panel} aria-labelledby="partner-cheers">
          <h2 id="partner-cheers" className="text-xl font-semibold">Received cheers</h2>
          {dashboard.cheers.length ? <ul className="mt-2 divide-y divide-line">
            {dashboard.cheers.map((item) => <li key={item.id} className="py-2">
              <p className="break-words">{item.preset} <span className="text-sm text-muted">
                · {friendName(dashboard.partners.find((partner) => partner.id === item.connection_id)?.progress.display_name)}
              </span></p>
            </li>)}
          </ul> : <p className="mt-2 text-muted">No cheers yet.</p>}
        </section>
      </>}
    </div>
  );
}

export default function Friends() {
  const client = useSupabase();
  const [user, setUser] = useState<User | null>();
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, [client]);

  return <>
    <h1 className="mb-4 text-3xl font-semibold">Friends</h1>
    <div className="mb-4 space-y-2 text-muted">
      <p>If you haven’t set a display name, friends see “Friend”. Friends can see your display name, current streak, this week’s counts for Done, Partly done, Skipped, and Not checked in, and the date of your last check-in. Your progress uses your own saved time zone.</p>
      <p>Your goals, activities, notes, reviews, settings, and email address are private.</p>
    </div>
    <details className={`mb-5 ${panel} py-2`}>
      <summary className="min-h-11 arc-help py-2.5">Help with friends <span aria-hidden="true">?</span></summary>
      <p className="pb-2 text-muted">Share an invite code or enter a friend’s code. You can have up to five friends. Send a preset cheer, or remove a friend whenever you want.</p>
      <Link href="/help#friends" className="inline-flex min-h-11 items-center underline">Read more about friends</Link>
    </details>
    {client === null || user === null ? <Link className={primary} href="/sign-in">Go to sign-in</Link>
      : !client || !user ? <p role="status">Loading your account…</p>
      : <PartnerControls key={user.id} client={client} />}
  </>;
}
