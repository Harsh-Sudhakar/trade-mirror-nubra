# Trade Mirror: interview guide

How to explain this project, the decisions behind it, and the questions you'll likely get.

Live app: https://trade-mirror-nine.vercel.app

---

## 1. The 30-second pitch

> I picked Problem #3, post-trade review. SEBI's FY26 study shows 87.7% of individual F&O traders lose money, and 90% of those who lost two years running lost again. Losses repeat because habits repeat, but almost nobody reviews their own trades.
>
> So I built Trade Mirror. It reads a trader's month automatically, finds the one or two habits costing them the most, prices each in rupees, and turns each into a personal rule. Next time, at the order screen, the rule asks "This breaks the rule you set. Continue anyway?" It never blocks.
>
> For Nubra, the case is lifetime value: traders quit after blow-ups, so helping them lose less keeps them trading longer.

## 2. The story in one example

Rahul's last trade loses money. Ten minutes later he buys again at twice his usual size. He did this 9 times in October, and the extra size alone cost him ₹13,324, almost half his ₹28,201 loss.

Use the app to show it: open the link, pick Rahul, click through. The chart shows his month as it happened against the same month at his usual size, and the gap between the lines is the habit's cost.

Vikram is the strongest example of user impact: without his 12 cheap expiry-day buys, his month would have ended about ₹643 up instead of ₹13,129 down.

## 3. How I chose the problem

