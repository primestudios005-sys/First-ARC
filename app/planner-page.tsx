import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

const links = [
  { title: "Today", href: "/today" },
  { title: "Goals", href: "/goals" },
  { title: "Activities", href: "/activities" },
  { title: "Week", href: "/week" },
  { title: "Help", href: "/help" },
] as const;

export default function PlannerPage({ current, children }: {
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
          {links.map(({ title, href }) => (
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
