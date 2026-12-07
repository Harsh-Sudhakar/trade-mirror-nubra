// Advisory language the product must never produce. Describing the past ("you bought") is allowed.
const PATTERNS: RegExp[] = [
  /\byou should\b/i,
  /\b(we )?recommend(ed|s)?\b/i,
  /\b(buy|sell) (now|this|these)\b/i,
  /(^|[.!?]\s+)(buy|sell|short)\b/i, // imperative at the start of a sentence
  /\b(target|price target|stop[- ]loss at)\b/i,
  /\bwill (rise|fall|go up|go down|recover|bounce)\b/i,
  /\b(best|safest) (stock|option|strike|trade)s?\b/i,
  /\bguarantee(d)?\b/i,
]

export function advisoryMatches(text: string): string[] {
  return PATTERNS.filter((re) => re.test(text)).map((re) => re.source)
}

// Blaming or harsh words. The review describes what happened; it never judges the trader.
const HARSH: RegExp[] = [
  /\bmistakes?\b/i,
  /\b(bad|poor|terrible|awful)\b/i,
  /\b(careless|reckless|foolish|stupid|lazy|irresponsible|undisciplined)\b/i,
  /\b(failed|failure|fault)\b/i,
  /\bshould(n't| not)? have\b/i,
  /\bgambl(e|ed|er|ing)\b/i,
  /\bblame\b/i,
]

export function harshMatches(text: string): string[] {
  return HARSH.filter((re) => re.test(text)).map((re) => re.source)
}
