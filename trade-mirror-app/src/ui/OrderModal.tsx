import { useState } from 'react'
import { CONFIG } from '../engine/config'
import { evaluate, type OrderContext, type OrderDraft, type Rule, type RuleCheck } from '../engine/rules'
import { estimateCharges, formatInr } from '../engine/util'

// A fixed, illustrative moment chosen so the rules have something to react to.
const SCENARIO: OrderContext = { clock: '13:40', isExpiryDay: true, spot: 25000, minsSinceLastLoss: 10, tradesToday: 5 }
const LOT = CONFIG.lotSize.NIFTY
const STRIKES = [
  { strike: 25000, label: '25,000', hint: 'at the money' },
  { strike: 25300, label: '25,300', hint: 'out of the money' },
]

// Illustrative call premium: falls off as the strike moves out of the money.
const demoPremium = (strike: number) => Math.max(3, Math.round(120 * Math.exp(-Math.max(0, strike - SCENARIO.spot) / 90)))

type Outcome = { kind: 'warn'; check: RuleCheck } | { kind: 'placed'; checked: boolean; overrode: boolean } | null

// Styled like a broker's order window, with the rule check appearing inside it, right above "Place order".
export function OrderModal({ rules }: { rules: Rule[] }) {
  const [intent, setIntent] = useState<'open' | 'exit'>('open')
  const [strike, setStrike] = useState(25300)
  const [lots, setLots] = useState(4)
  const [outcome, setOutcome] = useState<Outcome>(null)
  const premium = demoPremium(strike)
  const qty = lots * LOT
  const orderRules = rules.filter((r) => r.type !== 'loser_reminder')
  const change = (fn: () => void) => {
    fn()
    setOutcome(null)
  }

  const place = () => {
    if (outcome?.kind === 'warn') {
      setOutcome({ kind: 'placed', checked: true, overrode: true })
      return
    }
    const order: OrderDraft = { optionType: 'CE', side: 'BUY', strike, lots, premium, intent }
    const check = evaluate(order, SCENARIO, orderRules, LOT)
    setOutcome(check.warnings.length ? { kind: 'warn', check } : { kind: 'placed', checked: check.checked, overrode: false })
  }

  const isBuy = intent === 'open'

  return (
    <div className="order">
      <div className="order-head">
        <div>
          <p className="order-title">NIFTY {strike} CE</p>
          <p className="order-sub">27 Oct expiry · NIFTY 25,000</p>
        </div>
        <div className="seg-toggle small" role="group" aria-label="Product">
          <span className="on">Intraday</span>
          <span>Overnight</span>
        </div>
      </div>

      <div className="chips" aria-label="Situation">
        <span className="chip">Expiry day</span>
        <span className="chip">1:40 pm</span>
        <span className="chip alert">Lost money 10 min ago</span>
        <span className="chip">5 trades today</span>
      </div>

      <div className="seg-toggle" role="group" aria-label="Order type">
        <button className={isBuy ? 'on' : ''} aria-pressed={isBuy} onClick={() => change(() => setIntent('open'))}>
          New position
        </button>
        <button className={!isBuy ? 'on' : ''} aria-pressed={!isBuy} onClick={() => change(() => setIntent('exit'))}>
          Exit a position
        </button>
      </div>

      <div className="leg">
        <span className={`badge ${isBuy ? 'b' : 's'}`}>{isBuy ? 'B' : 'S'}</span>
        <span>
          {lots} × NIFTY 27 OCT {strike} CE
        </span>
      </div>

      <div className="order-grid">
        <div className="field">
          <span>Strike</span>
          <div className="strike-pick">
            {STRIKES.map((s) => (
              <button
                key={s.strike}
                className={strike === s.strike ? 'on' : ''}
                aria-pressed={strike === s.strike}
                onClick={() => change(() => setStrike(s.strike))}
              >
                {s.label}
                <small>{s.hint}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="field">
          <span>Lots</span>
          <div className="stepper">
            <button aria-label="Fewer lots" onClick={() => change(() => setLots((l) => Math.max(1, l - 1)))}>
              −
            </button>
            <output aria-live="polite">{lots}</output>
            <button aria-label="More lots" onClick={() => change(() => setLots((l) => Math.min(20, l + 1)))}>
              +
            </button>
          </div>
        </div>
        <div className="field">
          <span>Price (illustrative)</span>
          <strong className="price">{formatInr(premium)}</strong>
        </div>
      </div>

      {outcome?.kind === 'warn' && (
        <div className="rule-banner" role="alert">
          <p className="rule-banner-title">
            ⚠ This order breaks {outcome.check.warnings.length === 1 ? 'a rule' : `${outcome.check.warnings.length} rules`} you set
          </p>
          <ul>
            {outcome.check.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          <p className="rule-banner-foot">You're still in control. Edit the order, or place it anyway.</p>
        </div>
      )}

      {outcome?.kind === 'placed' && (
        <div className="placed" role="status">
          <strong>✓ Order placed (demo).</strong>{' '}
          {!outcome.checked
            ? 'Exits are never checked. Rules only apply to orders that add risk.'
            : outcome.overrode
              ? 'You chose to go ahead. The review will show next month whether it paid off.'
              : 'No rule was broken.'}
        </div>
      )}

      <div className="order-foot">
        <div className="order-meta">
          <span>
            {isBuy ? 'Premium' : 'Value'} <strong>{formatInr(premium * qty)}</strong>
          </span>
          <span>
            Approx. charges <strong>{formatInr(estimateCharges(premium, premium, qty))}</strong>
          </span>
        </div>
        <div className="order-actions">
          {outcome?.kind === 'warn' && (
            <button className="btn ghost" onClick={() => setOutcome(null)}>
              Edit order
            </button>
          )}
          <button className={`btn ${outcome?.kind === 'warn' ? 'amber' : isBuy ? 'primary' : 'sell'}`} onClick={place}>
            {outcome?.kind === 'warn' ? 'Place anyway' : 'Place order'}
          </button>
        </div>
      </div>
    </div>
  )
}
