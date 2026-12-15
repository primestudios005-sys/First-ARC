"use client";

import Link from "next/link";
import { useSignedIn } from "./auth-session";

export function HomeAction() {
  const signedIn = useSignedIn();
  return <Link className="arc-primary" href={signedIn ? "/today" : "/sign-in"}>
    {signedIn ? "Open Today" : "Get started"}
  </Link>;
}
