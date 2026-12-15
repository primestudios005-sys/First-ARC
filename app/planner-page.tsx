import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { plannerLinks as links } from "./navigation";

export default function PlannerPage({ current, tour, children }: {
  tour?: (typeof links)[number]["href"];
  current?: (typeof links)[number]["href"];
  children: ReactNode;
}) {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-6 pb-28 sm:px-8">
      <header className="mb-8 flex items-center justify-between gap-4">
        <Link href="/" className="inline-flex min-h-11 items-center" aria-label="First Arc account">
          <Image src="/brand/first-arc.png" alt="First Arc" width={2100} height={960} className="h-auto w-24" />
        </Link>
        <Link href="/" className="inline-flex min-h-11 items-center px-2 text-silver">Account</Link>
      </header>
      {children}
      <nav aria-label="Planner" className="fixed inset-x-0 bottom-0 z-10 border-t border-silver/20 bg-panel pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex max-w-2xl">
          {links.map(({ title, href }) => tour ? (
            <span key={href} aria-current={href === tour ? "step" : undefined}
              className={`flex min-h-14 flex-1 items-center justify-center border-t-2 px-1 text-xs sm:text-base ${href === tour ? "border-crimson bg-crimson/15 font-semibold text-ink" : "border-transparent text-silver"}`}>
              {title}
            </span>
          ) : (
            <Link key={href} href={href} aria-current={current === href ? "page" : undefined}
              className="flex min-h-14 flex-1 items-center justify-center border-t-2 border-transparent px-1 text-xs text-silver sm:text-base aria-[current=page]:border-crimson aria-[current=page]:font-semibold aria-[current=page]:text-ink">
              {title}
            </Link>
          ))}
        </div>
      </nav>
    </main>
  );
}
