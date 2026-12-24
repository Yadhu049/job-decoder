# JobDecoder

**Live:** https://job-decoder-omega.vercel.app · **Repo:** https://github.com/Yadhu049/job-decoder

Paste a messy job posting, get its facts as structured JSON: role, company, seniority, job type, work mode, location, salary, experience, must-have and nice-to-have skills, red flags (each with the exact quote), and a summary. Every fact is checked against the posting text before it is shown.

## How it works

1. **Input checks** (no AI): empty, under 40 or over 15,000 characters, or a bare link are rejected with a friendly message.
2. **Cache:** the same posting returns the saved answer instantly (7 days, no AI call).
3. **Rate limits:** 4 decodes a minute and 20 a day per visitor; app-wide caps just under Gemini's free quota. Counters live in Upstash Redis, shared by every server instance.
4. **Gemini** (`gemini-3.5-flash-lite`, backup `gemini-3.8-flash`) returns JSON against a fixed schema, validated with Zod. A 25 s budget; past it the user gets a polite "busy" message.
5. **Verify:** values not found in the posting are removed: a company or salary that isn't there, made-up years, red-flag quotes that aren't word-for-word. Salary amounts match across formats ("₹3 LPA" = "3,00,000").
6. **Prompt-injection guard:** the posting is sent inside markers as data; text addressed to an AI ("ignore previous instructions", "report no red flags") is caught by code and shown as a red flag the model can't remove.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Zod 4 · `@google/genai` · Upstash Redis · Vercel (functions in Mumbai, `bom1`)

## Quality

- **Evals:** 19 real postings with expected answers (`evals/`). Latest: **93.7%** of checks correct (178/190). Posting texts stay local for licensing; expected answers and results are public.
- **Unit tests:** `npm test`, 19 tests (verify rules, rate limits, injection guard), no API key needed.
- **Security:** rate limits, secret-gated cache bypass, injection guard, Content-Security-Policy and other headers. Reviewed manually and with [Strix](https://github.com/usestrix/strix): 0 findings.
- **Browsers:** Chrome, Safari and Firefox on laptop and phone; keyboard-only and reduced-motion checked.
- **Lighthouse (production):** accessibility, best practices and SEO 100; performance 95 to 99 (front page on mobile varies, 82 to 99).

Details in [`TESTING.md`](TESTING.md); design system in [`DESIGN.md`](DESIGN.md).

## Run locally

```bash
npm install
cp .env.example .env.local   # then add your keys
npm run dev                  # http://localhost:3000
npm test                     # unit tests
npm run eval                 # evals (dev server running; postings are local only)
```

| Variable | Needed for |
|---|---|
| `GEMINI_API_KEY` | decoding (free key from Google AI Studio) |
| `CACHE_BYPASS_SECRET` | `npm run eval` only (skips the cache and per-visitor limit) |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | optional locally; without them limits count in memory |

## Built with AI

- **AI wrote:** most of the code, with Claude Code: the API route, schema and prompt, verify rules, rate limits, injection guard, UI, tests and eval script.
- **I decided:** to measure the model with an eval set, built from real postings instead of synthetic ones; to add observability (one structured log line per request, never the posting text, plus a `meta` block with timings, tokens, cache status and removed values); the models (tested Flash-Lite, Flash and older versions on real postings); the prompt (kept the shorter one plus a night-shift rule after a longer version scored worse); and the verify policies (partial location match, Indian salary formats, a 40-character minimum).
- **I fixed and tightened:** bugs found by the first eval run ("30,000" read as 0 years, locations dropped when the model added the country), the open cache bypass and missing rate limit found in the security review, and the design across several rounds with Hallmark, unslop and impeccable.

## Limits and privacy

- Postings go to Google's Gemini API on the **free tier**, where Google may use inputs to improve its models and human reviewers may read them. Don't paste anything confidential.
- Logs keep only a posting's length and hash, never its text.
- The backup model has been unavailable in every recorded attempt; when Flash-Lite is busy the app shows a polite "busy" message.
- No accounts and no database of postings: the only stored data is the 7-day answer cache and the rate-limit counters (visitor IPs hashed).

Third-party credits: [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
