import { runFuzz } from '../src/evals/fuzz'
import { goldenEvals } from '../src/evals/golden'
for (const g of goldenEvals()) console.log(g.pass ? 'PASS' : 'FAIL', g.name, '|', g.expected, '|', g.actual)
const t0 = Date.now()
for (const i of runFuzz()) console.log(i.failures ? 'FAIL' : 'PASS', i.name, i.failures, i.firstFailure ?? '')
console.log('ms', Date.now() - t0)
