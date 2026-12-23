import { GoogleGenAI } from "@google/genai";
import { JobAnalysis, jobAnalysisJsonSchema, PROMPT } from "./job-schema";
import { wrapPosting } from "./injection";

// One attempt with one Gemini model.
// Returns the schema-checked analysis, or a failure "kind" the route can act on.

export type FailureKind = "timeout" | "busy" | "rate_limited" | "bad_output" | "ai_error";
export type Tokens = { input: number; output: number; thinking: number };
type Outcome =
  | { ok: true; data: JobAnalysis }
  | { ok: false; kind: FailureKind; detail: string };
// Every attempt also reports which model ran, how long it took and the tokens
// Gemini says it used (null when the call never got an answer).
export type Attempt = Outcome & { model: string; ms: number; tokens: Tokens | null };

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Dev-only switch to fake failures, so the fallback can be tested on purpose.
// Send header "x-simulate: <model>=<kind>" (e.g. gemini-3.5-flash-lite=busy).
// Ignored completely outside `npm run dev`.
async function simulated(model: string, timeoutMs: number, simulate?: string | null): Promise<Outcome | null> {
  if (process.env.NODE_ENV !== "development" || !simulate) return null;
  for (const rule of simulate.split(",")) {
    const [m, kind] = rule.split("=").map((s) => s.trim());
    if (m === model || m === "*") {
      // a fake timeout really uses up the time, like a real one would
      if (kind === "timeout") await new Promise((r) => setTimeout(r, timeoutMs));
      return { ok: false, kind: kind as FailureKind, detail: "simulated" };
    }
  }
  return null;
}

export async function callModel(
  model: string,
  posting: string,
  timeoutMs: number,
  simulate?: string | null,
): Promise<Attempt> {
  const started = Date.now();
  const usage: { tokens: Tokens | null } = { tokens: null };
  const outcome = await attemptOnce(model, posting, timeoutMs, simulate, usage);
  return { ...outcome, model, ms: Date.now() - started, tokens: usage.tokens };
}

async function attemptOnce(
  model: string,
  posting: string,
  timeoutMs: number,
  simulate: string | null | undefined,
  usage: { tokens: Tokens | null },
): Promise<Outcome> {
  const fake = await simulated(model, timeoutMs, simulate);
  if (fake) return fake;

  let raw: string | undefined;
  try {
    const res = await ai.models.generateContent({
      model,
      contents: wrapPosting(posting), // inside <job_posting> markers (lib/injection.ts)
      config: {
        systemInstruction: PROMPT,
        responseMimeType: "application/json",
        responseJsonSchema: jobAnalysisJsonSchema,
        abortSignal: AbortSignal.timeout(timeoutMs),
      },
    });
    raw = res.text;
    // Gemini reports the tokens it used; we only copy them
    const u = res.usageMetadata;
    if (u) {
      usage.tokens = {
        input: u.promptTokenCount ?? 0,
        output: u.candidatesTokenCount ?? 0,
        thinking: u.thoughtsTokenCount ?? 0,
      };
    }
  } catch (err) {
    const status = (err as { status?: number }).status;
    const name = (err as Error).name;
    const detail = `${name} ${status ?? ""} ${(err as Error).message?.slice(0, 160) ?? ""}`.trim();
    if (name === "AbortError" || name === "TimeoutError") return { ok: false, kind: "timeout", detail };
    if (status === 429) return { ok: false, kind: "rate_limited", detail };
    if (status !== undefined && status >= 500) return { ok: false, kind: "busy", detail };
    return { ok: false, kind: "ai_error", detail };
  }

  // Format check with Zod
  let json: unknown;
  try {
    json = JSON.parse(raw ?? "");
  } catch {
    return { ok: false, kind: "bad_output", detail: "response was not valid JSON" };
  }
  const parsed = JobAnalysis.safeParse(json);
  if (!parsed.success) {
    return { ok: false, kind: "bad_output", detail: JSON.stringify(parsed.error.issues.slice(0, 3)) };
  }
  return { ok: true, data: parsed.data };
}
