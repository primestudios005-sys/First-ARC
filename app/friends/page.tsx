import type { Metadata } from "next";
import PlannerPage from "../planner-page";
import Friends from "../partners/partners";

export const metadata: Metadata = { title: "Friends | First Arc" };

export default function FriendsPage() {
  return <PlannerPage current="/friends"><Friends /></PlannerPage>;
}
