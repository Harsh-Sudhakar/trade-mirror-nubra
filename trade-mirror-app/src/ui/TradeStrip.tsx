import type { Position } from '../engine/types'
import { formatInr } from '../engine/util'

export const signedInr = (x: number) => (x < 0 ? '−' : '+') + formatInr(x)

// One bar per trade behind the habit, in time order. Height = size of the P&L, colour = won or lost.
export function TradeStrip({ positions }: { positions: Position[] }) {
  const max = Math.max(1, ...positions.map((p) => Math.abs(p.netPnl)))
  const lost = positions.filter((p) => p.netPnl < 0).length
  return (
    <figure className="strip">
      <div className="bars" role="img" aria-label={`${positions.length} trades, ${lost} of them lost money`}>
        {positions.map((p, i) => (
          <span
            key={p.id}
            className={`bar ${p.netPnl < 0 ? 'neg' : 'pos'}`}
            style={{ height: `${14 + (86 * Math.abs(p.netPnl)) / max}%`, animationDelay: `${i * 25}ms` }}
            title={`${p.date.slice(8)} Oct ${p.entryClock} · ${signedInr(p.netPnl)}`}
          />
        ))}
      </div>
      <figcaption>
        Each bar is one of these {positions.length} trades. <strong>{lost}</strong> lost money.
      </figcaption>
    </figure>
  )
}

export function TradeTable({ positions }: { positions: Position[] }) {
  return (
    <div className="table-wrap">
      <table className="trades">
        <thead>
          <tr>
            <th>When</th>
            <th>Option</th>
            <th className="num">Lots</th>
            <th className="num">Held</th>
            <th className="num">Net P&amp;L</th>
          </tr>
        </thead>
        <tbody>
          {positions.map((p) => {
            const l = p.legs[0]
            return (
              <tr key={p.id}>
                <td>
                  {p.date.slice(8)} Oct {p.entryClock}
                </td>
                <td>
                  {l.underlying} {l.strike} {l.option_type}
                  {p.isExpiryDay && <span className="tag">expiry</span>}
                </td>
                <td className="num">{p.lots}</td>
                <td className="num">{p.holdMin}m</td>
                <td className={`num ${p.netPnl < 0 ? 'neg' : 'pos'}`}>{signedInr(p.netPnl)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
