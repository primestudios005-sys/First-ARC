import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import Dashboard from "../dashboard/dashboard";

export const metadata: Metadata = { title: "Home | First Arc" };

export default function HomePage() {
  return <PlannerPage current="/home"><Dashboard /></PlannerPage>;
}
