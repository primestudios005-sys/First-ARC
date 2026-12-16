"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { field, panel, primary } from "../activities/activity-form";
import { useSupabase } from "../supabase";
import PasswordField from "./password-field";
import { authEmailReturn, finishPasswordChange } from "./password-session";

function subscribeToFragment(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function useEmailLink() {
  const query = useSearchParams();
  const hash = useSyncExternalStore(subscribeToFragment, () => window.location.hash, () => "");
  return hash ? new URLSearchParams(hash.slice(1)) : query;
}

const recoveryNotice = "If that address has a First Arc account, we’ll send a link to set a password.";

export function ForgotPassword() {
  const client = useSupabase();
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [requested, setRequested] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || pending || requested) return;
    setPending(true);
    try {
      await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: authEmailReturn("/reset-password") });
    } catch {
      // Keep the response independent of whether the address has an account.
    } finally {
      setRequested(true);
      setPending(false);
    }
  }

  return <section className={`${panel} space-y-4`}>
    <h1 className="text-3xl font-semibold">Reset your password</h1>
    {requested ? <><p role="status">{recoveryNotice}</p><p>Open the link in the browser where you requested it.</p></> : <form onSubmit={submit} className="space-y-4">
      <label className="block space-y-2">Email address
        <input type="email" autoComplete="email" required className={field} value={email}
          onChange={(event) => setEmail(event.target.value)} disabled={pending} />
      </label>
      <button className={primary} disabled={!client || pending}>{pending ? "Requesting…" : "Send reset link"}</button>
    </form>}
    <Link className="arc-quiet underline" href="/sign-in">Back to sign in</Link>
  </section>;
}

export function ResetPassword() {
  const client = useSupabase();
  const code = useSearchParams().get("code");
  const verified = useRef<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || pending || !code) return;
    setPending(true);
    setError("");
    try {
      if (!verified.current) {
        let recoverySession = false;
        const { data: { subscription } } = client.auth.onAuthStateChange((event) => {
          if (event === "PASSWORD_RECOVERY") recoverySession = true;
        });
        const response = await client.auth.exchangeCodeForSession(code).finally(() => subscription.unsubscribe());
        if (response.error || !response.data.session || !recoverySession) {
          setInvalid(true);
          return;
        }
        verified.current = response.data.session.user.id;
      }
      const { data, error } = await client.auth.getUser();
      if (error || data.user?.id !== verified.current) {
        setInvalid(true);
        return;
      }
      const result = await client.auth.updateUser({ password });
      if (result.error) {
        setError(result.error.code === "weak_password" ? "Choose a stronger password with at least 8 characters."
          : result.error.code === "same_password" ? "Choose a password different from the old one."
          : "We couldn’t save your password. Try again or request a new link.");
        return;
      }
      setPassword("");
      setNotice(await finishPasswordChange(client));
    } catch {
      setError("We couldn’t save your password. Try again or request a new link.");
    } finally {
      setPending(false);
    }
  }

  return <section className={`${panel} space-y-4`}>
    <h1 className="text-3xl font-semibold">Set a new password</h1>
    {notice ? <>
      <p role="status">{notice}</p>
      <Link href="/today" className={primary}>Open Today</Link>
    </> : !code || invalid ? <>
      <p role="alert">This password reset link has expired, was already used, or was opened in a different browser.</p>
      <Link href="/forgot-password" className={primary}>Request a new link</Link>
    </> : <form onSubmit={submit} className="space-y-4">
      <PasswordField label="New password" value={password} onChange={setPassword} isNew disabled={pending} />
      <button className={primary} disabled={!client || pending}>{pending ? "Saving…" : "Save password"}</button>
      {error && <p role="alert">{error}</p>}
    </form>}
  </section>;
}

export function ConfirmEmail() {
  const client = useSupabase();
  const params = useEmailLink();
  const hash = params.get("token_hash");
  const type = params.get("type");
  const valid = Boolean(hash && (type === "signup" || type === "email_change"));
  const [state, setState] = useState<"idle" | "pending" | "success" | "partial" | "error">("idle");
  const [destination, setDestination] = useState("/sign-in");

  async function confirm() {
    if (!client || !hash || (type !== "signup" && type !== "email_change") || state !== "idle") return;
    setState("pending");
    try {
      const { data, error } = await client.auth.verifyOtp({ token_hash: hash, type });
      if (error) {
        setState("error");
        return;
      }
      if (data.session) setDestination(type === "signup" ? "/today" : "/settings");
      setState(type === "email_change" && !data.session ? "partial" : "success");
    } catch {
      setState("error");
    }
  }

  return <section className={`${panel} space-y-4`}>
    <h1 className="text-3xl font-semibold">Confirm your email</h1>
    {!valid || state === "error" ? <>
      <p role="alert">This confirmation link has expired or already been used.</p>
      <Link className={primary} href={type === "email_change" ? "/settings" : "/sign-in"}>Request a new confirmation</Link>
    </> : state === "success" || state === "partial" ? <>
      <p role="status">{state === "partial" ? "Confirmation recorded. If your email is still unchanged, check the other inbox for a confirmation link." : "Email confirmed."}</p>
      <Link className={primary} href={destination}>Continue to First Arc</Link>
    </> : <button className={primary} disabled={!client || state === "pending"} onClick={() => void confirm()}>
      {state === "pending" ? "Confirming…" : "Confirm email"}
    </button>}
  </section>;
}
