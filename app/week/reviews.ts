import type { SupabaseClient } from "@supabase/supabase-js";

export const reviewPrompts = {
  went_well: "What went well?",
  got_in_the_way: "What got in the way?",
  change_next_week: "What will you change next week?",
} as const;

export type ReviewAnswers = { [Key in keyof typeof reviewPrompts]: string };
export const reviewFields = Object.keys(reviewPrompts) as (keyof ReviewAnswers)[];
export const reviewAnswerLimit = 2000;

const answersColumns = "went_well,got_in_the_way,change_next_week";

export async function loadReview(client: SupabaseClient, owner: string, monday: string, signal: AbortSignal) {
  const { data, error } = await client.from("weekly_reviews").select(answersColumns)
    .eq("user_id", owner).eq("week_start", monday).abortSignal(signal).maybeSingle();
  signal.throwIfAborted();
  if (error) throw error;
  return data;
}

export async function saveReview(client: SupabaseClient, owner: string, monday: string, answers: ReviewAnswers) {
  const cleaned = {
    went_well: answers.went_well.trim(),
    got_in_the_way: answers.got_in_the_way.trim(),
    change_next_week: answers.change_next_week.trim(),
  };

  const { data, error } = await client.from("weekly_reviews").upsert(
    { user_id: owner, week_start: monday, ...cleaned },
    { onConflict: "user_id,week_start" },
  ).select(answersColumns).single();
  if (error) throw error;
  return data;
}
