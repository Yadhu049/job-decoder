import Landing from "./ui/landing";
import ThemeToggle from "./ui/theme-toggle";

// Front page: big name, one line about the project, a button to the decoder.
export default function Home() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 sm:px-8 lg:max-w-6xl">
      <header className="flex items-center justify-end pt-6 sm:pt-8">
        <ThemeToggle />
      </header>
      <Landing to="/decode" label="Decode a job posting →" />
    </div>
  );
}
