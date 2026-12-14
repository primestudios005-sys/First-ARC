import Image from "next/image";
import SignIn from "./sign-in";

export default function Home() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <section className="w-full max-w-md rounded-sm border border-silver/20 bg-panel p-6 sm:p-9">
        <Image src="/brand/first-arc.png" alt="First Arc" width={2100} height={960}
          className="mb-8 h-auto w-40" preload />
        <SignIn />
      </section>
    </main>
  );
}
