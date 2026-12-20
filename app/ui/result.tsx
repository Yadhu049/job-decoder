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

function years({ min, max }: JobAnalysis["years_experience"]) {
  if (min !== null && max !== null) return min === max ? `${min} years` : `${min}–${max} years`;
  if (min !== null) return `${min}+ years`;
  if (max !== null) return `Up to ${max} years`;
  return null;
}

// One labelled row of the sheet. `i` staggers the reveal animation.
function Row({ label, i, children }: { label: string; i: number; children: React.ReactNode }) {
  return (
    <div
      className="rise grid gap-1 border-t border-line py-4 sm:grid-cols-[9.5rem_1fr] sm:gap-6"
      style={{ animationDelay: `${120 + i * 70}ms` }}
    >
      <dt className="pt-0.5 font-label text-[0.7rem] font-semibold uppercase tracking-[0.12em] text-muted">{label}</dt>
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
              ? "rounded-md border border-line bg-chip px-2 py-0.5 text-sm"
              : "rounded-md border border-dashed border-line px-2 py-0.5 text-sm text-muted"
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
      className="rise overflow-hidden rounded-2xl border border-line bg-card shadow-[0_1px_0_var(--line),0_24px_48px_-32px_rgba(0,0,0,0.25)]"
    >
      <header className="px-6 pt-6 pb-5 sm:px-8 sm:pt-8">
        <p className="font-label text-[0.7rem] uppercase tracking-[0.14em] text-muted">Decoded</p>
        <h2 id="result-title" tabIndex={-1} className="mt-2 font-display text-3xl leading-tight font-semibold tracking-tight outline-none sm:text-4xl">
          {d.role_title}
        </h2>
        {d.company && <p className="mt-1 text-lg text-muted">{d.company}</p>}
        {tags.length > 0 && (
          <div className="mt-4">
            <Chips items={tags} />
          </div>
        )}
      </header>

      <dl className="px-6 sm:px-8">
        {d.salary && (
          <Row label="Salary" i={row++}>
            <p className="font-display text-xl leading-snug">{d.salary}</p>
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
        <Row label={d.red_flags.length ? `Red flags (${d.red_flags.length})` : "Red flags"} i={row++}>
          {d.red_flags.length === 0 ? (
            <p className="text-muted">None spotted in this posting.</p>
          ) : (
            <ul className="space-y-4">
              {d.red_flags.map((f) => (
                <li key={f.quote} className="border-l-2 border-accent pl-4">
                  <q className="mark font-display text-[1.05rem] leading-relaxed">{f.quote}</q>
                  <p className="mt-1.5 text-sm text-muted">{f.why}</p>
                </li>
              ))}
            </ul>
          )}
        </Row>
        <Row label="Summary" i={row++}>
          <p className="leading-relaxed">{d.summary}</p>
        </Row>
      </dl>

      <footer className="mt-2 space-y-2 border-t border-line bg-paper/60 px-6 py-4 text-sm text-muted sm:px-8">
        {missing.length > 0 && (
          <p>
            <span className="font-label text-[0.7rem] uppercase tracking-[0.14em]">Not mentioned</span>{" "}
            <span className="opacity-80">{missing.join(" · ")}</span>
          </p>
        )}
        {removedNames.length > 0 && (
          <p>
            We removed {meta.removed.length === 1 ? "1 value" : `${meta.removed.length} values`} the AI suggested
            that {meta.removed.length === 1 ? "wasn’t" : "weren’t"} in your posting ({removedNames.join(", ")}).
          </p>
        )}
        <p className="font-label text-xs">
          {meta.cache === "hit"
            ? "Instant: this posting was decoded before"
            : `Analyzed with ${modelName}${usedFallback ? " (backup)" : ""} · ${(meta.totalMs / 1000).toFixed(1)}s`}
        </p>
      </footer>
    </article>
  );
}
