import Link from "next/link";
import Landing from "./ui/landing";
import ThemeToggle from "./ui/theme-toggle";

// Front page: wordmark and the light/dark switch, then the desk hero.
export default function Home() {
  return (
    <div className="desk min-h-svh">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <header className="flex items-center justify-between gap-4 py-6">
          <Link href="/" className="text-lg font-semibold tracking-[-0.02em]">
            JobDecoder
          </Link>
          <ThemeToggle />
        </header>
        {/* The page's main content, so screen readers can jump straight to it */}
        <main>
          <Landing to="/decode" label="Decode a job posting" />
        </main>
      </div>
    </div>
  );
}
