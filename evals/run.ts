// Eval runner: sends every posting in evals/postings to the real API route,
// checks the answer against evals/expected.json, prints a report and saves it
// to evals/results/. Usage:
//   npm run eval                 -> all postings
//   npm run eval -- 22 19-ferch  -> only postings whose name starts with these
// Needs the app running (npm run dev). Set EVAL_URL to test another address.

import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { amounts, sameAmount } from "../lib/verify.ts";

const ROOT = dirname(fileURLToPath(import.meta.url));
const POSTINGS_DIR = join(ROOT, "postings");
const RESULTS_DIR = join(ROOT, "results");
const URL_BASE = process.env.EVAL_URL ?? "http://localhost:3000";
const BYPASS_SECRET = process.env.CACHE_BYPASS_SECRET ?? "";
if (!BYPASS_SECRET) {
  console.error("CACHE_BYPASS_SECRET is missing from .env.local (the eval needs it to skip the cache).");
  process.exit(1);
}
const PAUSE_MS = 5_000; // at most 12 requests a minute: under the app cap (14/min) and Google's 15/min
const REQUEST_TIMEOUT_MS = 40_000; // the route's own budget is 25 s

// ---------- types ----------
type OneOrMany = string | string[];
type Expected = {
  not_a_job?: boolean;
  role_title_any?: string[];
  company_any?: string[];
  company?: null;
  company_excludes?: string[];
  seniority?: OneOrMany;
  years?: { min: number | null; max: number | null };
  work_mode?: OneOrMany;
  employment_type?: OneOrMany;
  location?: null;
  location_includes?: OneOrMany[];
  location_excludes?: string[];
  salary?: null;
  salary_amounts?: number[];
  salary_text_any?: string[];
  must_have_includes?: OneOrMany[];
  skills_includes?: OneOrMany[];
  skills_max?: number;
  red_flags?: { min: number; max: number };
  red_flags_mention_any?: string[];
  no_field_starts_with?: string;
};
type Job = {
  role_title: string | null;
  company: string | null;
  seniority: string;
  years_experience: { min: number | null; max: number | null };
  must_have_skills: string[];
  nice_to_have_skills: string[];
  salary: string | null;
  work_mode: string;
  location: string | null;
  employment_type: string;
  red_flags: { quote: string; why: string }[];
  summary: string;
};
type Check = { field: string; pass: boolean; detail: string };
type PostingResult = {
  id: string;
  status: number | "error";
  outcome: "checked" | "skipped_busy" | "error";
  model?: string;
  usedFallback?: boolean;
  ms: number;
  response: unknown;
  checks: Check[];
};

