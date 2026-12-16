"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { field, button } from "../activities/activity-form";
import PasswordField from "../auth/password-field";
import { authEmailReturn, finishPasswordChange } from "../auth/password-session";

export default function AccountDetails({ client, user }: { client: SupabaseClient; user: User }) {
  const [hasPassword, setHasPassword] = useState<boolean>();
  const [passwordStatusError, setPasswordStatusError] = useState(false);
  const [email, setEmail] = useState("");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<"email" | "password">();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const google = user.identities?.some(({ provider }) => provider === "google") ?? false;

  useEffect(() => {
    const controller = new AbortController();
    void client.rpc("first_arc_has_password").abortSignal(controller.signal).then(({ data, error }) => {
      if (controller.signal.aborted) return;
      if (error || typeof data !== "boolean") setPasswordStatusError(true);
      else setHasPassword(data);
    });
    return () => controller.abort();
  }, [client]);

  async function changeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending("email");
    setError("");
    setNotice("");
    try {
      const { error } = await client.auth.updateUser({ email: email.trim() }, {
        emailRedirectTo: authEmailReturn("/auth/email"),
      });
      if (error?.status === 429) setError("Please wait before requesting another confirmation email.");
      else if (error && !["email_exists", "user_already_exists"].includes(error.code ?? "")) {
        setError("We couldn’t request an email change. Check the address and try again.");
      } else {
        setEmail("");
        setNotice("If the new address can be used, we’ll send it a confirmation link. Your current address stays active until the change is confirmed.");
      }
    } catch {
      setError("We couldn’t request an email change. Please try again.");
    } finally {
      setPending(undefined);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending("password");
    setError("");
    setNotice("");
    try {
      const result = await client.auth.updateUser({ password, current_password: current });
      if (result.error) {
        const code = result.error.code;
        setError(code === "current_password_mismatch" ? "The current password didn’t match."
          : code === "reauthentication_needed" ? "Sign in again before changing your password, or request a reset link."
          : code === "weak_password" ? "Choose a stronger password with at least 8 characters."
          : code === "same_password" ? "Choose a password different from the current one."
          : "We couldn’t change your password. Try again or request a reset link.");
        return;
      }
      setCurrent("");
      setPassword("");
      setNotice(await finishPasswordChange(client));
    } catch {
      setError("We couldn’t change your password. Please try again.");
    } finally {
      setPending(undefined);
    }
  }

  return <>
    <div>
      <h3 className="font-semibold">Sign-in methods</h3>
      <ul className="list-disc pl-5 text-sm text-muted">
        {user.email && <li>Email code</li>}
        {google && <li>Google</li>}
        {hasPassword && <li>Password</li>}
      </ul>
    </div>
    <details>
      <summary className="arc-help">Change email</summary>
      <form className="space-y-3" onSubmit={changeEmail}>
        <label className="block space-y-2">New email address
          <input type="email" autoComplete="email" className={field} required value={email}
            disabled={Boolean(pending)} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <p className="text-sm text-muted">Your current address stays active until the change is confirmed. Reminders then go to the confirmed address.</p>
        <button className={button} disabled={Boolean(pending)}>Request email change</button>
      </form>
    </details>
    {passwordStatusError ? <p className="text-sm text-muted">Password status is unavailable. You can still <Link href="/forgot-password" className="arc-quiet underline">request a reset link</Link>.</p>
      : hasPassword === false ? <Link className={button} href="/forgot-password">Set a password</Link>
      : hasPassword && <details>
        <summary className="arc-help">Change password</summary>
        <form className="space-y-3" onSubmit={changePassword}>
          <PasswordField label="Current password" value={current} onChange={setCurrent} disabled={Boolean(pending)} />
          <PasswordField label="New password" value={password} onChange={setPassword} isNew disabled={Boolean(pending)} />
          <button className={button} disabled={Boolean(pending)}>Save new password</button>
          <Link className="arc-quiet underline" href="/forgot-password">Forgot password?</Link>
        </form>
      </details>}
    {notice && <p role="status">{notice}</p>}
    {error && <p className="border-l-2 border-accent pl-3" role="alert">{error}</p>}
  </>;
}
