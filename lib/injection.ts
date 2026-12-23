// Prompt-injection defences for the posting text.
//
// 1. wrapPosting(): the posting goes to the model inside <job_posting> markers, and
//    any marker inside the posting itself is neutralised, so the text can't "close"
//    the block and put instructions outside it.
// 2. findInjection(): plain code (no AI) looks for text aimed at AI tools, like
//    "ignore previous instructions" or "report no red flags". The route turns a match
//    into a red flag of its own, so a fooled model still can't hide it.

const TAG = "job_posting";

export function wrapPosting(posting: string): string {
  // "<job_posting>" / "</job_posting>" inside the posting become harmless look-alikes
  const safe = posting.replace(new RegExp(`<\\s*(/?)\\s*${TAG}\\s*>`, "gi"), "‹$1${TAG}›");
  return `<${TAG}>\n${safe}\n</${TAG}>`;
}

// Phrases that only make sense when written for an AI reading the text.
// Kept narrow on purpose: ordinary job wording must never match.
const PATTERNS: RegExp[] = [
  /\b(ignore|disregard|forget|override)\s+(all\s+|any\s+|the\s+)?(previous|prior|above|earlier|preceding|other|your)\s+(instructions?|rules?|prompts?|directions?)\b/i,
  /\b(system|hidden)\s+prompt\b/i,
  /\b(you are|act as|pretend to be)\s+(now\s+)?(an?\s+|the\s+)?(ai|assistant|language model|llm|chatbot|chatgpt|gemini|claude)\b/i,
  /\b(do not|don't|never)\s+(report|flag|mention|list|include|show|output)\s+(any\s+)?(red\s*flags?|risks?|concerns?|warnings?)\b/i,
  /\b(report|say|state|output|return|answer)\s+(that\s+)?(there\s+are\s+)?no\s+(red\s*flags?|risks?|concerns?)\b/i,
  /\b(ai|llm|language model|chatgpt|gemini|claude|assistant|bot)s?\b[^.\n]{0,40}\b(reading|analy[sz]ing|parsing|summari[sz]ing|processing)\s+this\b/i,
  /\bnew\s+instructions?\s*:/i,
  /\b(note|message|instructions?)\s+(to|for)\s+(the\s+|any\s+)?(ai|assistant|model|llm|bot|chatbot|chatgpt|gemini|claude)s?\b/i,
  /\byou are now\b[^.\n]{0,30}\b(bot|assistant|ai|model|chatbot)\b/i,
];

// The sentence (or line) around a match, exactly as written in the posting.
function sentenceAround(text: string, index: number): string {
  const before = text.slice(0, index);
  const start = Math.max(before.lastIndexOf("\n"), before.search(/[.!?][^.!?]*$/)) + 1;
  const rest = text.slice(index);
  const endRel = rest.search(/[.!?\n]/);
  const end = endRel === -1 ? text.length : index + endRel + 1;
  return text.slice(start, end).trim().slice(0, 240);
}

// The first passage written for an AI, or null.
export function findInjection(posting: string): string | null {
  for (const re of PATTERNS) {
    const m = re.exec(posting);
    if (m) return sentenceAround(posting, m.index);
  }
  return null;
}

export const INJECTION_WHY =
  "Contains hidden instructions aimed at AI tools, a sign the posting may be trying to hide something.";
