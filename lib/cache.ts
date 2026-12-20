import { hashText, PROMPT_VERSION } from "./log";

// Response cache: the same posting (with the same prompt) gets the same answer
// instantly, with no Gemini call. Only real answers are stored (200 results and
// 422 "not a job"); temporary errors like "busy" never are.
//
// Today the store lives in this server's memory, so it resets on restart and
// each server copy has its own. To share it later (e.g. Redis), replace only
// `store` below; nothing else needs to change.

const TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_ENTRIES = 500;

export type CachedResponse = { status: number; body: Record<string, unknown> };
type Entry = CachedResponse & { storedAt: number };

// Kept on globalThis so the dev server's hot reload doesn't wipe it
const g = globalThis as unknown as { __analyzeCache?: Map<string, Entry> };
const store = (g.__analyzeCache ??= new Map<string, Entry>());

// Key = posting + prompt version + model. Changing the prompt or switching the
// main model means old answers are simply never found again.
// Extra spaces and blank lines don't make a "different" posting. Wording and
// letter case are left alone, so a different posting never matches.
export const cacheKey = (posting: string, model: string) =>
  `${hashText(posting.replace(/\s+/g, " ").trim())}:${PROMPT_VERSION}:${model}`;

export function getCached(key: string): CachedResponse | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() - entry.storedAt > TTL_MS) {
    store.delete(key);
    return null;
  }
  // Move to the end: the oldest-used entries sit at the front
  store.delete(key);
  store.set(key, entry);
  return { status: entry.status, body: entry.body };
}

export function setCached(key: string, value: CachedResponse) {
  store.set(key, { ...value, storedAt: Date.now() });
  // Over the limit: drop the least recently used entry
  while (store.size > MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}
