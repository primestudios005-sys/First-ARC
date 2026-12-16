"use client";

import { useState, type FormEvent } from "react";
import { field, panel, primary } from "../activities/activity-form";
import { useSupabase } from "../supabase";

const categories = [
  ["broken", "Something is broken"],
  ["confusing", "Something is confusing"],
  ["idea", "An idea"],
  ["other", "Other"],
] as const;

const maxLength = 2000;

export default function FeedbackForm({ sourcePage, appVersion }: { sourcePage: string; appVersion: string }) {
  const client = useSupabase();
  const [category, setCategory] = useState<string>(categories[0][0]);
  const [message, setMessage] = useState("");
  const [contactPermission, setContactPermission] = useState(false);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const length = Array.from(message).length;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!client || pending) return;
    setSent(false);
    setError("");

    if (!message.trim() || length > maxLength) {
      setError(length > maxLength ? "Please keep your message to 2,000 characters." : "Please enter a message.");
      return;
    }

    setPending(true);
    try {
      const { data, error: sendError } = await client.rpc("send_first_arc_feedback", {
        p_category: category,
        p_message: message,
        p_page: sourcePage,
        p_app_version: appVersion,
        p_contact_permission: contactPermission,
      });
      if (sendError || (data !== "sent" && data !== "rate_limited")) throw new Error("Feedback could not be sent.");
      if (data === "rate_limited") {
        setError("You’ve reached the feedback limit for now. Please try again later.");
        return;
      }
      setCategory(categories[0][0]);
      setMessage("");
      setContactPermission(false);
      setSent(true);
    } catch {
      setError("Your feedback couldn’t be sent. Your message is still here, so you can try again.");
    } finally {
      setPending(false);
    }
  }

  return <>
    <h1 className="mb-4 text-3xl font-semibold">Send feedback</h1>
    <form className={`${panel} space-y-4`} onSubmit={submit}>
      <label className="block space-y-1">Category
        <select className={field} value={category} disabled={pending} onChange={(event) => setCategory(event.target.value)}>
          {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <div className="space-y-1">
        <label htmlFor="feedback-message">Message</label>
        <textarea id="feedback-message" className={field} rows={6} required value={message}
          aria-describedby="feedback-count" aria-invalid={length > maxLength || undefined} disabled={pending}
          onChange={(event) => setMessage(event.target.value)} />
        <p id="feedback-count" className={`text-sm ${length > maxLength ? "text-accent-ink" : "text-muted"}`}>
          {length.toLocaleString("en-US")} / 2,000 characters
        </p>
      </div>
      <label className="flex min-h-11 items-start gap-3 py-2">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-crimson" checked={contactPermission}
          disabled={pending} onChange={(event) => setContactPermission(event.target.checked)} />
        <span>You can contact me at my sign-in email about this</span>
      </label>
      <button className={primary} disabled={!client || pending}>{pending ? "Sending…" : "Send feedback"}</button>
      {sent && <p role="status">Thanks for helping us improve First Arc.</p>}
      {error && <p role="alert" className="border-l-2 border-accent pl-3">{error}</p>}
    </form>
  </>;
}
