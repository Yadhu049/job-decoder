import type { JobAnalysis } from "@/lib/job-schema";
import { FIELD_NAMES, MODEL_NAMES } from "./copy";

export type Meta = {
  requestId: string;
  totalMs: number;
  cache: "hit" | "miss" | "skipped" | null;
  removed: { field: string; value: unknown; reason: string }[];
};
export type Success = { ok: true; model: string; usedFallback: boolean; data: JobAnalysis; meta: Meta };

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const known = (v: string) => v !== "unclear";
// Display only: ranges read "6 to 8" (house style), and a trailing full stop goes
// "₹6–8 LPA" and "55.000 € – 65.000 €" read "6 to 8", "55.000 € to 65.000 €" (a currency sign may sit beside the dash)
const ranges = (s: string) => s.replace(/(\d[kK]?)(\s*[€$£₹]?)\s*[–—-]\s*(?=[€$£₹]?\s*\d)/g, "$1$2 to ");
const asShown = (s: string) => ranges(s).replace(/[.\s]+$/, "");

function years({ min, max }: JobAnalysis["years_experience"]) {
  if (min !== null && max !== null) return min === max ? `${min} years` : `${min} to ${max} years`;
  if (min !== null) return `${min}+ years`;
  if (max !== null) return `Up to ${max} years`;
  return null;
}

// A small pennant, drawn in one 1.5 stroke, in the colour of its text
export function FlagIcon({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <path d="M3.5 14V2.5" />
      <path d="M3.5 3h8.25l-2 3 2 3H3.5" />
    </svg>
  );
}

