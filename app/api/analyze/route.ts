import { GoogleGenAI } from "@google/genai";
import { JobAnalysis, jobAnalysisJsonSchema, PROMPT } from "@/lib/job-schema";
import { verify } from "@/lib/verify";

// POST /api/analyze   body: { "text": "<job posting>" }
// Runs on our server only, so the API key never reaches the browser.

const MODEL = "gemini-3.5-flash-lite"; // main model (Step 5 adds the 3.8 Flash fallback)
const TIMEOUT_MS = 15_000;
const MIN_CHARS = 100;
const MAX_CHARS = 15_000;

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const fail = (status: number, code: string, message: string) =>
  Response.json({ ok: false, code, message }, { status });

export async function POST(request: Request) {
  // 1. Read and check the input (no AI involved, costs nothing)
  let text: unknown;
  try {
    ({ text } = await request.json());
  } catch {
    return fail(400, "bad_request", "Send JSON like { \"text\": \"...\" }.");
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

  // 2. Ask Gemini, with our prompt + schema
  let raw: string | undefined;
  try {
    const res = await ai.models.generateContent({
      model: MODEL,
      contents: posting,
      config: {
        systemInstruction: PROMPT,
        responseMimeType: "application/json",
        responseJsonSchema: jobAnalysisJsonSchema,
        abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      },
    });
    raw = res.text;
  } catch (err) {
    // Basic handling for now; Step 5 adds the fallback model + friendlier flow
    const status = (err as { status?: number }).status;
    const name = (err as Error).name;
    console.error(`[analyze] ${MODEL} failed:`, name, status ?? "", (err as Error).message?.slice(0, 200));
    if (name === "AbortError" || name === "TimeoutError") {
      return fail(504, "timeout", "The AI is taking too long. Please try again.");
    }
    if (status === 429) return fail(429, "rate_limited", "Too many requests right now. Please try again in a minute.");
    if (status === 503) return fail(503, "busy", "The AI is busy right now. Please try again in a minute.");
    return fail(502, "ai_error", "Something went wrong talking to the AI. Please try again.");
  }

  // 3. Check the format with Zod
  let json: unknown;
  try {
    json = JSON.parse(raw ?? "");
  } catch {
    console.error("[analyze] response was not valid JSON");
    return fail(502, "bad_output", "Couldn't analyze that posting. Please try again.");
  }
  const parsed = JobAnalysis.safeParse(json);
  if (!parsed.success) {
    console.error("[analyze] schema check failed:", parsed.error.issues.slice(0, 5));
    return fail(502, "bad_output", "Couldn't analyze that posting. Please try again.");
  }

  // 4. "Is it in the text?" checks (keep the model's own text; only remove clear fakes)
  const { data, removed } = verify(parsed.data, posting);
  if (removed.length) console.warn("[analyze] removed unverified values:", removed);

  // 5. Not a job posting?
  if (data.role_title === null) {
    return fail(422, "not_a_job", "This doesn't look like a job posting. Try pasting the job description.");
  }

  return Response.json({ ok: true, model: MODEL, data });
}
