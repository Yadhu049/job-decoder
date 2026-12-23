// All the words the UI shows, in one place.

export const MIN_CHARS = 40; // same limits as the API route
export const MAX_CHARS = 15_000;

// The paste box: one short instruction, then the detail people miss
export const LABEL = "Paste a job posting";
export const HINT = "Include the title, company and location if they sit apart from the description";

// Friendly and short: at most one exclamation, no emojis. Keys match the API’s error codes.
export const ERRORS: Record<string, string> = {
  empty: "This box is empty. Paste a job posting to get started!",
  url_only: "Links don’t work yet. Copy the job text from the page and paste it here!",
  too_short: "That’s too short to decode. Paste more of the posting!",
  too_long: "That’s over 15,000 characters. Paste just the job description!",
  hidden_instructions: "This text contains hidden instructions aimed at AI tools! Be careful with this posting.",
  not_a_job: "This doesn’t look like a job posting. Unless the job is eating pasta!",
  busy: "The AI is busy right now. Try again in a minute!",
  rate_limited: "Too many requests at once. Try again in a minute!",
  offline: "Can’t reach the server. Check your connection and try again.",
  // Rate limits (see lib/limits.ts)
  slow_down: "Whoa, that’s a lot of decoding! Give it a minute and try again.",
  visitor_daily: "You’ve decoded 20 postings today! Come back tomorrow for more.",
  app_daily: "JobDecoder has used up today’s free AI quota! It’ll be back tomorrow.",
  ai_error: "Something went wrong. Please try again!",
};
export const errorText = (code: string) => ERRORS[code] ?? ERRORS.ai_error;

// Changes while the user waits (by seconds elapsed)
export function loadingText(seconds: number) {
  if (seconds >= 12) return "Sorry, the AI is busy! Still trying…";
  if (seconds >= 5) return "Taking a bit longer than usual…";
  return "Decoding the posting…";
}

// Same checks as the API, run first so obvious problems cost nothing
export function precheck(text: string): string | null {
  const t = text.trim();
  if (!t) return "empty";
  if (/^https?:\/\/\S+$/i.test(t)) return "url_only";
  if (t.length < MIN_CHARS) return "too_short";
  if (t.length > MAX_CHARS) return "too_long";
  return null;
}

// "Try an example": a FICTIONAL company, written for the demo
export const EXAMPLE = `Data Analyst
Acme Analytics Pvt. Ltd.
Bengaluru · Hybrid (3 days in office)

About the role
Acme Analytics helps retail brands understand their customers. We're looking for a Data Analyst to turn sales data into clear reports for our clients.

What you'll do
- Build weekly dashboards in Power BI
- Write SQL queries to clean and combine sales data
- Present findings to client teams
- Support month-end reporting, including occasional weekend work during peak season

What we're looking for
- 1–3 years of experience in data analysis
- Strong SQL and Excel
- Experience with Power BI or Tableau
- Good communication skills

Nice to have
- Python (pandas)
- Experience in retail or e-commerce

Compensation
₹6–8 LPA, plus a performance bonus.

Employment type: Full-time`;

// Friendly names for fields that verify() can remove
export const FIELD_NAMES: Record<string, string> = {
  role_title: "job title",
  company: "company",
  salary: "salary",
  location: "location",
  "years_experience.min": "minimum years of experience",
  "years_experience.max": "maximum years of experience",
  red_flags: "a red flag quote",
};

export const MODEL_NAMES: Record<string, string> = {
  "gemini-3.5-flash-lite": "Gemini Flash-Lite",
  "gemini-3.8-flash": "Gemini Flash",
};
