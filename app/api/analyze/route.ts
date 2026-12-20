import { callModel, type Attempt, type Tokens } from "@/lib/gemini";
import { verify, type Removal } from "@/lib/verify";
import { hashText, logRequest, newRequestId, PROMPT_VERSION } from "@/lib/log";
import { cacheKey, getCached, setCached } from "@/lib/cache";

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

const sumTokens = (attempts: Attempt[]): Tokens | null => {
  const used = attempts.map((a) => a.tokens).filter((t): t is Tokens => t !== null);
  if (!used.length) return null;
  return used.reduce((s, t) => ({ input: s.input + t.input, output: s.output + t.output, thinking: s.thinking + t.thinking }));
};

export async function POST(request: Request) {
  const started = Date.now();
  const timeLeft = () => TOTAL_BUDGET_MS - (Date.now() - started);

  // Observability: everything below ends in finish(), which adds a "meta" block
  // to the response and writes ONE structured log line (never the posting text).
  const requestId = newRequestId();
  const attempts: Attempt[] = [];
  let removed: Removal[] = [];
  let inputChars = 0;
  let inputHash: string | null = null;
  let fallbackSkipped = false;
  let cache: "hit" | "miss" | "skipped" | null = null; // null = never reached the cache (input error)

  const finish = (status: number, body: { ok: boolean; code?: string; [k: string]: unknown }) => {
    const totalMs = Date.now() - started;
    const tokens = sumTokens(attempts);
    logRequest({
      requestId,
      promptVersion: PROMPT_VERSION,
      status,
      code: body.ok ? "ok" : body.code,
      totalMs,
      inputChars,
      inputHash,
      attempts: attempts.map((a) => ({
        model: a.model, ok: a.ok, ms: a.ms, tokens: a.tokens,
        ...(a.ok ? {} : { kind: a.kind, detail: a.detail }),
      })),
      usedFallback: attempts.length > 1,
      fallbackSkipped,
      cache,
      tokens,
      removed: removed.map((r) => ({ field: r.field, reason: r.reason })), // no values in logs
    });
    const meta = {
      requestId,
      promptVersion: PROMPT_VERSION,
      totalMs,
      cache,
      attempts: attempts.map((a) => ({ model: a.model, ok: a.ok, ms: a.ms, ...(a.ok ? {} : { kind: a.kind }) })),
      tokens,
      removed,
    };
    return Response.json({ ...body, meta }, { status });
  };
  const fail = (status: number, code: string, message: string) => finish(status, { ok: false, code, message });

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
  inputChars = posting.length;
  inputHash = hashText(posting);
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

  // 1b. Cache: the same posting with the same prompt -> instant answer, no AI call.
  //     "x-no-cache: 1" skips it (the eval uses this to always get a fresh answer).
  const key = cacheKey(posting, MAIN_MODEL);
  if (request.headers.get("x-no-cache") === "1" || simulate) {
    cache = "skipped";
  } else {
    const hit = getCached(key);
    if (hit) {
      cache = "hit";
      return finish(hit.status, hit.body as { ok: boolean });
    }
    cache = "miss";
  }

  // 2. Main model
  let model = MAIN_MODEL;
  let usedFallback = false;
  let attempt: Attempt = await callModel(MAIN_MODEL, posting, Math.min(MAIN_LIMIT_MS, timeLeft()), simulate);
  attempts.push(attempt);

  // 3. Fallback model, only if there's realistically enough time
  if (!attempt.ok) {
    if (timeLeft() >= MIN_FALLBACK_MS) {
      model = FALLBACK_MODEL;
      usedFallback = true;
      attempt = await callModel(FALLBACK_MODEL, posting, timeLeft(), simulate);
      attempts.push(attempt);
    } else {
      fallbackSkipped = true;
    }
  }

  // 4. Both failed (or no time for the fallback) -> polite error,
  //    based on the LAST model's problem
  if (!attempt.ok) {
    const last = attempt.kind;
    if (last === "rate_limited") {
      return fail(429, "rate_limited", "Too many requests right now. Please try again in a minute.");
    }
    if (last === "busy" || last === "timeout") {
      return fail(503, "busy", "The AI is busy right now. Please try again in a minute.");
    }
    return fail(502, "ai_error", "Couldn't analyze that posting. Please try again.");
  }

  // 5. "Is it in the text?" checks (keep the model's own text; only remove clear fakes)
  const checked = verify(attempt.data, posting);
  const data = checked.data;
  removed = checked.removed;

  // 6. Not a job posting?
  if (data.role_title === null) {
    const body = { ok: false, code: "not_a_job", message: "This doesn't look like a job posting. Try pasting the job description." };
    if (cache === "miss") setCached(key, { status: 422, body });
    return finish(422, body);
  }

  const body = { ok: true, model, usedFallback, data };
  if (cache === "miss") setCached(key, { status: 200, body });
  return finish(200, body);
}
