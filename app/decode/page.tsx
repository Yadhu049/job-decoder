import type { Metadata } from "next";
import Link from "next/link";
import Decoder from "../ui/decoder";
import ThemeToggle from "../ui/theme-toggle";

export const metadata: Metadata = {
  title: "Decode a job posting | JobDecoder",
};

// The decoder itself. The front page (/) links here.
export default function DecodePage() {
  return (
    <div className="desk min-h-svh">
      <div className="mx-auto flex min-h-svh w-full max-w-6xl flex-col px-5 sm:px-8">
        <header className="flex items-center justify-between py-6">
          <Link href="/" className="text-lg font-semibold tracking-[-0.02em]">
            JobDecoder
          </Link>
          <ThemeToggle />
        </header>

        <main className="flex-1 pt-6 pb-20">
          {/* Heading for screen readers and the page outline; the page itself starts at the paste box */}
          <h1 className="visually-hidden">Decode a job posting</h1>
          <Decoder />
        </main>
      </div>
    </div>
  );
}
