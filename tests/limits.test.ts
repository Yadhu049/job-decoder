// Rate limits: per-visitor and app-wide caps, day boundaries, unknown models.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LIMITS, limitsStore, modelDayUsedUp, secondsToReset, takeModelCall, takeVisitor, visitorIp } from "../lib/limits.ts";

test("tests run on the memory store (no Redis settings here)", () => {
  assert.equal(limitsStore, "memory");
});

test("a visitor gets 4 a minute, then a 'minute' refusal with a wait", async () => {
  const results = [];
  for (let i = 0; i < 5; i++) results.push(await takeVisitor("test-visitor-a"));
  assert.ok(results.slice(0, 4).every((r) => r.ok));
  const fifth = results[4];
  assert.ok(!fifth.ok && fifth.why === "minute" && fifth.retryAfterS > 0);
});

test("visitors are counted separately", async () => {
  assert.ok((await takeVisitor("test-visitor-b")).ok);
});

test("a model's daily cap stops calls and reports the day as used up", async () => {
  LIMITS.models["test-model"] = { perMinute: 100, perDay: 3 };
  const calls = [];
  for (let i = 0; i < 4; i++) calls.push(await takeModelCall("test-model"));
  assert.ok(calls.slice(0, 3).every((c) => c.ok));
  const fourth = calls[3];
  assert.ok(!fourth.ok && fourth.why === "day");
  assert.ok(await modelDayUsedUp("test-model"));
});

test("a model without a configured limit is never capped", async () => {
  assert.ok((await takeModelCall("some-other-model")).ok);
});

test("the daily reset is less than a day away", () => {
  const s = secondsToReset();
  assert.ok(s > 0 && s <= 86_400);
});

test("visitor address comes from the platform headers, else 'local'", () => {
  assert.equal(visitorIp(new Request("http://x", { headers: { "x-real-ip": "1.2.3.4" } })), "1.2.3.4");
  assert.equal(visitorIp(new Request("http://x", { headers: { "x-forwarded-for": "5.6.7.8, 10.0.0.1" } })), "5.6.7.8");
  assert.equal(visitorIp(new Request("http://x")), "local");
});
