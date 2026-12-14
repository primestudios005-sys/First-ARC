import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import Goals from "./goals";

export const metadata: Metadata = { title: "Goals | First Arc" };

export default function GoalsPage() {
  return <PlannerPage current="/goals"><Goals /></PlannerPage>;
}
