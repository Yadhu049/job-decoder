import Link from "next/link";

// Front-page intro: big JobDecoder name, one line about the project, one button.
// `to` is where the button goes: another page ("/decode") or a spot below ("#decoder").
export default function Landing({ to, label }: { to: string; label: string }) {
  return (
    <section className="flex min-h-[calc(100svh-5rem)] flex-col items-start justify-center pb-16">
      <h1 className="rise font-brand text-[clamp(2.5rem,13vw,6rem)] leading-none font-bold tracking-tight">JobDecoder</h1>
      <p className="rise mt-6 max-w-xl text-lg text-muted sm:text-xl" style={{ animationDelay: "90ms" }}>
        A small project that turns rough job postings into structured facts: role, pay, experience, skills and
        red flags.
      </p>
      <Link
        href={to}
        className="rise mt-10 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-semibold text-accent-ink shadow-sm transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        style={{ animationDelay: "180ms" }}
      >
        {label}
      </Link>
    </section>
  );
}
