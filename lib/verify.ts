import type { JobAnalysis } from "./job-schema";

// "Is it in the text?" checks.
// Rule: these checks only KEEP or REMOVE a value. They never rewrite the
// model's text — whatever is kept is shown exactly as the model wrote it.
// We only remove something when we're sure it isn't in the posting.

export type Removal = { field: string; value: unknown; reason: string };

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

const PLACEHOLDER = /^(unclear|unknown|n\/?a|none|null|not (mentioned|specified|stated)|-)?$/i;

// ---------- salary amounts ----------
// Turn "₹3 LPA", "3,00,000", "25k", "1.2 crore" into plain numbers so the
// same amount written two ways still matches. Used only for comparing.
const UNIT: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  l: 1e5,
  lpa: 1e5,
  lac: 1e5,
  lacs: 1e5,
  lakh: 1e5,
  lakhs: 1e5,
  cr: 1e7,
  crore: 1e7,
  crores: 1e7,
  m: 1e6,
  mn: 1e6,
  million: 1e6,
};
const AMOUNT = /(\d[\d,]*(?:\.\d+)?)\s*(k|thousand|lpa|lakhs?|lacs?|l|crores?|cr|million|mn|m)?\b/gi;
const RANGE_JOIN = /^\s*(-|to)\s*$/i;

// "55.000" (European style) means fifty-five thousand: a dot followed by
// exactly three digits is a thousands separator. "4.2" or "4.25" stay decimals.
const toNumber = (raw: string) =>
  /^\d{1,3}\.\d{3}$/.test(raw) ? Number(raw.replace(".", "")) : parseFloat(raw.replace(/,/g, ""));

export function amounts(s: string): number[] {
  const t = normalize(s);
  const found = [...t.matchAll(AMOUNT)].map((m) => ({
    num: toNumber(m[1]),
    unit: m[2]?.toLowerCase(),
    end: (m.index ?? 0) + m[0].length,
    start: m.index ?? 0,
  }));
  // "3-5 LPA": the unit after the second number applies to the first too
  for (let i = 0; i < found.length - 1; i++) {
    const between = t.slice(found[i].end, found[i + 1].start);
    if (!found[i].unit && found[i + 1].unit && RANGE_JOIN.test(between)) found[i].unit = found[i + 1].unit;
  }
  return found.map((a) => a.num * (a.unit ? UNIT[a.unit] : 1));
}

export const sameAmount = (a: number, b: number) => Math.abs(a - b) <= Math.max(1, b * 0.01);

function salaryInPosting(salary: string, posting: string): "yes" | "no" | "unsure" {
  if (normalize(posting).includes(normalize(salary))) return "yes";
  const claimed = amounts(salary);
  if (claimed.length === 0) return "no"; // no numbers and text not found -> remove (agreed policy)
  const available = amounts(posting);
  return claimed.every((c) => available.some((a) => sameAmount(c, a))) ? "yes" : "no";
}

// ---------- the checks ----------
export function verify(data: JobAnalysis, posting: string) {
  const out: JobAnalysis = structuredClone(data);
  const removed: Removal[] = [];
  const text = normalize(posting);
  const appears = (s: string) => text.includes(normalize(s));
  const remove = (field: string, value: unknown, reason: string) => removed.push({ field, value, reason });

  // Placeholder words in text fields become null ("unclear" company etc.)
  for (const f of ["role_title", "company", "salary", "location"] as const) {
    const v = out[f];
    if (v !== null && PLACEHOLDER.test(v.trim())) {
      remove(f, v, "placeholder text");
      out[f] = null;
    }
  }

  // Company must appear in the posting
  if (out.company && !appears(out.company)) {
    remove("company", out.company, "not found in posting");
    out.company = null;
  }

  // Location: at least one part ("Amsterdam" in "Amsterdam, Netherlands") must
  // appear in the posting. Models often add the country; that's fine. If no
  // part is in the text, the location was made up, so remove it.
  if (out.location) {
    const parts = out.location.split(/[,/;]| and /).map((p) => p.trim()).filter(Boolean);
    if (!parts.some(appears)) {
      remove("location", out.location, "not found in posting");
      out.location = null;
    }
  }

  // Salary: same amount must exist in the posting
  if (out.salary && salaryInPosting(out.salary, posting) === "no") {
    remove("salary", out.salary, "amount not found in posting");
    out.salary = null;
  }

  // Years: each number must appear in the posting
  // Read whole numbers: "30,000" is 30000, not "30" and "000" (which would
  // wrongly count as a 0 in the posting)
  const postingNumbers = new Set([...text.matchAll(/\d[\d,]*/g)].map((m) => Number(m[0].replace(/,/g, ""))));
  const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
  WORDS.forEach((w, i) => new RegExp(`\\b${w}\\b`).test(text) && postingNumbers.add(i));
  for (const k of ["min", "max"] as const) {
    const n = out.years_experience[k];
    if (n !== null && !postingNumbers.has(n)) {
      remove(`years_experience.${k}`, n, "number not found in posting");
      out.years_experience[k] = null;
    }
  }

  // Red flags: the quote must really be in the posting
  out.red_flags = out.red_flags.filter((f) => {
    const ok = appears(f.quote);
    if (!ok) remove("red_flags", f.quote, "quote not found in posting");
    return ok;
  });

  // Skills: trim, de-duplicate, and don't repeat must-haves as nice-to-haves
  const dedupe = (list: string[], exclude = new Set<string>()) => {
    const seen = new Set(exclude);
    return list
      .map((s) => s.trim())
      .filter((s) => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()));
  };
  out.must_have_skills = dedupe(out.must_have_skills);
  out.nice_to_have_skills = dedupe(
    out.nice_to_have_skills,
    new Set(out.must_have_skills.map((s) => s.toLowerCase())),
  );

  return { data: out, removed };
}