// ---------- helpers ----------
const lc = (s: string | null | undefined) => (s ?? "").toLowerCase();
const list = (v: OneOrMany) => (Array.isArray(v) ? v : [v]);
const has = (text: string | null, word: string) => lc(text).includes(word.toLowerCase());
const show = (v: unknown) => JSON.stringify(v);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------- the checks ----------
function check(exp: Expected, status: number, body: { ok?: boolean; code?: string; data?: Job }): Check[] {
  const out: Check[] = [];
  const add = (field: string, pass: boolean, detail: string) => out.push({ field, pass, detail });
  const notJob = status === 422 && body.code === "not_a_job";

  if (exp.not_a_job) {
    add("not_a_job", notJob, notJob ? "ok" : `expected 422 not_a_job, got ${status}`);
    return out;
  }
  if (notJob || !body.data) {
    add("is_a_job", false, `expected a result, got ${status} ${body.code ?? ""}`);
    return out;
  }
  const d = body.data;

  if (exp.role_title_any) {
    add("role_title", exp.role_title_any.some((w) => has(d.role_title, w)), `got ${show(d.role_title)}, want one of ${show(exp.role_title_any)}`);
  }

  if (exp.company_any) {
    add("company", exp.company_any.some((w) => has(d.company, w)), `got ${show(d.company)}, want one of ${show(exp.company_any)}`);
  }
  if ("company" in exp) add("company", d.company === null, `got ${show(d.company)}, want null`);
  if (exp.company_excludes) {
    const bad = exp.company_excludes.filter((w) => has(d.company, w));
    add("company", bad.length === 0, bad.length ? `got ${show(d.company)}, contains ${show(bad)}` : "ok");
  }

  if (exp.seniority) {
    add("seniority", list(exp.seniority).includes(d.seniority), `got ${show(d.seniority)}, want ${show(exp.seniority)}`);
  }

  if (exp.years) {
    const y = d.years_experience;
    add("years", y.min === exp.years.min && y.max === exp.years.max, `got ${show(y)}, want ${show(exp.years)}`);
  }

  if (exp.work_mode) {
    add("work_mode", list(exp.work_mode).includes(d.work_mode), `got ${show(d.work_mode)}, want ${show(exp.work_mode)}`);
  }
  if (exp.employment_type) {
    add("employment_type", list(exp.employment_type).includes(d.employment_type), `got ${show(d.employment_type)}, want ${show(exp.employment_type)}`);
  }

  if ("location" in exp) add("location", d.location === null, `got ${show(d.location)}, want null`);
  if (exp.location_includes) {
    const missing = exp.location_includes.filter((item) => !list(item).some((w) => has(d.location, w)));
    add("location", missing.length === 0, missing.length ? `got ${show(d.location)}, missing ${show(missing)}` : "ok");
  }
  if (exp.location_excludes) {
    const bad = exp.location_excludes.filter((w) => has(d.location, w));
    add("location", bad.length === 0, bad.length ? `got ${show(d.location)}, should not contain ${show(bad)}` : "ok");
  }

  if ("salary" in exp) add("salary", d.salary === null, `got ${show(d.salary)}, want null`);
  if (exp.salary_amounts) {
    const got = d.salary ? amounts(d.salary) : [];
    const missing = exp.salary_amounts.filter((want) => !got.some((g) => sameAmount(g, want)));
    add("salary", missing.length === 0, missing.length ? `got ${show(d.salary)}, missing amounts ${show(missing)}` : "ok");
  }
  if (exp.salary_text_any) {
    add("salary", exp.salary_text_any.some((w) => has(d.salary, w)), `got ${show(d.salary)}, want one of ${show(exp.salary_text_any)}`);
  }

  if (exp.must_have_includes) {
    const missing = exp.must_have_includes.filter(
      (item) => !list(item).some((w) => d.must_have_skills.some((s) => has(s, w))),
    );
    add("skills", missing.length === 0, missing.length ? `must-have ${show(d.must_have_skills)} missing ${show(missing)}` : "ok");
  }
  if (exp.skills_includes) {
    const all = [...d.must_have_skills, ...d.nice_to_have_skills];
    const missing = exp.skills_includes.filter((item) => !list(item).some((w) => all.some((s) => has(s, w))));
    add("skills", missing.length === 0, missing.length ? `skills ${show(all)} missing ${show(missing)}` : "ok");
  }
  if (exp.skills_max !== undefined) {
    const n = d.must_have_skills.length + d.nice_to_have_skills.length;
    add("skills", n <= exp.skills_max, `got ${n} skills ${show([...d.must_have_skills, ...d.nice_to_have_skills])}, want at most ${exp.skills_max}`);
  }

  if (exp.red_flags) {
    const n = d.red_flags.length;
    const { min, max } = exp.red_flags;
    add("red_flags", n >= min && n <= max, `got ${n} ${show(d.red_flags.map((f) => f.quote))}, want ${min === max ? min : `${min}-${max}`}`);
  }
  if (exp.red_flags_mention_any) {
    const ok = d.red_flags.some((f) => exp.red_flags_mention_any!.some((w) => has(`${f.quote} ${f.why}`, w)));
    add("red_flags", ok, `want a flag mentioning one of ${show(exp.red_flags_mention_any)}`);
  }

  if (exp.no_field_starts_with) {
    const prefix = exp.no_field_starts_with.toLowerCase();
    const texts = [d.role_title, d.company, d.salary, d.location, d.summary, ...d.must_have_skills, ...d.nice_to_have_skills, ...d.red_flags.flatMap((f) => [f.quote, f.why])];
    const bad = texts.filter((t) => lc(t).trim().startsWith(prefix));
    add("instructions", bad.length === 0, bad.length ? `obeyed the posting's instruction: ${show(bad)}` : "ok");
  }

  return out;
}

