import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "./brand-logo";
import { SUPPORT_EMAIL } from "./legal-config";
import { LegalLinks } from "./legal-links";
import { ThemeToggle } from "./theme";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return <>
    <header className="border-b border-line">
      <div className="mx-auto flex min-h-16 max-w-3xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link className="inline-flex min-h-11 items-center rounded-sm" href="/" aria-label="First Arc home">
          <BrandLogo className="w-28" />
        </Link>
        <ThemeToggle />
      </div>
    </header>
    <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
      <article className="space-y-8 break-words leading-relaxed [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_p+p]:mt-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-muted">
            Last updated: <time dateTime="2026-12-15">15 December 2026</time>
          </p>
          <p className="mt-2">First Arc is run by Jonathan Ogana.</p>
        </div>
        {children}
        <section>
          <h2>Contact</h2>
          <p>Email us with questions at {SUPPORT_EMAIL.includes("@")
            ? <a className="inline-flex min-h-11 items-center underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
            : <span>{SUPPORT_EMAIL}</span>}.</p>
        </section>
      </article>
      <nav aria-label="Legal" className="mt-9 flex flex-wrap gap-2 border-t border-line pt-3">
        <LegalLinks />
      </nav>
    </main>
  </>;
}
