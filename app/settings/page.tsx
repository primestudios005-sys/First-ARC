import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import Settings from "./settings";

export const metadata: Metadata = { title: "Settings | First Arc" };

export default function SettingsPage() {
  return <PlannerPage requiresSession><Settings preview={process.env.VERCEL_ENV === "preview"} /></PlannerPage>;
}
