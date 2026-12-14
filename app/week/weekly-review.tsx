"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState, type FormEvent } from "react";
import { button, field, panel, primary } from "../activities/activity-form";
import { loadReview, reviewAnswerLimit, reviewFields, reviewPrompts, saveReview, type ReviewAnswers } from "./reviews";

type ReviewKey = { client: SupabaseClient; owner: string; monday: string };

const emptyAnswers: ReviewAnswers = { went_well: "", got_in_the_way: "", change_next_week: "" };

function ReviewForm({ client, owner, monday, initial }: ReviewKey & { initial: ReviewAnswers | null }) {
  const [saved, setSaved] = useState(initial ?? emptyAnswers);
  const [draft, setDraft] = useState(saved);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const hasAnswer = reviewFields.some((key) => draft[key].trim().length > 0);
  const changed = reviewFields.some((key) => draft[key].trim() !== saved[key]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !hasAnswer || !changed) return;
    setPending(true);
    setMessage("");
    setError("");
    try {
      const answers = await saveReview(client, owner, monday, draft);
      setSaved(answers);
      setDraft(answers);
      setMessage("Review saved.");
    } catch {
      setError("Could not save your review. Check your connection and try again. Your answers are still here.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      {reviewFields.map((key) => (
        <label key={key} className="block space-y-1">
          <span>{reviewPrompts[key]}</span>
          <textarea className={field} rows={3} maxLength={reviewAnswerLimit} disabled={pending}
            value={draft[key]} onChange={(event) => {
              setDraft({ ...draft, [key]: event.target.value });
              setMessage("");
              setError("");
            }} />
        </label>
      ))}
      <button className={primary} disabled={pending || !hasAnswer || !changed}>
        {pending ? "Saving…" : "Save review"}
      </button>
      {message && <p role="status" className="text-silver">{message}</p>}
      {error && <p role="alert" className="border-l-2 border-crimson pl-3">{error}</p>}
    </form>
  );
}

export default function WeeklyReview({ client, owner, monday }: ReviewKey) {
  const [review, setReview] = useState<ReviewAnswers | null>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void loadReview(client, owner, monday, controller.signal).then((answers) => {
      if (!controller.signal.aborted) setReview(answers);
    }).catch((error: { code?: string } | null) => {
      if (controller.signal.aborted) return;
      setError(error?.code === "PGRST205" || error?.code === "42P01"
        ? "Apply the Weekly Review database migration, then try again."
        : "Could not load your review. Check your connection and try again.");
    });
    return () => controller.abort();
  }, [client, owner, monday, revision]);

  return (
    <section className={`mb-5 ${panel}`} aria-labelledby="weekly-review-heading">
      <h2 id="weekly-review-heading" className="text-xl font-semibold">Weekly review</h2>
      <p className="mt-1 text-silver">Reflect on the selected week. Answer any of the prompts. Your review is private.</p>
      {error ? (
        <div className="mt-3">
          <p role="alert">{error}</p>
          <button className={`mt-2 ${button}`} onClick={() => {
            setError("");
            setRevision((value) => value + 1);
          }}>Try again</button>
        </div>
      ) : review === undefined ? (
        <p className="mt-3 text-silver" role="status">Loading your review…</p>
      ) : (
        <ReviewForm client={client} owner={owner} monday={monday} initial={review} />
      )}
    </section>
  );
}
