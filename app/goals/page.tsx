import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Goals from "./goals";

export const metadata: Metadata = { title: "Goals | First Arc" };

export default function GoalsPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-5 py-6 sm:px-8">
      <header className="mb-8 flex items-center justify-between gap-4">
        <Link href="/" className="inline-flex min-h-11 items-center" aria-label="First Arc account">
          <Image src="/brand/first-arc.png" alt="First Arc" width={2100} height={960} className="h-auto w-24" />
        </Link>
        <Link href="/" className="inline-flex min-h-11 items-center px-2 text-silver">Account</Link>
      </header>
      <Goals />
    </main>
  );
}
