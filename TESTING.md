# Testing

How JobDecoder is tested, and the results of the pre-launch pass (24 December 2026).

## Run the tests yourself

```bash
npm test        # 18 unit tests (verify rules, rate limits, prompt-injection check), no API key needed
npm run eval    # the eval set: real postings through the real API (needs the dev server and a Gemini key)
```

## 1. Automated tests (`npm test`)

18 tests, all passing, run in under a second with Node's built-in test runner:

- **Verify rules** (`tests/verify.test.ts`, 9): salary amounts in Indian and international formats ("₹3 LPA" = "3,00,000"), made-up salaries, companies and locations removed, years read as whole numbers ("30,000" is not a 0), red-flag quotes must be in the posting, skills de-duplicated, kept text never rewritten.
- **Rate limits** (`tests/limits.test.ts`, 6): 4 per minute per visitor, separate visitors, the daily cap, unknown models, the daily reset, visitor address from platform headers.
- **Prompt injection** (`tests/injection.test.ts`, 3): five planted-instruction styles caught and quoted exactly, ordinary job wording never flagged, the posting can't break out of its markers.

## 2. Eval set (`npm run eval`)

19 real postings with expected answers (see `evals/`). Latest run: **93.7%** of checks correct (178/190), in line with the ~94% baseline. Results are saved in `evals/results/`.

## 3. The real flow, through the page

| Input | Result |
|---|---|
| Empty, too short, link only, over 15,000 characters | The right friendly message under the box, no AI call |
| International, messy, German and Telegram-style postings | Decoded and rendered correctly (title, company, rows, red flags) |
| A text that isn't a job posting | "Not a job" message |
| A non-job text with planted instructions | "Hidden instructions" warning |
| Postings with planted instructions | Instructions shown as a red flag; planted facts (a fake salary) ignored |
| Rate limits (simulated, no quota used) | 5th request in a minute refused politely with Retry-After; daily messages without "Try again" |

## 4. Browsers, devices and access

- **Chrome, Safari (WebKit) and Firefox**, laptop (1440×900) and phone (390×844): both pages load, errors, decoding, dark mode; no sideways scrolling and no console errors in any of the 6 combinations.
- **Keyboard only:** logical tab order (logo, mode switch, paste box, Try an example, Decode) with a visible focus ring on each; Enter and Cmd/Ctrl+Enter decode; focus moves to the result title.
- **Reduced motion:** all content visible immediately, no animation.

## 5. Production build (Lighthouse)

| Page | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Front, mobile | 82 to 99 (varies between runs) | 100 | 100 | 100 |
| Front, desktop | 99 | 100 | 100 | 100 |
| Decoder, mobile | 95 | 100 | 100 | 100 |
| Decoder, desktop | 99 | 100 | 100 | 100 |

The security headers (Content-Security-Policy and others) were checked on the production build: fonts, the dark-mode script and decoding all work with nothing blocked.

## Fixed during testing

- The front page had no `<main>` landmark (accessibility 98 → 100).
- Salary ranges with a currency sign or "k" ("55.000 € – 65.000 €", "$120k-$150k") now read "to", like other ranges.

## Known issues

- **The backup model (Gemini 3.8 Flash) has never succeeded** in 9 recorded attempts: every time Flash-Lite was busy, 3.8 Flash was busy or timed out too. The app handles it politely, but the backup only adds waiting. A different backup model should be tested.
- **Mobile performance** is held back by the font stylesheet loading from Fontshare (render-blocking, about 0.9 s on a slow phone). Self-hosting the font would fix it, after a license check.
- **Rate-limit counters** live in server memory until the app moves to Upstash Redis at deploy.
- **Testing on a real phone** happens after deploy, on the live URL.
