// All the words the UI shows, in one place.

export const MIN_CHARS = 40; // same limits as the API route
export const MAX_CHARS = 15_000;

export const HINT = "Paste the job description (and the title, company and location, if they're separate).";

// Cute, exclamatory, no emojis. Keys match the API's error codes.
export const ERRORS: Record<string, string> = {
  empty: "Hey there! This box is empty! Paste a job posting and let's decode it together!",
  url_only: "Ooh, a link! We can't open links just yet. Copy the job text from the page and paste it here!",
  too_short: "That's a tiny one! Paste a bit more of the posting so there's something to decode!",
  too_long: "Whoa, that's a lot of text! Paste just the job description (under 15,000 characters)!",
  not_a_job: "Hmm, that doesn't look like a job posting! Unless the job is eating pasta. Try pasting a job description!",
  busy: "The AI is swamped right now! Give it a minute and try again!",
  rate_limited: "Too many requests at once! Take a short breather and try again in a minute!",
  offline: "Can't reach the server! Check your connection and try again!",
  ai_error: "Oops! Something went a little sideways! Please try again!",
};
export const errorText = (code: string) => ERRORS[code] ?? ERRORS.ai_error;

// Changes while the user waits (by seconds elapsed)
export function loadingText(seconds: number) {
  if (seconds >= 12) return "Sorry, the AI is busy! Still trying...";
  if (seconds >= 5) return "Taking a bit longer than usual...";
  return "Decoding the posting...";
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
