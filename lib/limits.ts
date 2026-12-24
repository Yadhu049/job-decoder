// Rate limits: protect the free Gemini quota from one visitor, from scripts, and
// from everyone together.
//
// Google's free tier (checked in AI Studio, Dec 2026):
//   gemini-3.5-flash-lite  15 requests/min, 500 requests/day
//   gemini-3.8-flash        5 requests/min,  20 requests/day
// Our caps sit just under Google's, so we stop politely before Google refuses.
// Cached answers never reach these checks: they cost nothing and stay unlimited.
//
// Where the counts live:
// - With Upstash Redis settings (on Vercel): in Redis, shared by every server copy,
//   so the limits hold exactly however many copies Vercel runs.
// - Without them (local dev, tests): in this server's memory.
// - If Redis fails, the request falls back to memory so the app keeps working.

import { createHash } from "node:crypto";
import { Redis } from "@upstash/redis";

export const LIMITS = {
  visitor: { perMinute: 4, perDay: 20 },
  models: {
    "gemini-3.5-flash-lite": { perMinute: 14, perDay: 450 },
    "gemini-3.8-flash": { perMinute: 4, perDay: 18 },
  } as Record<string, { perMinute: number; perDay: number }>,
};

type Limit = { perMinute: number; perDay: number };
export type Verdict = { ok: true } | { ok: false; why: "minute" | "day"; retryAfterS: number };

const MINUTE_MS = 60_000;
const MAX_VISITORS = 10_000; // memory bound: oldest visitors are dropped first

// Google resets daily quotas at midnight Pacific time, so our days do too.
const dayKey = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());

// ---------- Redis (shared) ----------

// Vercel's Upstash integration may name the settings either way; the client reads both.
const hasRedis =
  !!(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL) &&
  !!(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN);
const redis = hasRedis
  ? new Redis({
      url: (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL)!,
      token: (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN)!,
    })
  : null;

// Check-and-count in one atomic step, so two requests at the same moment can't both slip through.
// KEYS: 1 = this minute's sorted set of timestamps, 2 = today's counter
// ARGV: 1 now (ms), 2 window (ms), 3 per minute, 4 per day, 5 unique member
// Returns { allowed (1/0), reason ("ok" | "minute" | "day"), oldest timestamp in the window }
const TAKE = `
redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, tonumber(ARGV[1]) - tonumber(ARGV[2]))
local day = tonumber(redis.call('GET', KEYS[2]) or '0')
if day >= tonumber(ARGV[4]) then return {0, 'day', 0} end
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[3]) then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  return {0, 'minute', tonumber(oldest[2])}
end
redis.call('ZADD', KEYS[1], ARGV[1], ARGV[5])
redis.call('PEXPIRE', KEYS[1], ARGV[2])
redis.call('INCR', KEYS[2])
redis.call('EXPIRE', KEYS[2], 172800)
return {1, 'ok', 0}
`;

const redisKeys = (name: string) => [`jd:min:${name}`, `jd:day:${dayKey()}:${name}`];

async function takeRedis(r: Redis, name: string, limit: Limit): Promise<Verdict> {
  const now = Date.now();
  const member = `${now}-${Math.random().toString(36).slice(2, 8)}`;
  const [allowed, why, oldest] = (await r.eval(TAKE, redisKeys(name), [
    now, MINUTE_MS, limit.perMinute, limit.perDay, member,
  ])) as [number, string, number];
  if (allowed === 1) return { ok: true };
  if (why === "day") return { ok: false, why: "day", retryAfterS: secondsToReset() };
  return { ok: false, why: "minute", retryAfterS: Math.max(1, Math.ceil((MINUTE_MS - (now - oldest)) / 1000)) };
}

// ---------- Memory (local dev, tests, and fallback) ----------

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

function takeMemory(key: string, limit: Limit): Verdict {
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

// ---------- One entry point for both stores ----------

// Checks a counter against its limits and, when allowed, counts this use.
async function take(key: string, limit: Limit): Promise<Verdict> {
  if (redis) {
    try {
      return await takeRedis(redis, key, limit);
    } catch (err) {
      console.error(JSON.stringify({ event: "limits_redis_error", message: (err as Error).message?.slice(0, 160) }));
    }
  }
  return takeMemory(key, limit);
}

// Raw IP addresses are never stored: only a short hash of them
const ipKey = (ip: string) => `ip:${createHash("sha256").update(ip).digest("hex").slice(0, 16)}`;

// One visitor's allowance: 4 a minute, 20 a day.
export const takeVisitor = (ip: string) => take(ipKey(ip), LIMITS.visitor);

// The whole app's allowance for one model. A model with no configured limit is never capped.
export async function takeModelCall(model: string): Promise<Verdict> {
  const limit = LIMITS.models[model];
  return limit ? take(`model:${model}`, limit) : { ok: true };
}

// True once a model has used its whole day (so the app can say "back tomorrow").
export async function modelDayUsedUp(model: string): Promise<boolean> {
  const limit = LIMITS.models[model];
  if (!limit) return false;
  if (redis) {
    try {
      const used = Number((await redis.get<number>(redisKeys(`model:${model}`)[1])) ?? 0);
      return used >= limit.perDay;
    } catch {
      // fall through to memory
    }
  }
  return counter(`model:${model}`).dayCount >= limit.perDay;
}

// Which store is in use (shown once in the logs at start-up, and used by tests)
export const limitsStore = redis ? "redis" : "memory";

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
