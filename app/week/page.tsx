import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import Week from "./week";

export const metadata: Metadata = { title: "Week | First Arc" };

export default async function WeekPage({ searchParams }: { searchParams: Promise<{ review?: string }> }) {
  return <PlannerPage current="/week"><Week previousReview={(await searchParams).review === "previous"} /></PlannerPage>;
}
