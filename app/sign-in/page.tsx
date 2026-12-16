import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { LegalLinks } from "../legal-links";
import { BrandLogo } from "../brand-logo";
import SignIn from "./sign-in";
import { ThemeToggle } from "../theme";

export const metadata: Metadata = { title: "Sign in | First Arc" };

export default function SignInPage() {
  return (
    <main className="relative grid min-h-dvh place-items-center px-5 py-16">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-md">
        <section className="arc-card px-6 py-8 sm:px-9 sm:py-10">
          <Link href="/" aria-label="First Arc home" className="mb-7 inline-flex min-h-11 items-center rounded-sm">
            <BrandLogo className="w-40" priority />
          </Link>
          <Suspense fallback={<p role="status">Loading sign-in…</p>}>
            <SignIn />
          </Suspense>
        </section>
        <footer className="mt-3 text-sm">
          <nav aria-label="Sign-in footer" className="flex flex-wrap justify-center gap-1">
            <Link className="arc-quiet" href="/help">Help</Link>
            <LegalLinks />
          </nav>
        </footer>
      </div>
    </main>
  );
}
