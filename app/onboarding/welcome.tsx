"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import ActivityForm, { button, panel, primary, type ActivityFields, type GoalOption } from "../activities/activity-form";
import { GoalForm, type GoalValues } from "../goals/goals";
import PlannerPage from "../planner-page";
import { useSupabase } from "../supabase";
import { useAccountTimeZone, useLocalDate } from "../use-local-date";
import { checkOnboarding, recordOutcome } from "./state";
import Tour from "./tour";

function WelcomeFlow({ client, owner }: { client: SupabaseClient; owner: string }) {
  const router = useRouter();
  const [step, setStep] = useState<"intro" | "guide" | "goal" | "activity" | "tour">();
  const [goal, setGoal] = useState<GoalOption>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const leaving = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const zone = useAccountTimeZone(client, owner);
  const today = useLocalDate(zone);

  useEffect(() => {
    const controller = new AbortController();
    void checkOnboarding(client, owner, controller.signal).then((next) => {
      if (controller.signal.aborted || leaving.current) return;
      if (next) setStep(next === "tour" ? "tour" : "intro");
      else router.replace("/today?onboarding=done");
    }).catch(() => {
      if (!controller.signal.aborted && !leaving.current) router.replace("/today?onboarding=done");
    });
    return () => controller.abort();
  }, [client, owner, router]);

  useEffect(() => { heading.current?.focus(); }, [step]);

  function skip() {
    leaving.current = true;
    void recordOutcome(client, owner, "welcome", "skipped").catch(() => {});
    router.replace("/today?onboarding=done");
  }

  function startTour() {
    if (leaving.current) return;
    void recordOutcome(client, owner, "welcome", "finished").catch(() => {});
    setStep("tour");
  }

  async function saveGoal(values: GoalValues) {
    if (busy || leaving.current) return;
    setBusy(true);
    setError("");
    try {
      const { data, error } = await client.from("goals").insert(values).select("id,title,user_id").single();
      if (error || data?.user_id !== owner) throw new Error("Goal could not be saved.");
      if (!leaving.current) {
        setGoal({ id: data.id, title: data.title });
        setStep("activity");
      }
    } catch {
      setError("Could not save your goal. Try again or skip for now.");
    } finally {
      setBusy(false);
    }
  }

  async function saveActivity(values: ActivityFields) {
    if (busy || leaving.current) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await client.from("activities").insert(values);
      if (error) throw error;
      startTour();
    } catch {
      setError("Could not save your activity. Try again or skip for now.");
    } finally {
      setBusy(false);
    }
  }

  if (step === "tour") return <Tour onExit={(outcome) => {
    leaving.current = true;
    void recordOutcome(client, owner, "tour", outcome).catch(() => {});
    router.replace("/today?onboarding=done");
  }} />;

  const title = step === "intro" ? "Welcome to First Arc"
    : step === "guide" ? "How First Arc works" : step === "activity" ? "Add your first activity" : "Add your first goal";

  return (
    <PlannerPage>
      <div className="space-y-4">
        {step ? (
          <>
            <section className={`${panel} space-y-3`}>
              <p className="text-sm text-muted">Welcome · {step === "intro" ? 1 : step === "guide" ? 2 : 3} of 3</p>
              <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold">{title}</h1>
              {step === "intro" && <p>First Arc helps you make a plan for what you want to learn or achieve, then check in as you go.</p>}
              {step === "guide" && <p>Set a goal and plan activities that move you toward it. Open Today to see what needs your attention and check in. Use Week to see how things went.</p>}
              {step === "goal" && <p>Start with something you want to work toward. You can add milestones later.</p>}
              {step === "activity" && <p>Choose one thing to do for your new goal, or move on to the tour.</p>}
              <div className="flex flex-wrap gap-2">
                {step === "guide" && <button className={button} onClick={() => setStep("intro")}>Back</button>}
                {(step === "intro" || step === "guide") &&
                  <button className={primary} onClick={() => setStep(step === "intro" ? "guide" : "goal")}>Next</button>}
                <button className={button} onClick={skip}>Skip for now</button>
              </div>
            </section>
            {error && <p role="alert" className="border-l-2 border-accent pl-3">{error}</p>}
            {step === "goal" && <GoalForm busy={busy} onSave={saveGoal} onCancel={startTour} cancelLabel="Skip adding a goal" />}
            {step === "activity" && goal && (
              <ActivityForm goals={[goal]} defaultGoalId={goal.id} today={today ?? undefined} busy={busy}
                onSave={saveActivity} onCancel={startTour} cancelLabel="Skip adding an activity" />
            )}
          </>
        ) : (
          <section className={`${panel} space-y-3`}>
            <p role="status">Loading the welcome guide…</p>
            <button className={button} onClick={skip}>Skip for now</button>
          </section>
        )}
      </div>
    </PlannerPage>
  );
}

export default function Welcome() {
  const client = useSupabase();
  const router = useRouter();
  const [owner, setOwner] = useState<string | null>();

  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => setOwner(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    if (client === null || owner === null) router.replace("/sign-in");
  }, [client, owner, router]);

  return client && owner ? <WelcomeFlow key={owner} client={client} owner={owner} />
    : <PlannerPage><p role="status">Loading the welcome guide…</p></PlannerPage>;
}
