# Decision log

How the project got from a four-problem brief to the final submission, including the turns that didn't work.

## 1. Choosing the problem

The brief offered four problems: an options strategy explainer (#1), a position risk assistant (#2), a post-trade review (#3) and a first F&O trade flow (#4).

| Step | What happened | Decision |
|---|---|---|
| Read the brief for traps | Each problem hides a constraint: "without another dashboard" (#2), "two or three habits" (#3), "not a tutorial" (#4) | Treat those as design rules |
| First scoring | Scored on pain, user fit, business lever, ease of building and ease of testing. #3 came out ahead | Leaning #3 |
| Competition lens | Against ~200 candidates, #2 looked less crowded and its "not a dashboard" trap was a chance to stand out | Switched to #2 |
| Pressure test | A second review pointed out that bought options carry no margin risk, so #2's core value only reaches option sellers | Back to #3 |
| Evidence | SEBI's FY26 study: 97% of individual traders mainly buy options; 87.7% lost money; 90% of two-year losers lost again | **Committed to #3**, with #2 as the next step |

**Lesson:** the answer kept flipping because each pass weighted a different priority. Dropping "beat other candidates" as a criterion and judging only on users reached and business value settled it.

## 2. Framing

- Traders don't lack information. They can't see the habit, priced in rupees, when it costs them, and nothing stops them at the moment it repeats.
- So the job isn't another report. It's to catch the habit at the one moment it can still be stopped: the order screen.
- Core idea: **insight → rule**. Each habit ends in one opt-in rule.

## 3. Architecture review, before any code

The first design was reviewed adversarially. It found three real problems, all fixed before building:

| Problem | Fix |
|---|---|
| Spread legs were judged one by one, so a hedge leg would be flagged as a bad trade | Legs are grouped by strategy and judged as one position |
| ₹ costs blamed the whole loss on the habit | Only the extra size counts; holding-losers cost is labelled an estimate |
| Exits could be slowed down by a rule | Exits and hedges skip every rule |

Also adopted: 5 occurrences and ₹1,000 minimum before a habit is shown; near-threshold tests; a held-out trader; a clean trader and a spread trader who must get zero habits.

## 4. Building and testing

| Moment | What happened | What changed |
|---|---|---|
| First test run | 28 of 28 passed first time. That mostly proved my data and detectors agreed, since I wrote both | Added checks against the guide: tone, a hand-calculated habit cost, one-screen fit |
| Fuzz test | Passed first time, so I checked coverage: random trades almost never formed habits; "charges eating small wins" was flagged in 0 of 500 books | Added habit-heavy random books; now flagged in ~90–120 books, every rule still holds |
| Comprehension round | 27 of 27 correct, but surfaced six wording problems | Fixes listed in EVAL_RESULTS.md |

## 5. The UI

| Version | Problem | Fix |
|---|---|---|
| First UI | Everything on one screen; looked like a dashboard | A 5-step story, one idea per screen |
| Trader picker | Looked like a Mac system menu | Custom picker in the app's style |
| Rules | Turning on two rules kept only one | Fixed the state update |
| Impact | The cost was a number, not something you could see | A "with vs without this habit" chart and a one-line result |
| Windows laptops | Screens needed scrolling at 125–150% display scaling | Side-by-side layout on wide screens; every screen fits 640px |
| Trades link | Easy to miss | A clear button; the trades open below it |

## 6. The one-pager

17 earlier versions are in `one-pager-iterations/`, in order. The main turns:

| Attempt | Why it changed |
|---|---|
| Form-like draft | Correct but flat; opened with a definition instead of a person |
| "Apple launch" rewrite | Memorable opening, but hype and over 700 words |
| Amazon-style press release + FAQ | Strong voice, but missed an explicit in-scope list |
| Template sections with the Rahul opening | Chosen: covers everything Nubra's brief asks for |
| Designed one-pager with cards and colours | Looked generic; replaced by a plain editorial layout with one accent colour |
| KPIs woven into each impact point | Made the impact points heavy; moved back out |
| Final | 695 words, one column, SEBI figures verified against the original report |

## 7. Things that are honest limits

- The data is synthetic, and the same person wrote the data and the detectors.
- Thresholds such as "1.5× usual size" and "30 minutes" are assumptions until tested on real trades.
- The comprehension round used AI testers, not real people.
- The business model uses placeholder inputs, not Nubra's numbers.
