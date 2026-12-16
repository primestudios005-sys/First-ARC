import { Suspense } from "react";
import type { Metadata } from "next";
import { ConfirmEmail } from "../email-actions";

export const metadata: Metadata = { title: "Confirm your email | First Arc", referrer: "no-referrer" };

export default function Page() {
  return <main className="mx-auto max-w-lg px-5 py-12">
    <Suspense fallback={<p role="status">Loading…</p>}>
      <ConfirmEmail />
    </Suspense>
  </main>;
}
