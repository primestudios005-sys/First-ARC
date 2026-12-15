import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LegalLinks } from "./legal-links";
import { BrandLogo } from "./brand-logo";
import { HomeAction } from "./home-action";
import { ThemeToggle } from "./theme";

const title = "First Arc | Your goals, kept in sight.";
const description = "First Arc turns your goals into daily activities and keeps you accountable, on your own or with a partner.";
const socialImage = { url: "/brand/first-arc.png", width: 2100, height: 960, alt: "First Arc logo" };
const host = process.env.VERCEL_ENV === "preview"
  ? process.env.VERCEL_URL
  : process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;

export const metadata: Metadata = {
  title,
  description,
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  openGraph: { type: "website", title, description, images: [socialImage] },
  twitter: { card: "summary_large_image", title, description, images: [socialImage] },
};

const links = [
  ["How it works", "#how-it-works"], ["Features", "#features"], ["Quotes", "#quotes"],
] as const;

const steps = [
  ["Set a goal.", "Write down what you want to achieve and add milestones to track it."],
  ["Plan activities.", "Schedule a task, habit, course, or video you want to work on."],
  ["Check in each day.", "Open Today and mark each activity Done, Partly done, or Skipped."],
  ["Review your week.", "Compare what you planned with what you did, then decide what to adjust."],
] as const;

const features = [
  ["Goals", "Break a goal into milestones and see how many you’ve completed."],
  ["Activities", "Schedule tasks, habits, courses, and videos."],
  ["Daily check-ins", "Record what you did, with an optional note."],
  ["Weekly review", "Reflect on what went well, what got in the way, and what to change."],
  ["Streaks and progress arcs", "See your check-in streak and milestone progress for each goal."],
  ["Accountability partners", "Share a progress summary with a friend and send preset cheers."],
] as const;

const quotes = [
  "Start small. Show up again tomorrow.",
  "Progress is the sum of ordinary days.",
  "A plan only matters on the days you follow it.",
  "Missing a day is information, not failure.",
  "Consistency beats intensity.",
];

function SectionLinks() {
  return links.map(([label, target]) => <a key={target} href={target} className="arc-quiet">{label}</a>);
}

export default function Home() {
  return <>
    <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-30 focus:rounded-sm focus:bg-background focus:p-3 focus:text-ink">
      Skip to content
    </a>
    <header className="border-b border-line bg-background">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="First Arc home" className="inline-flex min-h-11 shrink-0 items-center rounded-sm">
          <BrandLogo className="w-24 sm:w-28" priority />
        </Link>
        <nav aria-label="Home" className="hidden items-center gap-3 md:flex"><SectionLinks /></nav>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <details className="relative md:hidden">
            <summary className="arc-quiet list-none [&::-webkit-details-marker]:hidden">Menu</summary>
            <nav aria-label="Home" className="absolute right-0 z-10 mt-1 grid min-w-40 rounded-sm border border-line bg-background p-2">
              <SectionLinks />
            </nav>
          </details>
          <Link href="/sign-in" className="arc-secondary">Sign in</Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
    <main id="main-content" tabIndex={-1}>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 sm:px-8 sm:py-20 md:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:py-24"
        aria-labelledby="home-title">
        <div>
          <h1 id="home-title" className="max-w-xl text-5xl font-semibold leading-[1.08] tracking-tight sm:text-6xl">Your goals, kept in sight.</h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted">{description}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <HomeAction />
            <a href="#how-it-works" className="arc-secondary">How it works</a>
          </div>
        </div>
        <Image src="/brand/first-arc-mark.svg" alt="" width={694} height={704} unoptimized
          className="mx-auto h-auto w-40 sm:w-52 md:w-full md:max-w-80 lg:max-w-92" />
      </section>
      <section id="how-it-works" className="scroll-mt-6 border-y border-line bg-panel" aria-labelledby="steps-title">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
          <h2 id="steps-title" className="text-3xl font-semibold">How it works</h2>
          <ol className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(([label, detail]) => <li key={label} className="border-t border-control pt-4">
              <h3 className="text-lg font-semibold">{label}</h3>
              <p className="mt-2 text-muted">{detail}</p>
            </li>)}
          </ol>
        </div>
      </section>
      <section id="features" className="mx-auto max-w-6xl scroll-mt-6 px-5 py-12 sm:px-8 sm:py-16" aria-labelledby="features-title">
        <h2 id="features-title" className="text-3xl font-semibold">Features</h2>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(([label, detail]) => <li key={label} className="arc-card">
            <h3 className="text-lg font-semibold">{label}</h3>
            <p className="mt-2 text-muted">{detail}</p>
          </li>)}
        </ul>
      </section>
      <section id="quotes" className="scroll-mt-6 border-y border-line bg-panel" aria-labelledby="quotes-title">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
          <h2 id="quotes-title" className="text-3xl font-semibold">Quotes</h2>
          <ul className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {quotes.map((quote) => <li key={quote} className="border-t border-control pt-4">
              <blockquote className="max-w-xs text-lg leading-relaxed">{quote}</blockquote>
            </li>)}
          </ul>
        </div>
      </section>
      <section aria-label="Get started" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-5 px-5 py-12 sm:px-8 sm:py-16">
        <p className="text-xl font-semibold">Bring one goal and choose what you’ll do next.</p>
        <HomeAction />
      </section>
    </main>
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 sm:px-8">
        <BrandLogo className="w-24" />
        <nav aria-label="Footer" className="flex flex-wrap gap-2">
          <Link className="arc-quiet" href="/help">Help</Link>
          <Link className="arc-quiet" href="/sign-in">Sign in</Link>
          <LegalLinks />
        </nav>
        <small className="text-muted">© First Arc</small>
      </div>
    </footer>
  </>;
}
