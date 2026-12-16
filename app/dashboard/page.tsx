import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import Dashboard from "./dashboard";

export const metadata: Metadata = { title: "Dashboard | First Arc" };

export default function DashboardPage() {
  return <PlannerPage current="/dashboard"><Dashboard /></PlannerPage>;
}
