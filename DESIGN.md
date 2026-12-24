# JobDecoder design system

How JobDecoder looks and behaves, so every change (by a person or an AI coding tool) stays consistent.
The structure and materials come from Hallmark's **Coral** theme (MIT, see `THIRD_PARTY_NOTICES.md`);
the palette was changed on request to **burgundy and off-white**.

## Character

Paperwork on a desk. The page is an off-white desk lit from the left; the things you work with are
sheets of cotton stock lying on it. The front page shows a rough posting and the clean sheet it turns
into. On the decoder, the result is one sheet.

Two modes, light and dark, chosen with the three-icon switch at the top right: light (the default),
dark, or system (follows the device and changes with it). The choice is remembered in `localStorage` ("mode"). Dark is re-derived from the light tokens, never inverted: same burgundy hue,
sheets lighter than the desk, hairline edges instead of drop shadows, light paper grain.

## Colour

All colours come from tokens in `app/tokens.css`; never write a colour literal in a component.
Dark values live in the `[data-mode="dark"]` block of the same file.

| Token | Used for |
|---|---|
| `desk` | page background (with the felt texture and a soft daylight gradient) |
| `cotton` | sheets, buttons, the paste field |
| `ink`, `ink-2` | text and headings; `ink-2` for the summary |
| `muted` | hints, labels, secondary text |
| `rule`, `rule-2` | hairlines between rows; chip borders |
| `paper-2`, `paper-3` | chip fill; placeholder bars and disabled buttons |
| `board`, `board-type` | the primary button (burgundy, off-white type) |
| `accent-2` | burgundy: the red-flag label and icon, the error edge and text, the over-limit counter |
| `focus` | the focus ring |

## Type

| Role | Font | Notes |
|---|---|---|
| Everything | General Sans 400 to 600 | headings tight (`--tracking-display`, -0.03em) |
| Numbers that are data (character count, model line, landing-card figures) | Geist Mono 400 | `font-outlier` |

Labels are sentence case, `font-medium text-muted`. No uppercase labels, no letter-spaced eyebrows.

## Materials

- `.desk`: the page background.
- `.stock`: a sheet of cotton: lit from the left, a thin edge and a soft cast shadow to the right.
- `.btn`: a letterpress card button, 48px tall, never a pill. `.btn--primary` is the ink board.
  One primary per screen area. Hover lifts by 1px, press sinks by 1px; disabled changes fill, ink and
  cursor, not just opacity.
- `.btn--quiet`: unfilled, hairline edge. Any button that sits beside the primary. One filled primary per screen.
- `.composer`: the paste box as one sheet of stock (after the code windows and composers in the
  Resend and Vercel systems): the writing area, its edge drawn in muted at 3:1, and a toolbar with Try an example and Decode (Cmd/Ctrl Enter
  also decodes, not shown on screen). Ink focus ring on the whole sheet; burgundy edge on an input
  problem.
- `.field`: the old paste box (kept for reference, no longer used on /decode). Cotton, 6px radius, muted hairline, ink focus ring (burgundy is kept for problems:
  the error border, red flags, the over-limit counter).
- `.textlink`: Cancel and Try again. Underlined, burgundy underline on hover, 44px tall hit area.

- **Red flags:** the row before Summary. The label is burgundy with a drawn pennant icon (`FlagIcon`,
  1.5 stroke) and the count ("1 red flag"); the quote is set a step larger, and the line under it reads
  "Why it matters: …". No side bar, no highlight. The front-page sample uses the same icon.

## Layout

- Both pages: wordmark on the left, the theme switch on the right: three 36px icon buttons (sun, moon,
  monitor; 1.5 stroke) in one hairline group, the chosen one raised like a small card (`.theme-switch`).
- Front-page headline: one sentence per line ("Read the posting." / "Keep the facts.").
- Decoder: no visible heading; the paste box's label is the instruction line, set at lead size.
- Front page hero: headline and one sentence on the left, two tilted sheets on the right (stacked below on phones).
- Decoder: posting form on the left, result sheet on the right (laptops); one column on phones and
  tablets. The result sheet only appears once there is text or a result; before the first decode the
  preview sheet is laptop-only.
- Problems with the pasted text (empty, too short, a link) show under the paste box in burgundy, with the
  box's border in burgundy; problems with the decoder itself (busy, failed) show in the result sheet.
- The character count appears only past 80% of the limit.
- The loading sheet has the result's own shape (title, company, tags, rows), so nothing jumps.
- No horizontal scrolling at any width (`overflow-x: clip` on the page).

## Writing

- Typographic quotes, apostrophes and ellipses in UI text (’ “ ” …), never straight quotes or "...".
- No middle dots or dashes as joiners in UI text; use commas, "to" and full sentences
  ("1 to 3 years", "Analyzed with X in 2.3s", "Not mentioned in the posting: a, b.").
- Error messages are friendly, with one exclamation mark, and no emoji.
- The example posting uses a fictional company.

## Motion

Transitions come from transitions.dev (free tier, adapted to our tokens in `app/transitions.css`).

| Where | Transition | What it does |
|---|---|---|
| Front-page headline, line, button; decoder headline | Texts reveal | rise 12px out of a 3px blur, 40ms apart |
| Front-page sheets | Hallmark `.settle` | settle onto the desk once, with `--tilt` |
| Loading line | Thinking states | shimmers while it holds; at 5s and 12s the old line leaves upward and the new one rises in |
| Placeholder sheet | shimmer bars | while decoding |
| Result | Skeleton reveal | fades in out of a 2px blur; rows then rise in order (`.rise`) |
| Input problem (empty, too short...) | Error state shake | paste box shakes once and gets a burgundy border; typing clears it |
| Theme switch | View Transitions | the page cross-fades softly between light and dark |
| Buttons | Button press and hover | hover in 120ms, out 200ms, press dips to 97% |

All of it is switched off under `prefers-reduced-motion`. Animations that hold a final transform sit
on a wrapper, never on a button with its own hover movement.

## Checks

Run Hallmark's lint on UI changes:

```
node <hallmark>/scripts/sloplint.mjs app --genre modern-minimal --scope app
```
