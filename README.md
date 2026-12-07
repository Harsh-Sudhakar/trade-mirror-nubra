# Trade Mirror

**See the one habit that's costing you money, and stop it next time.**

A product case for Nubra (Problem #3, post-trade review): a monthly review that finds the habits costing an option trader the most money, prices each in rupees, and turns each into a rule that warns at the order screen.

**Live app:** https://trade-mirror-nine.vercel.app · **Submission:** [Trade_Mirror_Submission.pdf](Trade_Mirror_Submission.pdf)

## The problem

According to SEBI's FY26 study, 87.7% of individual F&O traders lost money, and 90% of those who had lost in each of the two previous years lost again. Losses repeat because habits repeat, yet almost nobody reviews their own trades.

Example: Rahul's last trade loses money. Ten minutes later he buys again at twice his usual size. He did this 9 times in October, and the extra size alone cost him ₹13,324, almost half his loss.

## What it does

1. **See it.** Reads the month automatically; no journal or upload.
2. **Price it.** Up to three habits, each in rupees, with a chart of the month with and without the habit, and the trades behind it.
3. **Stop it.** One switch turns a habit into a rule. At the order screen it asks "This breaks the rule you set. Continue anyway?" It never blocks, and exits are never checked.

## What's in this repo

| Path | What it is |
|---|---|
| [`Trade_Mirror_Submission.pdf`](Trade_Mirror_Submission.pdf) | The 4-page submission: one-pager, prompts, evals, app link |
| [`trade-mirror-app/`](trade-mirror-app/) | **The app's full source code** (React, TypeScript, Vite) |
| [`trade-mirror-app/src/engine/`](trade-mirror-app/src/engine/) | Habit detectors, ₹ maths and order-screen rules |
| [`trade-mirror-app/src/evals/`](trade-mirror-app/src/evals/) | All 45 automated checks |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | How the app works |
| [`docs/DECISION_LOG.md`](docs/DECISION_LOG.md) | How the problem was chosen and every major turn, including what didn't work |
| [`docs/EVAL_RESULTS.md`](docs/EVAL_RESULTS.md) | Every check with expected and actual results, plus the comprehension round |
| [`docs/one-pager-iterations/`](docs/one-pager-iterations/) | All 17 earlier versions of the submission, in order |
| [`docs/early-text-draft.md`](docs/early-text-draft.md) | An early plain-text draft of the one-pager |
| [`onepager-source/`](onepager-source/) | The HTML the submission PDF is made from |
| [`INTERVIEW_GUIDE.md`](INTERVIEW_GUIDE.md) | How to explain the project, with likely questions |

## Run it

```bash
cd trade-mirror-app
npm install
npm run dev
```

Run the 45 checks with `npx vitest run`.

## Testing at a glance

- **8 sample traders** with 9 habits planted on purpose: all found, none invented, including one trader kept aside until the end.
- **Golden set:** one habit cost per habit worked out by hand, with traps; 5 of 5 match to the paisa.
- **Fuzz test:** 500 random tradebooks against 10 rules that must always hold; no failures.
- **Comprehension round:** three AI testers who have never traded; 27 of 27 answers correct, six wording fixes found.

## Honest limits

The data is synthetic; thresholds are assumptions until tested on real trades; the comprehension testers were AI, not people; and the business model uses placeholder inputs.
