import { callModel, type Attempt, type FailureKind } from "@/lib/gemini";
import { verify } from "@/lib/verify";

// POST /api/analyze   body: { "text": "<job posting>" }
// Runs on our server only, so the API key never reaches the browser.

const MAIN_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODEL = "gemini-3.8-flash";

const TOTAL_BUDGET_MS = 25_000; // the user never waits longer than this
const MAIN_LIMIT_MS = 15_000; // Flash-Lite's own limit
const MIN_FALLBACK_MS = 15_000; // only try Flash if at least this much time is left
// (A polite error beats a rushed or low-quality answer.)

const MIN_CHARS = 40; // real Telegram/WhatsApp posts can be this short
const MAX_CHARS = 15_000;

const fail = (status: number, code: string, message: string) =>
  Response.json({ ok: false, code, message }, { status });

export async function POST(request: Request) {
  const started = Date.now();
  const timeLeft = () => TOTAL_BUDGET_MS - (Date.now() - started);

  // 1. Read and check the input (no AI involved, costs nothing)
  let text: unknown;
  try {
    ({ text } = await request.json());
  } catch {
    return fail(400, "bad_request", 'Send JSON like { "text": "..." }.');
  }
  if (typeof text !== "string" || !text.trim()) {
    return fail(400, "empty", "Paste a job posting first.");
  }
  const posting = text.trim();
  if (/^https?:\/\/\S+$/i.test(posting)) {
    return fail(400, "url_only", "Links aren't supported yet. Open the page and copy-paste the job description.");
  }
  if (posting.length < MIN_CHARS) {
    return fail(400, "too_short", "That's quite short. Paste the full job description for better results.");
  }
  if (posting.length > MAX_CHARS) {
    return fail(400, "too_long", "That's too long. Paste just the job description.");
  }

  const simulate = request.headers.get("x-simulate"); // dev-only testing switch (see lib/gemini.ts)

  // 2. Main model
  let model = MAIN_MODEL;
  let usedFallback = false;
  let attempt: Attempt = await callModel(MAIN_MODEL, posting, Math.min(MAIN_LIMIT_MS, timeLeft()), simulate);
  const failures: FailureKind[] = [];

  // 3. Fallback model, only if there's realistically enough time
  if (!attempt.ok) {
    failures.push(attempt.kind);
    console.warn(`[analyze] ${MAIN_MODEL} failed (${attempt.kind}): ${attempt.detail}`);
    if (timeLeft() >= MIN_FALLBACK_MS) {
      model = FALLBACK_MODEL;
      usedFallback = true;
      attempt = await callModel(FALLBACK_MODEL, posting, timeLeft(), simulate);
      if (!attempt.ok) {
        failures.push(attempt.kind);
        console.warn(`[analyze] ${FALLBACK_MODEL} failed (${attempt.kind}): ${attempt.detail}`);
      }
    } else {
      console.warn(`[analyze] skipped fallback: only ${Math.round(timeLeft() / 1000)}s left`);
    }
  }

  // 4. Both failed (or no time for the fallback) -> polite error,
  //    based on the LAST model's problem
  if (!attempt.ok) {
    const last = failures[failures.length - 1];
    if (last === "rate_limited") {
      return fail(429, "rate_limited", "Too many requests right now. Please try again in a minute.");
    }
    if (last === "busy" || last === "timeout") {
      return fail(503, "busy", "The AI is busy right now. Please try again in a minute.");
    }
    return fail(502, "ai_error", "Couldn't analyze that posting. Please try again.");
  }

  // 5. "Is it in the text?" checks (keep the model's own text; only remove clear fakes)
  const { data, removed } = verify(attempt.data, posting);
  if (removed.length) console.warn("[analyze] removed unverified values:", removed);

  // 6. Not a job posting?
  if (data.role_title === null) {
    return fail(422, "not_a_job", "This doesn't look like a job posting. Try pasting the job description.");
  }

  return Response.json({ ok: true, model, usedFallback, data });
}
