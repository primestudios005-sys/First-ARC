"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSupabase } from "./supabase";
import { useEffect, useState, type FormEvent } from "react";

const inputClass = "w-full rounded-sm border border-silver/40 bg-background px-3 py-2.5";
const buttonClass = "w-full rounded-sm bg-crimson px-4 py-3 font-semibold text-ink disabled:opacity-60";

export default function SignIn() {
  const client = useSupabase();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState("");
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [token, setToken] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setSignedInEmail(session?.user.email ?? "");
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, [client]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || pending) return;
    setPending(true);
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
      setPending(false);
    }
  }

  function resetCode() {
    setSentTo("");
    setToken("");
    setError("");
  }

  async function signOut() {
    if (!client || pending) return;
    setPending(true);
    setError("");
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) setError("Could not sign out. Try again shortly.");
      else {
        resetCode();
        setEmail("");
      }
    } catch {
      setError("Could not sign out. Try again shortly.");
    } finally {
      setPending(false);
    }
  }

  if (client === undefined || (client && !ready)) return <p role="status">Loading sign-in…</p>;

  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">
        {signedInEmail ? "You’re signed in" : "Sign in"}
      </h1>
      {error && <p role="alert" className="mt-4 border-l-2 border-crimson pl-3">{error}</p>}
      {signedInEmail ? (
        <>
          <p className="mt-3 break-words text-silver">{signedInEmail}</p>
          <Link className={`mt-6 block text-center ${buttonClass}`} href="/today">Open today</Link>
          <Link className="mt-3 flex min-h-11 items-center justify-center rounded-sm border border-silver/30" href="/settings">Settings</Link>
          <button className="mt-3 min-h-11 w-full rounded-sm border border-silver/30" onClick={signOut} disabled={pending}>
            {pending ? "Signing out…" : "Sign out"}
          </button>
        </>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-5">
          <p className="break-words text-silver">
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
          <button className={buttonClass} disabled={!client || pending}>
            {sentTo ? (pending ? "Verifying…" : "Verify code") : (pending ? "Sending…" : "Send code")}
          </button>
          {sentTo && (
            <button className="text-sm text-silver underline underline-offset-4"
              type="button" onClick={resetCode} disabled={pending}>Request a new code or change email</button>
          )}
        </form>
      )}
    </>
  );
}
