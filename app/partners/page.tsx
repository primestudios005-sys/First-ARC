import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import Partners from "./partners";

export const metadata: Metadata = { title: "Partners | First Arc" };

export default function PartnersPage() {
  return <PlannerPage current="/partners"><Partners /></PlannerPage>;
}
