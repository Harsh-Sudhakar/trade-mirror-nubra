import { useMemo } from 'react'
import { CONFIG } from '../engine/config'
import { runEvals, type EvalCategory } from '../evals/runEvals'

const ORDER: EvalCategory[] = ['Maths', 'Golden', 'Detection', 'Edge case', 'Fuzz', 'Numbers', 'Safety', 'Rules']

export function EvalsTab() {
  const rows = useMemo(() => runEvals(true), [])
  const passed = rows.filter((r) => r.pass).length
  const shipped = passed === rows.length

  return (
    <section className="evals">
      <div className={`ship ${shipped ? 'ok' : 'bad'}`}>
        <strong>
          {passed}/{rows.length} checks pass
        </strong>
        <span>{shipped ? 'Ship bar met' : 'Ship bar not met'}</span>
      </div>

      <div className="card">
        <h2>Ship bar (set before testing)</h2>
        <ul className="bar-list">
          <li>100% of maths checks match hand calculations</li>
          <li>100% recall on planted habits; precision of 90% or more</li>
          <li>The clean trader and the spread trader get zero habits</li>
          <li>Every ₹ figure matches an independent recalculation</li>
          <li>Zero advisory language</li>
          <li>Exits and hedges are never checked by rules</li>
        </ul>
        <p className="note">
          These checks run live in your browser on the same code the review uses. The held-out trader (Ishaan) was not used while tuning thresholds.
          A habit needs at least {CONFIG.minOccurrences} occurrences and {`₹${CONFIG.minCostInr.toLocaleString('en-IN')}`} of cost to be shown.
        </p>
      </div>

      <div className="card">
        <h2>Manual checks</h2>
        <p className="note">These can't run in code, so they're recorded by hand.</p>
        <div className="table-wrap">
          <table className="evals-table">
            <thead>
              <tr>
                <th>Check</th>
                <th>Expected</th>
                <th>Actual</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>The summary screen fits on one phone screen (375 × 812)</td>
                <td>Summary ends above 812px</td>
                <td>Longest summary (2 habits) ends at 727px. Each habit also has its own screen in the step-by-step flow.</td>
                <td>
                  <span className="pill pass">Pass</span>
                </td>
              </tr>
              <tr>
                <td>A non-trader can explain the top habit within 60 seconds</td>
                <td>2 of 2 people</td>
                <td>Not run yet</td>
                <td>
                  <span className="pill fail">Pending</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {ORDER.map((cat) => {
        const group = rows.filter((r) => r.category === cat)
        return (
          <div key={cat} className="card">
            <h2>{cat}</h2>
            <div className="table-wrap">
              <table className="evals-table">
                <thead>
                  <tr>
                    <th>Check</th>
                    <th>Expected</th>
                    <th>Actual</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {group.map((r) => (
                    <tr key={r.name}>
                      <td>{r.name}</td>
                      <td>{r.expected}</td>
                      <td>{r.actual}</td>
                      <td>
                        <span className={`pill ${r.pass ? 'pass' : 'fail'}`}>{r.pass ? 'Pass' : 'Fail'}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      })}
    </section>
  )
}
