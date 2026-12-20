import { createHash, randomUUID } from "node:crypto";
import { jobAnalysisJsonSchema, PROMPT } from "./job-schema";

// Observability helpers: one structured JSON log line per request.
// Privacy rule: the posting text is NEVER logged, only its length and a hash.

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

// Short fingerprint of the prompt + schema. It changes whenever either changes,
// so every log line and eval run shows which prompt produced it.
export const PROMPT_VERSION = "p-" + sha256(PROMPT + JSON.stringify(jobAnalysisJsonSchema)).slice(0, 6);

export const newRequestId = () => randomUUID().slice(0, 8);

// Same posting -> same hash, without storing the text (also useful for caching)
export const hashText = (text: string) => sha256(text).slice(0, 12);

export function logRequest(entry: Record<string, unknown>) {
  console.log(JSON.stringify({ event: "analyze", at: new Date().toISOString(), ...entry }));
}
