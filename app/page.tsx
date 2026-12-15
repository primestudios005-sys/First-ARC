import Link from "next/link";
import { BrandLogo } from "./brand-logo";
import SignIn from "./sign-in";
import { ThemeToggle } from "./theme";

export default function Home() {
  return (
    <main className="relative grid min-h-dvh place-items-center px-5 py-16">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <div className="w-full max-w-md">
        <section className="arc-card px-6 py-8 sm:px-9 sm:py-10">
          <BrandLogo className="mb-7 w-40" priority />
          <SignIn />
        </section>
        <footer className="mt-3 text-center text-sm"><Link className="arc-quiet" href="/help">Help</Link></footer>
      </div>
    </main>
  );
}
