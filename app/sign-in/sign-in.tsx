"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { GoogleMark } from "./google-mark";
import { useSupabase } from "../supabase";
import { useEffect, useState, type FormEvent } from "react";

const inputClass = "arc-input";
const buttonClass = "arc-primary w-full";
const returnErrors = {
  cancelled: "Google sign-in was cancelled. Try again or use an email code.",
  failed: "Could not complete Google sign-in. Try again or use an email code.",
};

export default function SignIn() {
  const client = useSupabase();
  const router = useRouter();
  const googleResult = useSearchParams().get("google");
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [token, setToken] = useState("");
  const [pending, setPending] = useState<"email" | "google">();
  const [error, setError] = useState("");
  const [dismissedReturnError, setDismissedReturnError] = useState(false);

  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (signedIn) router.replace("/today");
  }, [router, signedIn]);

  useEffect(() => {
    function resetPending(event: PageTransitionEvent) {
      if (event.persisted) setPending(undefined);
    }
    window.addEventListener("pageshow", resetPending);
    return () => window.removeEventListener("pageshow", resetPending);
  }, []);

  async function continueWithGoogle() {
    if (!client || pending) return;
    setDismissedReturnError(true);
    setPending("google");
    setError("");
    try {
      const redirectTo = new URL("/auth/callback", window.location.origin).href;
      const { data, error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error || !data.url) throw error ?? new Error("Missing Google sign-in URL");
      window.location.assign(data.url);
    } catch {
      setError("Could not start Google sign-in. Try again or use an email code.");
      setPending(undefined);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || pending) return;
    setDismissedReturnError(true);
    setPending("email");
    setError("");

    try {
      if (sentTo) {
        const { error } = await client.auth.verifyOtp({
          email: sentTo, token: token.trim(), type: "email",
        });
        if (error) setError("That code could not be verified. Check it or request a new code.");
        else router.replace("/today");
      } else {
        const address = email.trim();
        const { error } = await client.auth.signInWithOtp({ email: address });
        if (error) setError("Could not send a code. Check the address and try again shortly.");
        else setSentTo(address);
      }
    } catch {
      setError("Could not reach Supabase. Try again shortly.");
    } finally {
      setPending(undefined);
    }
  }

  function resetCode() {
    setSentTo("");
    setToken("");
    setError("");
  }

  if (signedIn || client === undefined || (client && !ready)) return <p role="status">Loading sign-in…</p>;

  const returnError = !dismissedReturnError && (googleResult === "cancelled" || googleResult === "failed")
    ? returnErrors[googleResult]
    : "";
  const message = error || returnError;

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
      {message && <p role="alert" className="mt-4 border-l-2 border-accent pl-3">{message}</p>}
      <button type="button" className="arc-secondary mt-5 w-full gap-3"
        disabled={!client || Boolean(pending)} onClick={() => void continueWithGoogle()}>
        <GoogleMark />
        {pending === "google" ? "Opening Google…" : "Continue with Google"}
      </button>
      <div className="mt-5 flex items-center gap-3 text-sm text-muted">
        <span aria-hidden="true" className="flex-1 border-t border-line" />
        or
        <span aria-hidden="true" className="flex-1 border-t border-line" />
      </div>
      <form onSubmit={submit} className="mt-4 space-y-5">
        <p className="break-words text-muted">
          {sentTo ? `Enter the code sent to ${sentTo}.` : "Get a one-time code by email."}
        </p>
        {!client && <p role="status">Set the Supabase values in .env.local to enable sign-in.</p>}
        {sentTo ? (
          <label className="block space-y-2">
            <span>Email code</span>
            <input className={inputClass} value={token} onChange={(event) => setToken(event.target.value)}
              autoComplete="one-time-code" inputMode="numeric" required autoFocus />
          </label>
        ) : (
          <label className="block space-y-2">
            <span>Email address</span>
            <input className={inputClass} type="email" value={email}
              onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
          </label>
        )}
        <button className={buttonClass} disabled={!client || Boolean(pending)}>
          {sentTo ? (pending === "email" ? "Verifying…" : "Verify code") : (pending === "email" ? "Sending…" : "Send code")}
        </button>
        {sentTo && (
          <button className="arc-quiet text-sm underline"
            type="button" onClick={resetCode} disabled={Boolean(pending)}>Request a new code or change email</button>
        )}
      </form>
    </>
  );
}
