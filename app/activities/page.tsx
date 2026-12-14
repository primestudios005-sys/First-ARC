import { Suspense } from "react";
import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import Activities from "./activities";

export const metadata: Metadata = { title: "Activities | First Arc" };

export default function ActivitiesPage() {
  return (
    <PlannerPage current="/activities">
      <Suspense fallback={<p role="status">Loading activities…</p>}>
        <Activities />
      </Suspense>
    </PlannerPage>
  );
}