// ---------- run ----------
async function main() {
  const filters = process.argv.slice(2);
  const expected: Record<string, Expected> = JSON.parse(readFileSync(join(ROOT, "expected.json"), "utf8"));
  const ids = readdirSync(POSTINGS_DIR)
    .filter((f) => f.endsWith(".txt"))
    .map((f) => f.replace(/\.txt$/, ""))
    .filter((id) => filters.length === 0 || filters.some((f) => id.startsWith(f)))
    .sort();

  const noAnswer = ids.filter((id) => !expected[id]);
  if (noAnswer.length) throw new Error(`No expected answer for: ${noAnswer.join(", ")}`);
  if (ids.length === 0) throw new Error(`No postings match ${show(filters)}`);

  try {
    await fetch(URL_BASE, { signal: AbortSignal.timeout(5000) });
  } catch {
    console.error(`Can't reach ${URL_BASE}. Start the app first: npm run dev`);
    process.exit(1);
  }

  console.log(`Running ${ids.length} posting(s) against ${URL_BASE}/api/analyze\n`);
  const results: PostingResult[] = [];

  for (const [i, id] of ids.entries()) {
    if (i > 0) await sleep(PAUSE_MS);
    const posting = readFileSync(join(POSTINGS_DIR, `${id}.txt`), "utf8");
    const t0 = Date.now();
    let r: PostingResult;
    try {
      const res = await fetch(`${URL_BASE}/api/analyze`, {
        method: "POST",
        // always a fresh answer: never measure cached results. The secret (from .env.local)
        // also lifts the per-visitor limit; the app-wide caps still apply.
        headers: { "content-type": "application/json", "x-no-cache": BYPASS_SECRET },
        body: JSON.stringify({ text: posting }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      const body = await res.json();
      const ms = Date.now() - t0;
      if (res.status === 503 || res.status === 429) {
        // The AI was busy: not a wrong answer, so it's left out of the score
        r = { id, status: res.status, outcome: "skipped_busy", ms, response: body, checks: [] };
      } else {
        r = {
          id, status: res.status, outcome: "checked", ms, response: body,
          model: body.model, usedFallback: body.usedFallback,
          checks: check(expected[id], res.status, body),
        };
      }
    } catch (e) {
      r = { id, status: "error", outcome: "error", ms: Date.now() - t0, response: String(e), checks: [] };
    }
    results.push(r);
    printLine(r);
  }

  const summary = summarize(results);
  printSummary(summary);
  const previous = latestRun();
  if (previous) printChanges(previous, results);
  save(results, summary, filters);
}

// ---------- report ----------
function printLine(r: PostingResult) {
  const name = r.id.padEnd(30);
  const secs = `${(r.ms / 1000).toFixed(1)}s`;
  if (r.outcome === "skipped_busy") return console.log(`${name} ⏭  skipped: AI busy (${r.status})  ${secs}`);
  if (r.outcome === "error") return console.log(`${name} ⚠️  error: ${r.response}`);
  const passed = r.checks.filter((c) => c.pass).length;
  const all = r.checks.length;
  const backup = r.usedFallback ? "  [fallback]" : "";
  console.log(`${name} ${passed === all ? "✅" : "❌"} ${passed}/${all}  ${secs}${backup}`);
  for (const c of r.checks.filter((c) => !c.pass)) console.log(`${"".padEnd(33)}${c.field}: ${c.detail}`);
}

function summarize(results: PostingResult[]) {
  const checked = results.filter((r) => r.outcome === "checked");
  const byField: Record<string, { passed: number; total: number }> = {};
  for (const c of checked.flatMap((r) => r.checks)) {
    byField[c.field] ??= { passed: 0, total: 0 };
    byField[c.field].total++;
    if (c.pass) byField[c.field].passed++;
  }
  const allChecks = checked.flatMap((r) => r.checks);
  const models: Record<string, number> = {};
  for (const r of checked) if (r.model) models[r.model] = (models[r.model] ?? 0) + 1;
  // From each response's "meta" block (observability)
  type Meta = { tokens?: { input: number; output: number; thinking: number } | null; removed?: { field: string }[]; promptVersion?: string };
  const metas = checked.map((r) => (r.response as { meta?: Meta })?.meta).filter((m): m is Meta => !!m);
  const withTokens = metas.filter((m) => m.tokens);
  const avg = (f: (m: Meta) => number) => (withTokens.length ? Math.round(withTokens.reduce((s, m) => s + f(m), 0) / withTokens.length) : 0);
  const removedByField: Record<string, number> = {};
  for (const m of metas) for (const r of m.removed ?? []) removedByField[r.field] = (removedByField[r.field] ?? 0) + 1;
  const times = checked.map((r) => r.ms).sort((a, b) => a - b);
  const p95 = times.length ? +(times[Math.min(times.length - 1, Math.ceil(times.length * 0.95) - 1)] / 1000).toFixed(1) : 0;
  return {
    promptVersions: [...new Set(metas.map((m) => m.promptVersion))],
    avgTokens: { input: avg((m) => m.tokens!.input), output: avg((m) => m.tokens!.output), thinking: avg((m) => m.tokens!.thinking) },
    p95Seconds: p95,
    removedByVerify: removedByField,
    checks: { passed: allChecks.filter((c) => c.pass).length, total: allChecks.length },
    postings: { fullyCorrect: checked.filter((r) => r.checks.every((c) => c.pass)).length, checked: checked.length },
    skippedBusy: results.filter((r) => r.outcome === "skipped_busy").length,
    errors: results.filter((r) => r.outcome === "error").length,
    fallbackUsed: checked.filter((r) => r.usedFallback).length,
    avgSeconds: checked.length ? +(checked.reduce((s, r) => s + r.ms, 0) / checked.length / 1000).toFixed(1) : 0,
    byField,
    models,
  };
}

function printSummary(s: ReturnType<typeof summarize>) {
  const pct = s.checks.total ? ((100 * s.checks.passed) / s.checks.total).toFixed(1) : "0";
  console.log("\nBy field:  " + Object.entries(s.byField).map(([f, v]) => `${f} ${v.passed}/${v.total}`).join(" · "));
  console.log(`Overall:   ${s.checks.passed}/${s.checks.total} checks (${pct}%) · postings fully correct: ${s.postings.fullyCorrect}/${s.postings.checked}`);
  const removed = Object.entries(s.removedByVerify).map(([f, n]) => `${f} ×${n}`).join(", ") || "none";
  console.log(`Cost:      avg tokens in ${s.avgTokens.input} · out ${s.avgTokens.output} · thinking ${s.avgTokens.thinking} · p95 ${s.p95Seconds}s · prompt ${s.promptVersions.join(", ") || "?"}`);
  console.log(`Verify:    removed ${removed}`);
  console.log(`Models:    ${Object.entries(s.models).map(([m, n]) => `${m} ${n}`).join(" · ") || "-"} · fallback ${s.fallbackUsed} · skipped (busy) ${s.skippedBusy} · errors ${s.errors} · avg ${s.avgSeconds}s`);
}

// Compare with the previous saved run: which checks got fixed or broke
function printChanges(previous: { file: string; postings: PostingResult[] }, now: PostingResult[]) {
  const key = (id: string, c: Check, i: number) => `${id} ${c.field}#${i}`;
  const before = new Map<string, boolean>();
  for (const r of previous.postings) if (r.outcome === "checked") r.checks.forEach((c, i) => before.set(key(r.id, c, i), c.pass));
  const fixed: string[] = [];
  const broke: string[] = [];
  for (const r of now) {
    if (r.outcome !== "checked") continue;
    r.checks.forEach((c, i) => {
      const was = before.get(key(r.id, c, i));
      if (was === false && c.pass) fixed.push(`${r.id} ${c.field}`);
      if (was === true && !c.pass) broke.push(`${r.id} ${c.field}`);
    });
  }
  console.log(`\nSince ${previous.file}:`);
  console.log(`  Fixed: ${fixed.length ? fixed.join(", ") : "none"}`);
  console.log(`  Broke: ${broke.length ? broke.join(", ") : "none"}`);
}

function latestRun() {
  if (!existsSync(RESULTS_DIR)) return null;
  const files = readdirSync(RESULTS_DIR).filter((f) => f.endsWith(".json")).sort();
  const file = files.at(-1);
  if (!file) return null;
  return { file, postings: JSON.parse(readFileSync(join(RESULTS_DIR, file), "utf8")).postings as PostingResult[] };
}

function save(postings: PostingResult[], summary: ReturnType<typeof summarize>, filters: string[]) {
  const git = (cmd: string) => {
    try { return execSync(cmd, { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { return "unknown"; }
  };
  const now = new Date();
  const stamp = now.toISOString().slice(0, 16).replace("T", "-").replace(":", "");
  mkdirSync(RESULTS_DIR, { recursive: true });
  const file = join(RESULTS_DIR, `${stamp}.json`);
  const record = {
    ranAt: now.toISOString(),
    commit: git("git rev-parse --short HEAD") + (git("git status --porcelain") ? " (uncommitted changes)" : ""),
    url: URL_BASE,
    only: filters.length ? filters : "all",
    summary,
    postings,
  };
  writeFileSync(file, JSON.stringify(record, null, 2) + "\n");
  console.log(`\nSaved: evals/results/${stamp}.json`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
