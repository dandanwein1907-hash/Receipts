/**
 * PII redaction applied to every excerpt before it leaves the browser.
 * Conservative on purpose: a false positive costs a joke, a false negative
 * leaks someone's number.
 */
const RULES: Array<[RegExp, string]> = [
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]"],
  // card-like: 13–19 digits with optional spaces/dashes
  [/\b(?:\d[ -]?){13,19}\b/g, "[number]"],
  // phone numbers: +country, parens, separators; 8+ digits total
  [/(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?)?\d{2,4}[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/g, "[phone]"],
  // IBAN-ish
  [/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}\b/g, "[iban]"],
  // street addresses: "123 Main Street", "12 Rue de X"
  [/\b\d{1,5}\s+(?:[A-Z][a-z]+\s){0,3}(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Way|Place|Pl)\b\.?/g, "[address]"],
  // things that look like passwords being shared
  [/\b(pass(?:word)?|pwd|pin|code)\s*(?:is|:|=)\s*\S+/gi, "$1: [redacted]"],
];

export function redact(text: string): string {
  let out = text;
  for (const [re, rep] of RULES) out = out.replace(re, rep);
  return out;
}