1. **Read the brief for traps:** "without another dashboard" (#2), "not a tutorial" (#4), "two or three habits" (#3).
2. **Scored all four** on reach, severity, frequency, user fit, business lever and testability.
3. **Pressure-tested the choice.** #2 (position risk) was attractive, but a bought option has no margin risk, and SEBI's report shows 97% of individual traders are mainly option buyers. So most traders lose through behaviour, not margin. That made #3 the problem most users actually have.
4. **#2 is the next step, not a rival.** The order-screen rule is already a position-risk alert in miniature: silent by default, one action, never blocking.

## 4. What I built

| Step | What the trader sees |
|---|---|
| Your month | One headline with a rupee figure, three numbers, and one thing they do well |
| The habit | The cost in ₹, one plain sentence, a "with vs without this habit" chart, and a button to see the trades |
| Your rule | One switch turns the habit into a rule |
| Try it | A broker-style order window; an order that breaks the rule gets a warning, an exit goes straight through |
| Summary | The whole review on one screen |

**Five habits it detects:** sizing up after a loss, cheap options on expiry day, holding losers too long, too many trades in a day, and charges eating small wins. At most three are shown, ranked by ₹ cost.

## 5. Key decisions, and why

| Decision | Why |
|---|---|
| **Code computes every number, never an AI** | In a money product, one wrong number destroys trust. An LLM can invent figures. |
| **₹, never percentages** | "₹13,324" lands; "34% win rate" doesn't. |
| **At most three habits** | Three insights beat fifteen charts; the brief said "two or three habits". |
| **Rules warn, never block** | The trader stays in control, and it stays on the right side of the advice line. |
| **Exits are never checked** | A rule that slows down an exit makes the trader less safe. |
| **A hedged spread is judged as one trade** | Judging legs separately invented false habits; my evals proved it. |
| **Only the extra size counts as the habit's cost** | Blaming the whole loss would overstate it. |
| **Not enough data means no claim** | A habit needs 5 cases and ₹1,000 before it's shown, so chance patterns aren't flagged. |

**Deliberately out of scope:** recommendations (that would be investment advice), dashboards, comparing traders (privacy), blocking orders.

## 6. Why Nubra should build it

- **User impact:** see the habit in rupees, change one behaviour instead of a whole strategy, get help at the moment it matters, with no journal.
- **Trust:** it never advises, blames or blocks an exit. A broker that helps clients lose less earns trust a cheaper broker can't buy.
- **Business impact (illustrative model, placeholder inputs):** 10,000 traders paying ₹1,500 a month in brokerage; cutting monthly churn from 8% to 7% stretches average lifetime from 12.5 to 14.3 months, about ₹2,700 more per trader, or ₹2.7 crore.
- **Why Nubra is well placed:** it already holds every trader's full tradebook and owns the order screen. No outside app has both.
- **The honest trade-off:** some traders will trade a little less. That's why trading volume per active trader is a guardrail.

## 7. How I tested it (45 checks, all pass)

1. **Planted habits:** 8 made-up traders with 9 habits planted on purpose, so the right answers were known in advance. All 9 found, none invented. One trader was kept aside until the very end.
2. **Golden set:** one habit cost per habit worked out by hand, including traps (an oversized trade that wins, a hedged spread, a win that covers its charges). 5 of 5 match to the paisa.
3. **Fuzz test:** 500 random tradebooks with a fixed seed, checked against 10 rules that must always hold. No failures.
4. **Comprehension round:** three AI testers role-playing people who have never traded. 27 of 27 answers correct. Clearly a proxy, not real users.

**Best story to tell, because it shows judgement:** the fuzz test passed first time, so I checked whether it was too easy. It was: random trades almost never formed habits, so some code paths were never tested. I added habit-heavy random books, and every rule still held. A passing test needs a coverage check, or it can pass by testing nothing.

**What the comprehension round found:** nobody was sure exits are never checked (no screen says so), jargon like "lots" and "CE" confused everyone, and one tester read Vikram's habit costing more than his whole loss as a bug. Each has a fix listed.

## 8. How I'd measure success

- **North Star:** how often traders repeat their costliest habit, month over month.
- **Input:** when a rule warns a trader, how often they change or cancel the order.
- **Guardrail:** trading volume per active trader falls no more than 5%.
- **Business:** 90-day retention and lifetime brokerage, against a 10% holdout.

These are hypotheses to test, not promises.

## 9. Questions you'll likely get

**"Won't this make people trade less? Brokers earn per trade."**
A little, possibly. But a trader who blows up and quits earns ₹0. The goal is lifetime brokerage, not this month's. Volume per trader is a guardrail so the cost is visible.

**"Isn't this investment advice?"**
No. It describes past behaviour only ("you did X, it cost Y"). Rules are set by the trader and only warn. It never says buy, sell or a target, and an automated check scans every message for that language.

**"Your data is synthetic. How do you know it works?"**
I'm upfront about that. The planted habits prove the detectors find what's there, the unseen trader and 500 random books guard against tuning to my own data, and the next step is real tradebooks and real traders.

**"Why not just build a dashboard?"**
A dashboard gives information without a decision, and most traders don't open them. The brief also ruled it out for #2. Mine ends in one action.

**"Why not use an AI chat?"**
The trader has to know what to ask, and it can invent numbers. Here code computes, and the words only describe.

**"Why ₹2.7 crore? Where do those numbers come from?"**
They're placeholder inputs to show the shape of the model. With Nubra's real numbers, the same formula gives the real answer. The point is that even a one-point churn drop is worth a lot.

**"What would you do differently with more time?"**
Interview real option traders, run it on real tradebooks, fix the comprehension-round findings (show "closing a trade is never checked", lead with rupees instead of lots), and run a holdout test.

**"Why is the habit cost bigger than Vikram's whole loss?"**
His other trades made money overall. The habit wiped that out and more. That's exactly why it's the most motivating line: "without this habit, your month would have ended ₹643 up".

**"How did you use AI to build this?"**
As a pair: I framed the problem, set the constraints and the ship bar, and reviewed the output. Every number is computed by code and checked by tests, and I had the design reviewed adversarially before building. One review caught three real bugs: spread legs, overstated costs and unprotected exits.

## 10. Be honest about these

- The data is synthetic, and I wrote both the data and the detectors.
- Limits like "1.5× usual size" and "30 minutes" are assumptions until tested on real trades.
- The lot size of 65 and the charges model are illustrative.
- The comprehension round used AI testers, not real people.
- The business model uses placeholder inputs, not Nubra's numbers.

---

## What's in this folder

| Item | What it is |
|---|---|
| `Trade_Mirror_Submission.pdf` | The 4-page submission: one-pager, prompts, evals, app link |
| `INTERVIEW_GUIDE.md` | This guide |
| `Nubra_Product_Assignment.pdf` | The original brief (local copy only, not in the GitHub repo) |
| `onepager-source/` | The HTML the PDF is made from, and the screenshot |
| `trade-mirror-app/` | The app's full source code (see its README) |
