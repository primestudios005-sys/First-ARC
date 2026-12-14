import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import Week from "./week";

export const metadata: Metadata = { title: "Week | First Arc" };

export default function WeekPage() {
  return <PlannerPage current="/week"><Week /></PlannerPage>;
}
