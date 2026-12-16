import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import FeedbackForm from "./feedback-form";

export const metadata: Metadata = { title: "Send feedback | First Arc" };

export default async function FeedbackPage({ searchParams }: {
  searchParams: Promise<{ from?: string | string[] }>;
}) {
  const { from } = await searchParams;
  const sourcePage = from === "settings" ? "/settings" : from === "help" ? "/help" : "/feedback";
  const appVersion = process.env.VERCEL_GIT_COMMIT_SHA || process.env.VERCEL_DEPLOYMENT_ID || "local";

  return <PlannerPage requiresSession>
    <FeedbackForm sourcePage={sourcePage} appVersion={appVersion} />
  </PlannerPage>;
}
