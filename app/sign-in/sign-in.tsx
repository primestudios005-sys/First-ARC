"use client";

import Link from "next/link";
import { meetsPasswordRules } from "../auth/password-rules";
import PasswordField from "../auth/password-field";
import { authEmailReturn } from "../auth/password-session";
import { useRouter, useSearchParams } from "next/navigation";
import { GoogleMark } from "./google-mark";
import { useSupabase } from "../supabase";
import { useEffect, useState, type FormEvent } from "react";

const inputClass = "arc-input";
const buttonClass = "arc-primary w-full";
const resendDelay = 60_000;
const resendKey = "first-arc-confirm-resend";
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
  const [mode, setMode] = useState<"password" | "signup" | "code">("password");
  const [password, setPassword] = useState("");
  const [confirmAddress, setConfirmAddress] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [notice, setNotice] = useState("");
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

  useEffect(() => {
    if (!resendAt) return;
    const timer = window.setTimeout(() => setResendAt(0), Math.max(0, resendAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [resendAt]);

  function restrictResend() {
    const until = Date.now() + resendDelay;
    setResendAt(until);
    try { localStorage.setItem(resendKey, String(until)); } catch {}
  }

  async function resend() {
    if (!client || pending) return;
    let next = resendAt;
    try { next = Math.max(next, Number(localStorage.getItem(resendKey)) || 0); } catch {}
    if (next > Date.now()) {
      setResendAt(next);
      return;
    }
    restrictResend();
    setPending("email");
    try {
      await client.auth.resend({
        type: "signup", email: confirmAddress,
        options: { emailRedirectTo: authEmailReturn("/auth/email") },
      });
    } catch {
      // Use the same response for registered and unregistered addresses.
    } finally {
      setNotice("If confirmation is still needed, check your email for a new link.");
      setPending(undefined);
    }
  }

  function switchMode(next: typeof mode) {
    setMode(next);
    setPassword("");
    setConfirmAddress("");
    setNotice("");
    resetCode();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || pending || (mode === "signup" && !meetsPasswordRules(password))) return;
    setDismissedReturnError(true);
    setPending("email");
    setError("");

    try {
      if (mode === "signup") {
        const address = email.trim();
        const { error } = await client.auth.signUp({
          email: address, password,
          options: { emailRedirectTo: authEmailReturn("/auth/email") },
        });
        if (error?.code === "weak_password" || error?.code === "validation_failed") {
          setError(error.message);
        } else if (error && error.code !== "user_already_exists" && error.code !== "email_exists") {
          setError(error.status === 429 ? "Please wait before requesting another email." : "We couldn’t start sign-up. Please try again.");
        } else {
          setPassword("");
          setConfirmAddress(address);
          restrictResend();
        }
      } else if (mode === "password") {
        const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          setError(error.code === "email_not_confirmed" ? "Confirm your email before signing in."
            : error.status === 429 ? "Too many attempts. Please wait and try again."
            : "That email and password didn’t work. Try again, reset your password, or use an email code.");
        } else router.replace("/today");
      } else if (sentTo) {
        const { error } = await client.auth.verifyOtp({
          email: sentTo, token: token.trim(), type: "email",
        });
        if (error) setError("That code could not be verified. Check it or request a new code.");
        else router.replace("/today");
      } else {
        const address = email.trim();
        const { error } = await client.auth.signInWithOtp({ email: address, options: { emailRedirectTo: authEmailReturn("/auth/email") } });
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

  if (confirmAddress) return <div className="space-y-4">
    <h1 className="text-3xl font-semibold">Check your email</h1>
    <p>If this address needs confirmation, we’ll send a link to <strong className="break-all">{confirmAddress}</strong>.</p>
    <button className="arc-secondary" type="button" disabled={Boolean(pending || resendAt)} onClick={() => void resend()}>
      {resendAt ? "Resend available shortly" : "Resend confirmation email"}
    </button>
    {notice && <p role="status">{notice}</p>}
    <div><button type="button" className="arc-quiet" onClick={() => switchMode("password")}>Back to sign in</button></div>
  </div>;

  const returnError = !dismissedReturnError && (googleResult === "cancelled" || googleResult === "failed")
    ? returnErrors[googleResult]
    : "";
  const message = error || returnError;

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">{mode === "signup" ? "Create an account" : "Sign in"}</h1>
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
        {mode === "code" && <p className="break-words text-muted">
          {sentTo ? `Enter the code sent to ${sentTo}.` : "Get a one-time code by email."}
        </p>}
        {!client && <p role="status">Set the Supabase values in .env.local to enable sign-in.</p>}
        {mode === "code" && sentTo ? (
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
        {mode !== "code" && <PasswordField value={password} onChange={setPassword}
          isNew={mode === "signup"} disabled={Boolean(pending)} />}
        <button className={buttonClass} disabled={!client || Boolean(pending) || (mode === "signup" && !meetsPasswordRules(password))}>
          {mode !== "code" ? (pending === "email" ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in with password") : sentTo ? (pending === "email" ? "Verifying…" : "Verify code") : (pending === "email" ? "Sending…" : "Send code")}
        </button>
        {mode === "code" && sentTo && (
          <button className="arc-quiet text-sm underline"
            type="button" onClick={resetCode} disabled={Boolean(pending)}>Request a new code or change email</button>
        )}
      </form>
      <div className="mt-3 flex flex-wrap gap-x-2 text-sm">
        {mode === "password" ? <>
          <button type="button" className="arc-quiet underline" disabled={Boolean(pending)} onClick={() => switchMode("code")}>Email me a code instead</button>
          <button type="button" className="arc-quiet underline" disabled={Boolean(pending)} onClick={() => switchMode("signup")}>Create an account</button>
          <Link href="/forgot-password" className="arc-quiet underline">Forgot password?</Link>
        </> : <button type="button" className="arc-quiet underline" disabled={Boolean(pending)} onClick={() => switchMode("password")}>Back to password sign-in</button>}
      </div>
      <details className="mt-3 text-sm">
        <summary className="arc-help">Help with sign-in <span aria-hidden="true">?</span></summary>
        <p className="text-muted">Use a password, Google, or an email code. Use the same verified email to open your existing account.</p>
      </details>
    </>
  );
}
