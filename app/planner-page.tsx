import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "./brand-logo";
import { Icon } from "./icons";
import { plannerLinks } from "./navigation";
import { RequireSession } from "./require-session";
import { ThemeToggle } from "./theme";

type Href = (typeof plannerLinks)[number]["href"];

function PlannerLinks({ current, tour, mobile = false }: { current?: Href; tour?: Href; mobile?: boolean }) {
  return plannerLinks.map(({ title, href, icon }) => {
    if (mobile && !icon) return null;
    const selected = tour ? (href === tour ? "step" : undefined) : (current === href ? "page" : undefined);
    const className = `arc-nav-item ${mobile ? "min-w-0 flex-col py-1.5 max-[359px]:text-[11px]" : "px-2 lg:px-3"}`;
    const contents = <>{mobile && icon && <Icon name={icon} />}<span>{title}</span></>;
    return tour
      ? <span key={href} aria-current={selected} className={className}>{contents}</span>
      : <Link key={href} href={href} aria-current={selected} className={className}>{contents}</Link>;
  });
}

export default function PlannerPage({ current, tour, requiresSession = current !== undefined && current !== "/help", children }: {
  tour?: Href;
  current?: Href;
  requiresSession?: boolean;
  children: ReactNode;
}) {
  const page = (
    <>
      <header className="border-b border-line bg-background">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link href="/settings" className="flex min-h-11 shrink-0 items-center rounded-sm" aria-label="First Arc account">
            <BrandLogo className="w-24 lg:w-28" />
          </Link>
          <nav aria-label="Planner" className="hidden min-w-0 items-center gap-1 md:flex">
            <PlannerLinks current={current} tour={tour} />
          </nav>
          <div className="flex shrink-0 items-center gap-1">
            <details className="group relative md:hidden">
              <summary aria-current={tour === "/help" ? "step" : current === "/help" ? "page" : undefined}
                className="arc-quiet list-none aria-[current]:font-semibold aria-[current]:underline [&::-webkit-details-marker]:hidden">
                Account
              </summary>
              <div className="absolute right-0 z-20 min-w-36 rounded-sm border border-line bg-background p-1">
                <Link href="/settings" className="arc-quiet flex">Settings</Link>
                <Link href="/help" className="arc-quiet flex">Help</Link>
              </div>
            </details>
            <Link href="/settings" className="arc-quiet hidden md:inline-flex">Account</Link>
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto min-h-[calc(100dvh-4rem)] max-w-3xl px-5 pb-28 pt-7 sm:px-8 md:pb-12 md:pt-10">
        {children}
      </main>
      <nav aria-label="Planner" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-background pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="mx-auto grid max-w-xl grid-cols-[minmax(44px,4fr)_minmax(44px,6fr)_minmax(44px,4fr)_minmax(44px,5fr)_minmax(44px,4fr)_minmax(44px,5fr)] gap-0.5 px-1 py-1">
          <PlannerLinks current={current} tour={tour} mobile />
        </div>
      </nav>
    </>
  );
  return requiresSession ? <RequireSession>{page}</RequireSession> : page;
}
