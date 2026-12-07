import { PERSONAS } from '../src/data/personas'
import { buildReview } from '../src/engine/review'
for (const p of PERSONAS) {
  const r = buildReview(p.legs)
  console.log(`\n${p.name} (${r.totals.trades} positions, net ${Math.round(r.totals.net)}) planted=${p.planted.join(',')}`)
  for (const h of r.all) console.log(`  ${h.habitId.padEnd(15)} ${h.status.padEnd(12)} n=${h.flaggedIds.length} cost=${Math.round(h.costInr)} ${JSON.stringify(h.facts)}`)
  console.log('  strength:', r.strengthText)
}
