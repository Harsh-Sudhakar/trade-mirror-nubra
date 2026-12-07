import { useEffect, useMemo, useRef, useState } from 'react'
import type { HabitResult, Position } from '../engine/types'
import { formatInr } from '../engine/util'

// Two lines over the month: the trader's real running P&L, and the same month with this habit's cost removed.
// The shaded gap between them is the habit's cost, growing trade by trade.

const ACTUAL = '#eb6834'
const WITHOUT = '#5b5ff0'

const signed = (x: number) => (x < 0 ? '−' : x > 0 ? '+' : '') + formatInr(x)
const short = (x: number) => {
  const a = Math.abs(x)
  const v = a >= 1000 ? `₹${Math.round(a / 100) / 10}k`.replace('.0k', 'k') : `₹${Math.round(a)}`
  return (x < 0 ? '−' : '') + v
}

function niceStep(range: number) {
  const raw = range / 4
  const pow = Math.pow(10, Math.floor(Math.log10(raw)))
  return [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? raw
}

interface Point {
  date: string
  actual: number
  without: number
}

function series(positions: Position[], habit: HabitResult): Point[] {
  const days = [...new Set(positions.map((p) => p.date))].sort()
  let actual = 0
  let cost = 0
  const out: Point[] = [{ date: '', actual: 0, without: 0 }]
  for (const d of days) {
    for (const p of positions) {
      if (p.date !== d) continue
      actual += p.netPnl
      cost += habit.perPosition[p.id] ?? 0
    }
    out.push({ date: d, actual, without: actual - cost })
  }
  return out
}

const dayLabel = (d: string) => (d ? `${Number(d.slice(8))} Oct` : 'Start')

export function ImpactChart({ positions, habit }: { positions: Position[]; habit: HabitResult }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  const [hover, setHover] = useState<number | null>(null)
  const pts = useMemo(() => series(positions, habit), [positions, habit])

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const narrow = width < 480
  const H = narrow ? 200 : 220
  const m = { l: narrow ? 44 : 52, r: narrow ? 12 : 132, t: 14, b: 26 }
  const iw = width - m.l - m.r
  const ih = H - m.t - m.b
  const vals = pts.flatMap((p) => [p.actual, p.without, 0])
  const lo = Math.min(...vals)
  const hi = Math.max(...vals)
  const step = niceStep(hi - lo || 1)
  const y0 = Math.floor(lo / step) * step
  const y1 = Math.ceil(hi / step) * step
  const x = (i: number) => m.l + (i / (pts.length - 1)) * iw
  const y = (v: number) => m.t + ((y1 - v) / (y1 - y0)) * ih
  const ticks: number[] = []
  for (let v = y0; v <= y1 + 1e-6; v += step) ticks.push(v)

  const line = (k: 'actual' | 'without') => pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[k]).toFixed(1)}`).join('')
  const gap =
    pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.without).toFixed(1)}`).join('') +
    [...pts]
      .reverse()
      .map((p, j) => `L${x(pts.length - 1 - j).toFixed(1)},${y(p.actual).toFixed(1)}`)
      .join('') +
    'Z'

  const last = pts[pts.length - 1]
  let la = y(last.actual)
  let lw = y(last.without)
  if (Math.abs(la - lw) < 30) {
    const mid = (la + lw) / 2
    if (la >= lw) {
      la = mid + 15
      lw = mid - 15
    } else {
      la = mid - 15
      lw = mid + 15
    }
  }
  const xTicks = [1, Math.round((pts.length - 1) / 2), pts.length - 1].filter((v, i, a) => a.indexOf(v) === i)

  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const r = (e.currentTarget as SVGRectElement).getBoundingClientRect()
    const i = Math.round(((e.clientX - r.left) / r.width) * (pts.length - 1))
    setHover(Math.max(0, Math.min(pts.length - 1, i)))
  }
  const hp = hover !== null ? pts[hover] : null

  return (
    <figure className="impact">
      <div className="impact-legend">
        <span>
          <i style={{ background: ACTUAL }} /> What happened
        </span>
        <span>
          <i style={{ background: WITHOUT }} /> Without this habit
        </span>
        <span>
          <i className="gapkey" /> Cost of the habit
        </span>
      </div>
      <div className="impact-plot" ref={wrapRef}>
        <svg width={width} height={H} role="img" aria-label={`Running profit and loss over the month: ${signed(last.actual)} as it happened, ${signed(last.without)} without this habit.`}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={m.l} x2={m.l + iw} y1={y(v)} y2={y(v)} stroke={v === 0 ? '#b9bdc8' : '#eef0f4'} strokeWidth={v === 0 ? 1.2 : 1} />
              <text x={m.l - 8} y={y(v) + 3.5} textAnchor="end" className="tick">
                {short(v)}
              </text>
            </g>
          ))}
          {xTicks.map((i) => (
            <text key={i} x={x(i)} y={H - 8} textAnchor={i === pts.length - 1 ? 'end' : 'middle'} className="tick">
              {dayLabel(pts[i].date)}
            </text>
          ))}
          <path d={gap} fill={ACTUAL} fillOpacity={0.12} />
          <path d={line('without')} fill="none" stroke={WITHOUT} strokeWidth={2} strokeLinejoin="round" strokeDasharray="5 3" />
          <path d={line('actual')} fill="none" stroke={ACTUAL} strokeWidth={2} strokeLinejoin="round" />
          {[
            [last.without, WITHOUT],
            [last.actual, ACTUAL],
          ].map(([v, c]) => (
            <circle key={c as string} cx={x(pts.length - 1)} cy={y(v as number)} r={4.5} fill={c as string} stroke="#fff" strokeWidth={2} />
          ))}
          {!narrow && (
            <>
              <text x={x(pts.length - 1) + 10} y={lw - 2} className="endlbl">
                Without this habit
              </text>
              <text x={x(pts.length - 1) + 10} y={lw + 12} className="endval">
                {signed(last.without)}
              </text>
              <text x={x(pts.length - 1) + 10} y={la - 2} className="endlbl">
                What happened
              </text>
              <text x={x(pts.length - 1) + 10} y={la + 12} className="endval">
                {signed(last.actual)}
              </text>
            </>
          )}
          {hp && hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={m.t} y2={m.t + ih} stroke="#9aa0ad" strokeWidth={1} />
              <circle cx={x(hover)} cy={y(hp.without)} r={4} fill={WITHOUT} stroke="#fff" strokeWidth={2} />
              <circle cx={x(hover)} cy={y(hp.actual)} r={4} fill={ACTUAL} stroke="#fff" strokeWidth={2} />
            </g>
          )}
          <rect
            x={m.l}
            y={m.t}
            width={iw}
            height={ih}
            fill="transparent"
            onMouseMove={onMove}
            onMouseLeave={() => setHover(null)}
            onTouchStart={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              const i = Math.round(((e.touches[0].clientX - r.left) / r.width) * (pts.length - 1))
              setHover(Math.max(0, Math.min(pts.length - 1, i)))
            }}
          />
        </svg>
        {hp && hover !== null && (
          <div className="impact-tip" style={{ left: Math.min(x(hover) + 10, width - 190), top: m.t }}>
            <strong>{hover === 0 ? 'Start of month' : `By ${dayLabel(hp.date)}`}</strong>
            <span>
              <i style={{ background: ACTUAL }} /> What happened <b>{signed(hp.actual)}</b>
            </span>
            <span>
              <i style={{ background: WITHOUT }} /> Without this habit <b>{signed(hp.without)}</b>
            </span>
            <span className="tipcost">Habit has cost {formatInr(hp.without - hp.actual)} so far</span>
          </div>
        )}
      </div>
      <table className="sr-only">
        <caption>Running profit and loss by day</caption>
        <thead>
          <tr>
            <th>Day</th>
            <th>What happened</th>
            <th>Without this habit</th>
          </tr>
        </thead>
        <tbody>
          {pts.slice(1).map((p) => (
            <tr key={p.date}>
              <td>{dayLabel(p.date)}</td>
              <td>{signed(p.actual)}</td>
              <td>{signed(p.without)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

// One plain sentence that says the result out loud (a finding from the comprehension round).
export function impactSentence(positions: Position[], habit: HabitResult): string {
  const actual = positions.reduce((a, p) => a + p.netPnl, 0)
  const without = actual - habit.costInr
  const lead =
    habit.habitId === 'revenge_sizing'
      ? 'At your usual size after losses'
      : habit.habitId === 'cost_drag'
        ? 'Without those charges'
        : 'Without this habit'
  if (actual < 0 && without >= 0)
    return `${lead}, your month would have ended about ${formatInr(without)} up instead of ${formatInr(actual)} down.`
  if (actual < 0) return `${lead}, your month would have ended ${formatInr(without)} down instead of ${formatInr(actual)} down.`
  return `${lead}, your month would have made ${formatInr(without)} instead of ${formatInr(actual)}.`
}
