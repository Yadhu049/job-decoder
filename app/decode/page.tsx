import type { Metadata } from "next";
import Link from "next/link";
import Decoder from "../ui/decoder";
import ThemeToggle from "../ui/theme-toggle";

export const metadata: Metadata = {
  title: "Decode a job posting · JobDecoder",
};

// The decoder itself. The front page (/) links here.
export default function DecodePage() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-5 sm:px-8 lg:max-w-6xl">
      <header className="flex items-center justify-between pt-6 pb-10 sm:pt-8">
        <Link href="/" className="font-brand text-xl font-bold hover:text-accent">
          JobDecoder
        </Link>
        <ThemeToggle />
      </header>

      <main className="flex-1 pb-16">
        <div className="rise mb-8">
          <h1 className="font-display text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl">
            Read the job posting.
            <br />
            <span className="text-muted">Get the facts.</span>
          </h1>
        </div>
        <Decoder />
      </main>
    </div>
  );
}