// One labelled row of the sheet. `i` staggers the reveal animation.
function Row({ label, i, flag = false, children }: { label: React.ReactNode; i: number; flag?: boolean; children: React.ReactNode }) {
  return (
    <div
      className="rise grid gap-1 border-t border-rule py-4 sm:grid-cols-[9.5rem_1fr] sm:gap-6"
      style={{ animationDelay: `${120 + i * 70}ms` }}
    >
      <dt className={`text-sm font-medium ${flag ? "text-accent-2" : "text-muted"}`}>{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function Chips({ items, tone = "plain" }: { items: string[]; tone?: "plain" | "soft" }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((s) => (
        <li
          key={s}
          className={
            tone === "plain"
              ? "rounded-input border border-rule-2 bg-paper-2 px-2 py-0.5 text-sm"
              : "rounded-input border border-rule px-2 py-0.5 text-sm text-ink-2"
          }
        >
          {s}
        </li>
      ))}
    </ul>
  );
}

export default function Result({ result }: { result: Success }) {
  const { data: d, meta, model, usedFallback } = result;
  const exp = years(d.years_experience);

  const tags = [
    known(d.seniority) && cap(d.seniority),
    known(d.employment_type) && cap(d.employment_type),
    known(d.work_mode) && cap(d.work_mode),
    d.location,
  ].filter((t): t is string => Boolean(t));

  // Shown faded at the end, so empty fields never look like a bug
  const missing = [
    !d.company && "company",
    !d.salary && "salary",
    !exp && "years of experience",
    !known(d.seniority) && "seniority",
    !known(d.employment_type) && "job type",
    !known(d.work_mode) && "work mode",
    !d.location && "location",
    d.must_have_skills.length === 0 && "required skills",
    d.nice_to_have_skills.length === 0 && "nice-to-have skills",
  ].filter((m): m is string => Boolean(m));

  const removedNames = [...new Set(meta.removed.map((r) => FIELD_NAMES[r.field] ?? r.field.replace(/_/g, " ")))];
  const modelName = MODEL_NAMES[model] ?? model;
  let row = 0;

  return (
    <article
      aria-labelledby="result-title"
      className="rise"
    >
      <header className="pb-5">
        <h2 id="result-title" tabIndex={-1} className={`leading-tight font-semibold tracking-[-0.03em] outline-none ${
            (d.role_title ?? "").length > 45 ? "text-xl sm:text-2xl" : "text-2xl sm:text-3xl"
          }`}>
          {d.role_title}
        </h2>
        {d.company && <p className="mt-1 text-lg text-muted">{d.company}</p>}
        {tags.length > 0 && (
          <div className="mt-4">
            <Chips items={tags} />
          </div>
        )}
      </header>

      <dl>
        {d.salary && (
          <Row label="Salary" i={row++}>
            <p className="text-lg leading-snug font-medium">{asShown(d.salary)}</p>
          </Row>
        )}
        {exp && (
          <Row label="Experience" i={row++}>
            <p>{exp}</p>
          </Row>
        )}
        {d.must_have_skills.length > 0 && (
          <Row label="Must-have" i={row++}>
            <Chips items={d.must_have_skills} />
          </Row>
        )}
        {d.nice_to_have_skills.length > 0 && (
          <Row label="Nice to have" i={row++}>
            <Chips items={d.nice_to_have_skills} tone="soft" />
          </Row>
        )}
        {/* Red flags: the posting's own words, then why they matter */}
        <Row
          flag={d.red_flags.length > 0}
          label={
            <span className="inline-flex items-center gap-1.5">
              {d.red_flags.length > 0 && <FlagIcon />}
              {d.red_flags.length === 0 ? "Red flags" : d.red_flags.length === 1 ? "1 red flag" : `${d.red_flags.length} red flags`}
            </span>
          }
          i={row++}
        >
          {d.red_flags.length === 0 ? (
            <p className="text-muted">None spotted in this posting</p>
          ) : (
            <ul className="divide-y divide-rule">
              {d.red_flags.map((f) => (
                <li key={f.quote} className="py-3 first:pt-0 last:pb-0">
                  <q className="text-lg leading-relaxed">{f.quote}</q>
                  <p className="mt-2 text-sm text-muted">
                    <span className="font-medium text-ink-2">Why it matters:</span> {f.why}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Row>
        <Row label="Summary" i={row++}>
          <p className="leading-relaxed text-ink-2">{ranges(d.summary)}</p>
        </Row>
      </dl>

      <footer className="mt-2 space-y-2 border-t border-rule pt-4 text-sm text-muted">
        {missing.length > 0 && <p>Not mentioned in the posting: {missing.join(", ")}.</p>}
        {removedNames.length > 0 && (
          <p>
            We removed {meta.removed.length === 1 ? "1 value" : `${meta.removed.length} values`} the AI suggested
            that {meta.removed.length === 1 ? "wasn’t" : "weren’t"} in your posting ({removedNames.join(", ")}).
          </p>
        )}
        <p className="font-outlier text-xs">
          {meta.cache === "hit"
            ? "Instant: this posting was decoded before"
            : `Analyzed with ${modelName}${usedFallback ? " (backup)" : ""} in ${(meta.totalMs / 1000).toFixed(1)}s`}
        </p>
      </footer>
    </article>
  );
}

// Faint preview of the result's shape. Shown before the first decode, and
// shimmering while a posting is being decoded.
const GHOST_ROWS: [string, string[]][] = [
  ["Salary", ["w-2/5"]],
  ["Experience", ["w-1/5"]],
  ["Must-have", ["w-14", "w-12", "w-16", "w-10"]],
  ["Nice to have", ["w-12", "w-16"]],
  ["Red flags", ["w-3/4", "w-1/2"]],
  ["Summary", ["w-full", "w-full", "w-2/3"]],
];

export function Ghost({ loading = false }: { loading?: boolean }) {
  return (
    <div aria-hidden className={loading ? "ghost-loading" : ""}>
      {loading ? (
        // Same header shape as the result (title, company, tags), so nothing jumps when it lands
        <header className="space-y-3 pb-5">
          <div className="ghost-bar w-3/5" style={{ height: "1.75rem" }} />
          <div className="ghost-bar w-2/5" />
          <div className="flex gap-1.5 pt-1">
            {["w-10", "w-16", "w-14", "w-20"].map((w) => (
              <div key={w} className={`ghost-bar ${w}`} style={{ height: "1.5rem" }} />
            ))}
          </div>
        </header>
      ) : (
        <header className="pb-5">
          <p className="text-sm text-muted">Your decoded posting will appear here.</p>
        </header>
      )}
      <dl>
        {GHOST_ROWS.map(([label, bars], i) => (
          <div key={label} className="grid gap-2 border-t border-rule py-4 sm:grid-cols-[9.5rem_1fr] sm:gap-6">
            <dt className="text-sm font-medium text-muted">{label}</dt>
            <dd className={bars.length > 2 && label !== "Summary" ? "flex flex-wrap gap-1.5" : "space-y-2"}>
              {bars.map((w, j) => (
                <div key={j} className={`ghost-bar ${w}`} style={{ animationDelay: `${(i * 3 + j) * 90}ms` }} />
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
