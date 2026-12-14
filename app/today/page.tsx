import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import Today from "./today";

export const metadata: Metadata = { title: "Today | First Arc" };

export default function TodayPage() {
  return <PlannerPage current="/today"><Today /></PlannerPage>;
}
