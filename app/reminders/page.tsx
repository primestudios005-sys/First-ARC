import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import ReminderSettings from "./reminder-settings";

export const metadata: Metadata = { title: "Email reminders | First Arc" };

export default function RemindersPage() {
  return (
    <PlannerPage requiresSession>
      <ReminderSettings preview={process.env.VERCEL_ENV === "preview"} />
    </PlannerPage>
  );
}
