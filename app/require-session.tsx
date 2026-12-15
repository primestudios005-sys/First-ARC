"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSignedIn } from "./auth-session";

export function RequireSession({ children }: { children: ReactNode }) {
  const signedIn = useSignedIn();
  const router = useRouter();

  useEffect(() => {
    if (signedIn === false) router.replace("/sign-in");
  }, [router, signedIn]);

  if (signedIn !== true) return <p role="status" className="mx-auto max-w-3xl px-5 py-10 text-muted">Checking sign-in…</p>;

  return children;
}
