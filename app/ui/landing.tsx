import Link from "next/link";

// Front page hero: the headline, one sentence and the button, centred in the first screen.
export default function Landing({ to, label }: { to: string; label: string }) {
  return (
    <section className="flex flex-col justify-center pt-10 pb-24 lg:min-h-[calc(100svh-6rem)] lg:pt-0">
      <h1 className="hero-head t-stagger-line font-semibold tracking-[var(--tracking-display)]">
        <span className="block">Read the posting.</span> <span className="block">Keep the facts.</span>
      </h1>
      <p className="t-stagger-line t-stagger-line--2 mt-6 max-w-[34ch] text-lead text-muted">
        A small project that turns rough job postings into structured facts.
      </p>
      {/* The reveal sits on a wrapper so it never holds the button's hover lift */}
      <div className="t-stagger-line t-stagger-line--3 mt-10">
        <Link href={to} className="btn btn--primary">
          {label}
        </Link>
      </div>
    </section>
  );
}
