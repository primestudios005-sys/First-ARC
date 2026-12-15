import type { SupabaseClient } from "@supabase/supabase-js";

type Outcome = "finished" | "skipped";
export type Stage = "welcome" | "tour";
export type OnboardingState = { welcome: "pending" | Outcome; tour: "pending" | Outcome; empty: boolean };

export function nextOnboarding(state: OnboardingState | null): Stage | null {
  if (state?.welcome === "pending" && state.empty) return "welcome";
  if (state?.welcome === "finished" && state.tour === "pending") return "tour";
  return null;
}

export function outcomeUpdate(stage: Stage, outcome: Outcome) {
  if (stage === "tour") return { tour_status: outcome };
  return outcome === "skipped"
    ? { welcome_status: outcome, tour_status: outcome }
    : { welcome_status: outcome };
}

export async function loadOnboarding(client: SupabaseClient, signal: AbortSignal) {
  const { data, error } = await client.rpc("first_arc_onboarding_status").abortSignal(signal);
  if (error) throw error;
  return data as OnboardingState | null;
}

function key(owner: string, stage: Stage) {
  return `first-arc-onboarding:${owner}:${stage}`;
}

export function localOutcome(owner: string, stage: Stage): Outcome | null {
  try {
    const value = localStorage.getItem(key(owner, stage));
    return value === "finished" || value === "skipped" ? value : null;
  } catch { return null; }
}

export async function recordOutcome(client: SupabaseClient, owner: string, stage: Stage, outcome: Outcome) {
  try { localStorage.setItem(key(owner, stage), outcome); } catch { /* Persistence can still succeed remotely. */ }
  const { error } = await client.from("first_arc_onboarding").update(outcomeUpdate(stage, outcome))
    .eq("user_id", owner).eq(`${stage}_status`, "pending").abortSignal(AbortSignal.timeout(5000));
  if (error) throw error;
  try { localStorage.removeItem(key(owner, stage)); } catch { /* Remote save succeeded. */ }
}

export function applyLocalOutcome(state: OnboardingState, stage: Stage, outcome: Outcome): OnboardingState {
  if (state[stage] !== "pending") return state;
  if (stage === "welcome" && outcome === "skipped") return { ...state, welcome: "skipped", tour: "skipped" };
  return { ...state, [stage]: outcome };
}

export async function checkOnboarding(client: SupabaseClient, owner: string, signal: AbortSignal) {
  let state = await loadOnboarding(client, signal);
  if (!state) return null;
  for (const stage of ["welcome", "tour"] as const) {
    const outcome = localOutcome(owner, stage);
    if (outcome && state[stage] === "pending") {
      state = applyLocalOutcome(state, stage, outcome);
      void recordOutcome(client, owner, stage, outcome).catch(() => {});
    }
  }
  return nextOnboarding(state);
}

export function exitTour(outcome: Outcome, goToToday: () => void, record?: (value: Outcome) => void) {
  if (record) record(outcome);
  else goToToday();
}
