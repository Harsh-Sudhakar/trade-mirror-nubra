import { useMemo, useState, type ReactNode } from 'react'
import { DATA_MONTH, type Persona } from '../data/personas'
import { HABIT_NAMES } from '../engine/narrate'
import type { Review } from '../engine/review'
import { describeRule, suggestRule, type Rule } from '../engine/rules'
import type { HabitId } from '../engine/types'
import { formatInr } from '../engine/util'
import { CountUp } from './CountUp'
import { OrderModal } from './OrderModal'
import { RuleRow } from './RuleRow'
import type { ActiveRules } from './storage'
import { ImpactChart, impactSentence } from './ImpactChart'
import { TradesButton } from './TradesButton'

type Step = { kind: 'hook' } | { kind: 'habit'; index: number } | { kind: 'rules' } | { kind: 'try' } | { kind: 'summary' }

interface Props {
  persona: Persona
  review: Review
  rules: ActiveRules
  onRule: (id: HabitId, rule: Rule | undefined) => void
  onSwitchTrader: () => void
}

const MONTH = DATA_MONTH.split(' ')[0]

function signedNet(x: number) {
  return (x < 0 ? '−' : '+') + formatInr(x)
}

// One idea per screen: your month → each costly habit → one rule each → the rule at the order ticket → summary.
export function Story({ persona, review, rules, onRule, onSwitchTrader }: Props) {
  const n = review.shown.length
  const steps = useMemo<Step[]>(() => {
    if (!n) return [{ kind: 'hook' }, { kind: 'summary' }]
    const habits: Step[] = review.shown.map((_, index) => ({ kind: 'habit', index }))
    return [{ kind: 'hook' }, ...habits, { kind: 'rules' }, { kind: 'try' }, { kind: 'summary' }]
  }, [review, n])
  const [at, setAt] = useState(0)
  const step = steps[at]
  const activeRules = review.shown.map((s) => rules[s.habit.habitId]).filter((r): r is Rule => !!r)

  const go = (k: number) => {
    setAt(Math.max(0, Math.min(steps.length - 1, k)))
    window.scrollTo({ top: 0 })
  }

  const label = (s: Step) =>
    s.kind === 'hook'
      ? 'Your month'
      : s.kind === 'habit'
        ? n > 1
          ? `Habit ${s.index + 1}`
          : 'The habit'
        : s.kind === 'rules'
          ? 'Your rule'
          : s.kind === 'try'
            ? 'Try it'
            : 'Summary'

  const nextLabel =
    step.kind === 'hook'
      ? n
        ? 'Show me'
        : 'See summary'
      : step.kind === 'habit'
        ? step.index < n - 1
          ? 'Next habit'
          : 'Turn it into a rule'
        : step.kind === 'rules'
          ? 'See it in action'
          : step.kind === 'try'
            ? 'See my summary'
            : 'Start again'

  const stats = (
    <div className="stat-row">
      <div className="stat">
        <span>Trades</span>
        <strong>{review.totals.trades}</strong>
      </div>
      <div className="stat">
        <span>Net after charges</span>
        <strong className={review.totals.net < 0 ? 'neg' : 'pos'}>{signedNet(review.totals.net)}</strong>
      </div>
      <div className="stat">
        <span>Charges paid</span>
        <strong>{formatInr(review.totals.charges)}</strong>
      </div>
    </div>
  )

  let content: ReactNode
  if (step.kind === 'hook') {
    const top = review.shown[0]?.habit
    content = (
      <>
        <p className="kicker">
          {MONTH} review · {persona.blurb}
        </p>
        <h1 className="headline">
          {!top && (
            <>
              {persona.name}, nothing costly stood out in {MONTH}.
            </>
          )}
          {top && n === 1 && (
            <>
              {persona.name}, one habit cost you <span className="neg">{formatInr(top.costInr)}</span> in {MONTH}.
            </>
          )}
          {top && n > 1 && (
            <>
              {persona.name}, {n} habits cost you money in {MONTH}. The biggest: <span className="neg">{formatInr(top.costInr)}</span>.
            </>
          )}
        </h1>
        <p className="lede">
          {n
            ? `We read all ${review.totals.trades} of your trades so you don't have to. Here's what they say, in under a minute.`
            : "None of the habits we look for cost you enough, often enough, to be worth changing. That's a good month."}
        </p>
        {stats}
        <div className="strength">
          <span aria-hidden="true">✦</span> {review.strengthText}
        </div>
      </>
    )
  } else if (step.kind === 'habit') {
    const { habit, text } = review.shown[step.index]
    const flagged = review.positions.filter((p) => habit.flaggedIds.includes(p.id))
    content = (
      <div className="split">
        <div>
          <p className="kicker">
            Habit {step.index + 1} of {n}
          </p>
          <h2 className="headline">{text.title}</h2>
          <div className="big-cost">
            <span className="neg">
              <CountUp key={habit.habitId} value={habit.costInr} />
            </span>
            <span className="cost-caption">{habit.isEstimate ? `estimated cost in ${MONTH}` : `cost you in ${MONTH}`}</span>
          </div>
          <p className="lede">{text.body}</p>
          <TradesButton positions={flagged} title={text.title} />
        </div>
        <div>
          <p className="impact-line">{impactSentence(review.positions, habit)}</p>
          <ImpactChart positions={review.positions} habit={habit} />
        </div>
      </div>
    )
  } else if (step.kind === 'rules') {
    content = (
      <>
        <p className="kicker">From insight to action</p>
        <h2 className="headline">{n === 1 ? 'One switch fixes it.' : 'One switch per habit.'}</h2>
        <p className="lede">Rules never block you. At the moment the habit usually happens, they simply ask: are you sure?</p>
        <div className="rules">
          {review.shown.map(({ habit, text }) => (
            <RuleRow
              key={habit.habitId}
              habit={habit}
              title={text.title}
              rule={rules[habit.habitId]}
              onChange={(r) => onRule(habit.habitId, r)}
            />
          ))}
        </div>
      </>
    )
  } else if (step.kind === 'try') {
    content = (
      <div className="split try">
        <div>
          <p className="kicker">See it in action</p>
          <h2 className="headline">The moment it matters.</h2>
          <p className="lede">It's expiry day, 1:40 pm. Your last trade lost money 10 minutes ago, and you're about to place another order.</p>
          {activeRules.length === 0 && (
            <div className="note warn-note">
              No rule is on yet, so this order would go through unchecked.{' '}
              <button
                className="btn link"
                onClick={() => review.shown.forEach(({ habit }) => onRule(habit.habitId, suggestRule(habit)))}
              >
                Turn on the suggested {n === 1 ? 'rule' : 'rules'}
              </button>
            </div>
          )}
        </div>
        <OrderModal rules={activeRules} />
      </div>
    )
  } else {
    content = (
      <>
        <p className="kicker">{MONTH} on one screen</p>
        <h2 className="headline">{persona.name}'s review</h2>
        {stats}
        <div className="strength">
          <span aria-hidden="true">✦</span> {review.strengthText}
        </div>
        {n > 0 && (
          <ol className="sum-list">
            {review.shown.map(({ habit, text }, i) => {
              const rule = rules[habit.habitId]
              return (
                <li key={habit.habitId} className="sum-row">
                  <span className="rank">{i + 1}</span>
                  <div>
                    <p className="sum-title">{text.title}</p>
                    <p className={`sum-rule ${rule ? 'on' : ''}`}>{rule ? `✓ ${describeRule(rule)}` : 'No rule yet'}</p>
                  </div>
                  <strong className="neg">{formatInr(habit.costInr)}</strong>
                </li>
              )
            })}
          </ol>
        )}
        {review.insufficient.length > 0 && (
          <p className="note">
            Not enough data yet to judge: {review.insufficient.map((h) => HABIT_NAMES[h.habitId].toLowerCase()).join(', ')}.
          </p>
        )}
        <button className="btn ghost" onClick={onSwitchTrader}>
          Try another trader
        </button>
      </>
    )
  }

  return (
    <div className="story">
      <ol className="progress" aria-label="Review steps">
        {steps.map((s, k) => (
          <li key={k}>
            <button className={k === at ? 'now' : k < at ? 'done' : ''} aria-current={k === at ? 'step' : undefined} onClick={() => go(k)}>
              <span className="seg" />
              <span className="seg-label">{label(s)}</span>
            </button>
          </li>
        ))}
      </ol>

      <section className="step" key={at} aria-live="polite">
        {content}
      </section>

      <div className="story-nav">
        {at > 0 ? (
          <button className="btn ghost" onClick={() => go(at - 1)}>
            Back
          </button>
        ) : (
          <span />
        )}
        <button className="btn primary" onClick={() => go(step.kind === 'summary' ? 0 : at + 1)}>
          {nextLabel} {step.kind !== 'summary' && <span aria-hidden="true">→</span>}
        </button>
      </div>
    </div>
  )
}
