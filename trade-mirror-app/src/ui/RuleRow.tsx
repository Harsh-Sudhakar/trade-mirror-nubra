import { useState } from 'react'
import { describeRule, suggestRule, type Rule } from '../engine/rules'
import type { HabitResult } from '../engine/types'
import { formatInr } from '../engine/util'

const PARAM_LABELS: Record<string, string> = {
  maxLots: 'Max lots',
  minutes: 'Minutes',
  afterHour: 'After hour (24h)',
  max: 'Trades per day',
  pct: 'Charges %',
}

interface Props {
  habit: HabitResult
  title: string
  rule: Rule | undefined
  onChange: (rule: Rule | undefined) => void
}

// A Nubra-style toggle row: the rule in plain words, a switch, and optional fine-tuning.
export function RuleRow({ habit, title, rule, onChange }: Props) {
  const [draft, setDraft] = useState<Rule>(() => rule ?? suggestRule(habit))
  const [adjusting, setAdjusting] = useState(false)
  const on = !!rule

  const update = (next: Rule) => {
    setDraft(next)
    if (on) onChange(next)
  }

  return (
    <div className={`rule-row ${on ? 'on' : ''}`}>
      <div className="rule-main">
        <div>
          <p className="rule-habit">
            {title} · <span className="neg">{formatInr(habit.costInr)}</span>
          </p>
          <p className="rule-text">{describeRule(draft)}</p>
        </div>
        <button
          className={`switch ${on ? 'on' : ''}`}
          role="switch"
          aria-checked={on}
          aria-label={describeRule(draft)}
          onClick={() => onChange(on ? undefined : draft)}
        >
          <span />
        </button>
      </div>
      <button className="btn link" onClick={() => setAdjusting((a) => !a)} aria-expanded={adjusting}>
        {adjusting ? 'Done' : 'Adjust numbers'}
      </button>
      {adjusting && (
        <div className="rule-params">
          {Object.entries(draft.params).map(([k, v]) => (
            <label key={k}>
              <span>{PARAM_LABELS[k] ?? k}</span>
              <input
                type="number"
                min={1}
                value={v}
                onChange={(e) => update({ ...draft, params: { ...draft.params, [k]: Math.max(1, Number(e.target.value) || 1) } })}
              />
            </label>
          ))}
        </div>
      )}
      {draft.type === 'loser_reminder' && (
        <p className="note">This one reminds you about open trades, so it won't appear on the order screen.</p>
      )}
    </div>
  )
}
