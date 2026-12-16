import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import Goals from "./goals";

export const metadata: Metadata = { title: "Goals | First Arc" };

export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const startNew = (await searchParams).new === "1";
  return <PlannerPage current="/goals"><Goals startNew={startNew} /></PlannerPage>;
}
