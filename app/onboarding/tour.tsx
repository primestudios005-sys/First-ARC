"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { button, panel, primary } from "../activities/activity-form";
import { plannerLinks } from "../navigation";
import PlannerPage from "../planner-page";
import { exitTour } from "./state";

export default function Tour({ onExit }: { onExit?: (outcome: "finished" | "skipped") => void }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const step = plannerLinks[index];
  const last = index === plannerLinks.length - 1;

  useEffect(() => { heading.current?.focus(); }, [index]);

  function exit(outcome: "finished" | "skipped") {
    exitTour(outcome, () => router.replace("/today?onboarding=done"), onExit);
  }

  return (
    <PlannerPage tour={step.href}>
      <section className={`${panel} space-y-4`} onKeyDown={(event) => {
        if (event.key === "Escape") exit("skipped");
      }}>
        <p className="text-sm text-muted">App tour · {index + 1} of {plannerLinks.length}</p>
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold">{step.title}</h1>
        <p>{step.guide}</p>
        <p className="text-sm text-muted">Look for the outlined item in the navigation. On a phone, Help is under Account.</p>
        <div className="flex flex-wrap gap-2">
          <button className={button} disabled={index === 0} onClick={() => setIndex(index - 1)}>Back</button>
          <button className={primary} onClick={() => last ? exit("finished") : setIndex(index + 1)}>
            {last ? "Finish" : "Next"}
          </button>
          <button className={button} onClick={() => exit("skipped")}>Skip</button>
        </div>
      </section>
    </PlannerPage>
  );
}
