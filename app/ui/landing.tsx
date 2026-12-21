import Link from "next/link";
import { FlagIcon } from "./result";

// Front page hero: headline on the left, the job played as paperwork on the right
// (a rough posting, and the sheet it decodes into). Fictional company only.
export default function Landing({ to, label }: { to: string; label: string }) {
  return (
    <section className="grid items-center gap-16 pt-10 pb-24 lg:min-h-[calc(100svh-6rem)] lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:pt-0">
      <div>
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
      </div>

      <div aria-hidden className="relative mx-auto w-full max-w-[34rem] pb-10 lg:pb-0">
        {/* The rough posting, as pasted */}
        <div className="stock settle w-[82%] p-6 text-sm leading-relaxed" style={{ "--tilt": "-2deg" } as React.CSSProperties}>
          <p className="font-medium">We are hiring!! Junior Developer, Pune</p>
          <p className="mt-3 text-muted">
            Fast growing startup looking for a rockstar who can wear many hats. 0 to 2 yrs exp. React, Node
            is must, AWS good to have. Salary 4 to 6 LPA. Work from office, 6 days a week. Immediate joiners
            preferred, DM resume!!
          </p>
        </div>

        {/* The decoded sheet, laid over it */}
        <div
          className="stock settle relative -mt-16 ml-auto w-[78%] p-6 text-sm"
          style={{ "--tilt": "1.5deg", animationDelay: "160ms" } as React.CSSProperties}
        >
          <p className="text-title leading-tight font-semibold">Junior Developer</p>
          <p className="mt-1 text-muted">Junior, full-time, on-site, Pune</p>
          <dl className="mt-4 space-y-2 border-t border-rule pt-4">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Salary</dt>
              <dd className="font-outlier">4 to 6 LPA</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Experience</dt>
              <dd className="font-outlier">0 to 2 years</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Must-have</dt>
              <dd>React, Node</dd>
            </div>
          </dl>
          <p className="mt-4 flex items-start gap-2 text-accent-2">
            <FlagIcon className="mt-0.5 shrink-0" />
            <span>
              <span className="sr-only">Red flag: </span>
              <span className="text-ink-2">6 days a week, in office</span>
            </span>
          </p>
        </div>
      </div>
    </section>
  );
}
