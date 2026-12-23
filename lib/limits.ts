// Rate limits: protect the free Gemini quota from one visitor, from scripts, and
// from everyone together.
//
// Google's free tier (checked in AI Studio, Dec 2026):
//   gemini-3.5-flash-lite  15 requests/min, 500 requests/day
//   gemini-3.8-flash        5 requests/min,  20 requests/day
// Our caps sit just under Google's, so we stop politely before Google refuses.
// Cached answers never reach these checks: they cost nothing and stay unlimited.
//
// Today the counters live in this server's memory (like the cache), so they reset
// on restart and each server copy counts on its own. To share them across copies
// later (e.g. Upstash Redis on Vercel), replace only `store` below.

export const LIMITS = {
  visitor: { perMinute: 4, perDay: 20 },
  models: {
    "gemini-3.5-flash-lite": { perMinute: 14, perDay: 450 },
    "gemini-3.8-flash": { perMinute: 4, perDay: 18 },
  } as Record<string, { perMinute: number; perDay: number }>,
};

const MINUTE_MS = 60_000;
const MAX_VISITORS = 10_000; // memory bound: oldest visitors are dropped first

// Google resets daily quotas at midnight Pacific time, so our days do too.
const dayKey = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());

type Counter = { recent: number[]; day: string; dayCount: number };

// Kept on globalThis so the dev server's hot reload doesn't reset the counts
const g = globalThis as unknown as { __limits?: Map<string, Counter> };
const store = (g.__limits ??= new Map<string, Counter>());

function counter(key: string): Counter {
  const today = dayKey();
  let c = store.get(key);
  if (!c) {
    c = { recent: [], day: today, dayCount: 0 };
    store.set(key, c);
    // Over the bound: drop the oldest visitor counters (model counters are 2 keys, never dropped)
    while (store.size > MAX_VISITORS) {
      const oldest = [...store.keys()].find((k) => k.startsWith("ip:"));
      if (!oldest) break;
      store.delete(oldest);
    }
  }
  if (c.day !== today) {
    c.day = today;
    c.dayCount = 0;
  }
  const now = Date.now();
  c.recent = c.recent.filter((t) => now - t < MINUTE_MS); // sliding one-minute window
  return c;
}

export type Verdict = { ok: true } | { ok: false; why: "minute" | "day"; retryAfterS: number };

// Checks a counter against its limits and, when allowed, counts this use.
function take(key: string, limit: { perMinute: number; perDay: number }): Verdict {
  const c = counter(key);
  if (c.dayCount >= limit.perDay) return { ok: false, why: "day", retryAfterS: secondsToReset() };
  if (c.recent.length >= limit.perMinute) {
    const wait = Math.ceil((MINUTE_MS - (Date.now() - c.recent[0])) / 1000);
    return { ok: false, why: "minute", retryAfterS: Math.max(1, wait) };
  }
  c.recent.push(Date.now());
  c.dayCount += 1;
  return { ok: true };
}

// One visitor's allowance: 4 a minute, 20 a day.
export const takeVisitor = (ip: string) => take(`ip:${ip}`, LIMITS.visitor);

// The whole app's allowance for one model. A model with no configured limit is never capped.
export function takeModelCall(model: string): Verdict {
  const limit = LIMITS.models[model];
  return limit ? take(`model:${model}`, limit) : { ok: true };
}

// True once a model has used its whole day (so the app can say "back tomorrow").
export function modelDayUsedUp(model: string): boolean {
  const limit = LIMITS.models[model];
  return limit ? counter(`model:${model}`).dayCount >= limit.perDay : false;
}

export function secondsToReset(): number {
  // Next midnight in Pacific time, measured from now
  const now = new Date();
  const pacificNow = new Date(now.toLocaleString("en-US", { timeZone: "America/Los_Angeles" }));
  const next = new Date(pacificNow);
  next.setHours(24, 0, 0, 0);
  return Math.max(60, Math.ceil((next.getTime() - pacificNow.getTime()) / 1000));
}

// The visitor's address. On Vercel, x-real-ip / x-forwarded-for are set by the
// platform and can't be forged by the client. Locally there is no proxy, so all
// requests share one "local" visitor.
export function visitorIp(request: Request): string {
  const real = request.headers.get("x-real-ip");
  if (real) return real.trim();
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return "local";
}
