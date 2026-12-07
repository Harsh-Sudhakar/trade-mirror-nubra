# Trade Mirror: see the one habit that's costing you money, and stop it next time
Problem #3, Post-trade review · Live: https://trade-mirror-nine.vercel.app

## Tuesday, 1:40 pm. Expiry day.
Rahul's last trade just lost money. Ten minutes later he buys again, at twice his usual size. He did this 9 times in October. The extra size alone cost him ₹13,324, almost half of his ₹28,201 loss. He never sees it coming.

## Problem statement
Active option buyers struggle to stop repeating costly habits because the habits are invisible in a wall of trades, and almost nobody reviews their own trades.
This matters because losses repeat. In FY26, 87.7% of individual F&O traders lost money, and 90% of those who had lost in each of the two previous years lost again.¹ Losses repeat because habits repeat.

## Why Nubra should solve it
- User impact: one change instead of a new strategy. In the sample month, cutting Vikram's 12 cheap expiry-day buys would have turned a ₹13,129 loss into a ₹642 gain.
- Business impact: a broker earns over a trader's lifetime, and traders tend to quit after a blow-up. An illustrative model, with placeholder inputs:
    - 10,000 active traders paying ₹1,500 brokerage a month
    - cutting monthly churn from 8% to 7% stretches average lifetime from 12.5 to 14.3 months
    - that's about ₹2,700 more per trader, or ₹2.7 crore
The trade-off: some traders will trade a little less.
- Why Nubra is well placed: it already holds every trader's full tradebook, which no outside app has without an export.

## Scope
In scope:
- A monthly review that finds the costliest habits automatically, with no journal
- At most three habits, each priced in rupees, with the trades behind it
- One opt-in rule per habit, checked at the order screen
Out of scope (and why):
- Stock or trade recommendations: that would be investment advice.
- Charts and dashboards: three insights beat fifteen charts.
- Comparing traders with each other: privacy.
- Blocking orders: the trader stays in control, and exits are never interrupted.

## Solution space
Options I considered:
1. A dashboard, which gives information without a decision.
2. A chat assistant over your trades, which needs the trader to know what to ask.
3. A review that ends in a rule.
What I built: option 3, in three steps.
- See it. Your trades are read for you every month.
- Price it. Each habit is shown in rupees, never percentages, with the exact trades behind it.
- Stop it. One switch turns a habit into a personal rule. Next time, at the order screen, it asks: "This breaks the rule you set. Continue anyway?"
Why this over the others: it takes no effort from the trader, every rupee is calculated from their own trades rather than estimated, and it's the only option that changes behaviour at the moment it matters.

## How I tested it
Ship bar, set before testing:
- every planted habit found
- no habits invented
- every rupee figure recalculated independently, one of them by hand
- no advice or blaming language
Results: 30 of 30 checks passed across eight sample traders. They include a clean one, a spread trader, and one kept aside until the final run. Details are in the Evals document.
Key fix: judging the two legs of a spread separately invented false habits, so they're now treated as one position. Turning on two rules kept only one, and that's fixed too.

## How we'd know it worked
- North Star: how often traders repeat their costliest habit, month over month.
- Input: when a rule warns a trader, how often they change or cancel the order.
- Guardrail: trading volume per active trader falls no more than 5%.
These are hypotheses, not promises.

## What I'd do next
1. Interview five option traders and run the review on real tradebooks.
2. Test against a 10% holdout for eight weeks, using the three measures above.
3. Extend to live position-risk alerts for option sellers (Problem #2). SEBI finds 97% of individual traders are mainly option buyers, so I started with them. Sellers are few, but they lose far more when they lose.¹ The review learns who you are as a trader; the live alert catches you in the moment.

¹ SEBI, Department of Economic and Policy Analysis, "Trading Behaviour of Individual Traders in the Equity Derivatives Segment (FY25–FY26)", August 2026: Executive Summary; Table 3; Section 5.14, Table 14. sebi.gov.in
