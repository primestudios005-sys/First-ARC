import { Suspense } from "react";
import type { Metadata } from "next";
import { ResetPassword } from "../auth/email-actions";

export const metadata: Metadata = { title: "Set a new password | First Arc", referrer: "no-referrer" };

export default function Page() {
  return <main className="mx-auto max-w-lg px-5 py-12">
    <Suspense fallback={<p role="status">Loading…</p>}>
      <ResetPassword />
    </Suspense>
  </main>;
}
