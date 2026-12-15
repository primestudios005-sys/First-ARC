import { Suspense } from "react";
import GoogleCallback from "./google-callback";

export default function AuthCallbackPage() {
  return (
    <main className="mx-auto max-w-md px-5 py-16">
      <Suspense fallback={<p role="status">Finishing Google sign-in…</p>}>
        <GoogleCallback />
      </Suspense>
    </main>
  );
}
