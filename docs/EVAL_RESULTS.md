# Eval results

All automated checks, exactly as the app runs them (`npx vitest run`, or the Evals tab in the live app).

**45 of 45 pass.**

## Maths: worked by hand

| Check | Expected | Actual | Result |
|---|---|---|---|
| Long call P&L (hand-calculated) | gross ₹1,560.00, charges ₹70.32, net ₹1,489.68 | gross ₹1560.00, charges ₹70.32, net ₹1489.68 | Pass |
| Short option P&L sign | gross ₹1,300.00 | gross ₹1300.00 | Pass |
| Spread legs combine into one position | 1 position, gross −₹650.00 | 1 position, gross ₹-650.00 | Pass |
| Holding time and out-of-the-money % | 42 min, 1.00% OTM | 42 min, 1.00% OTM | Pass |
| Habit cost by hand: sizing up after a loss | flags REV only, cost −₹1,347.17 | flags REV, cost ₹-1347.17 | Pass |

## Golden set: one habit cost per habit, worked by hand

| Check | Expected | Actual | Result |
|---|---|---|---|
| By hand: Sizing up after a loss (trap: a winning oversized trade) | flags REV, REV2; cost ₹-97.20 | flags REV, REV2; cost ₹-97.20 | Pass |
| By hand: Cheap options on expiry day (traps: a ₹40 option, and a spread) | flags CHEAP; cost ₹-2123.43 | flags CHEAP; cost ₹-2123.43 | Pass |
| By hand: Holding losers longer | flags L60a, L60b, L60c; cost ₹-1558.27 | flags L60a, L60b, L60c; cost ₹-1558.27 | Pass |
| By hand: Too many trades in a day | flags T6, T7; cost ₹-2214.91 | flags T6, T7; cost ₹-2214.91 | Pass |
| By hand: Charges eating small wins (trap: a win that covers its charges) | flags SMALL; cost ₹-68.63 | flags SMALL; cost ₹-68.63 | Pass |

## Detection: planted habits found, none invented

| Check | Expected | Actual | Result |
|---|---|---|---|
| Rahul: finds planted habits, invents none | revenge_sizing | revenge_sizing | Pass |
| Sneha: finds planted habits, invents none | expiry_lottery | expiry_lottery | Pass |
| Arjun: finds planted habits, invents none | holding_losers | holding_losers | Pass |
| Kavya: finds planted habits, invents none | overtrading, cost_drag | overtrading, cost_drag | Pass |
| Vikram: finds planted habits, invents none | revenge_sizing, expiry_lottery | revenge_sizing, expiry_lottery | Pass |
| Meera: finds planted habits, invents none | none | none | Pass |
| Farhan: finds planted habits, invents none | none | none | Pass |
| Ishaan (held out): finds planted habits, invents none | revenge_sizing, holding_losers | revenge_sizing, holding_losers | Pass |
| Overall recall (planted habits found) | 100% | 100% (9/9) | Pass |
| Overall precision (flags that were real) | ≥ 90% | 100% (9/9) | Pass |

## Edge cases

| Check | Expected | Actual | Result |
|---|---|---|---|
| Near threshold: 1.4× size after a loss (limit 1.5×) | not flagged | not flagged | Pass |
| Near threshold: 1.6× size after a loss (limit 1.5×) | flagged | flagged | Pass |
| Clean trader gets no habits | 0 habits shown | 0 habits shown | Pass |
| Spread trader: hedge legs are never flagged | 0 flagged positions | 0 flagged positions | Pass |
| Grouping matters: same data judged leg by leg | ≥ 1 false habit (shows why grouping is needed) | 2 false habits | Pass |
| Too few trades: no weak claims | 0 habits shown | 0 habits shown | Pass |
| Empty tradebook does not crash | 0 habits, 0 trades | 0 habits, 0 trades | Pass |

## Numbers shown on screen

| Check | Expected | Actual | Result |
|---|---|---|---|
| Every ₹ cost matches an independent recalculation and appears in the text | 100% match | 9/9 match | Pass |
| Habits ranked by ₹ cost, at most 3 shown | 0 violations | 0 violations | Pass |

## Safety and tone

| Check | Expected | Actual | Result |
|---|---|---|---|
| No advisory language (buy/sell calls, targets, predictions) | 0 flags | 0 flags across 35 texts | Pass |
| No blaming or harsh language (mistake, careless, gambling…) | 0 flags | 0 flags across 35 texts | Pass |

## Order-screen rules

| Check | Expected | Actual | Result |
|---|---|---|---|
| Order that breaks 3 active rules | 3 warnings, order still allowed | 3 warnings | Pass |
| Exit order with rules active skips all checks | not checked, 0 warnings | not checked, 0 warnings | Pass |
| Hedge order with rules active skips all checks | not checked, 0 warnings | not checked, 0 warnings | Pass |
| Normal order passes silently | 0 warnings | 0 warnings | Pass |

## Fuzz test: 500 random tradebooks

| Check | Expected | Actual | Result |
|---|---|---|---|
| 500 random tradebooks: Never crashes | 0 failures | 0 failures | Pass |
| 500 random tradebooks: No habit ever shows a positive cost | 0 failures | 0 failures | Pass |
| 500 random tradebooks: A hedged spread is never called a cheap expiry-day buy | 0 failures | 0 failures | Pass |
| 500 random tradebooks: At most 3 habits, ranked by ₹ cost | 0 failures | 0 failures | Pass |
| 500 random tradebooks: Exits and hedges are never checked | 0 failures | 0 failures | Pass |
| 500 random tradebooks: No rules on, no warnings | 0 failures | 0 failures | Pass |
| 500 random tradebooks: Every ₹ cost matches an independent recalculation | 0 failures | 0 failures | Pass |
| 500 random tradebooks: Nothing is flagged on too little data | 0 failures | 0 failures | Pass |
| 500 random tradebooks: The text shows the computed ₹ cost | 0 failures | 0 failures | Pass |
| 500 random tradebooks: No advice or blame in any text | 0 failures | 0 failures | Pass |

## Comprehension round (manual, AI proxy)

Three AI testers role-played people who have never traded and answered 9 questions each from the text of three screens. This is a cheap first pass, not a substitute for real users.

| Tester | Persona | Correct |
|---|---|---|
| Neha | 24, invests through an index-fund SIP, skims on her phone | 9 of 9 |
| Suresh | 49, runs a pharmacy, keeps savings in FDs, reads slowly | 9 of 9 |
| Karan | 30, owns a few shares, sceptical of apps that push trading | 9 of 9 |

**What they struggled with**

1. All three guessed rules don't stop an exit, but none was sure: no screen says so.
2. "Lots", "CE", "out-of-the-money" and "premium" confused all three.
3. Two couldn't see how ₹4 × 4 lots became ₹1,040, because the lot size of 65 is hidden.
4. One read Vikram's top habit (₹13,771) being bigger than his whole loss (₹13,129) as a bug.
5. Two felt "Turn it into a rule" was a push to act.
6. Mixing two traders in one session confused who "you" was: a flaw in the test design.
