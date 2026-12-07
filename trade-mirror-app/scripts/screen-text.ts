import { PERSONAS } from '../src/data/personas'
import { buildReview } from '../src/engine/review'
import { describeRule, suggestRule } from '../src/engine/rules'
import { formatInr } from '../src/engine/util'
for (const id of ['rahul', 'vikram']) {
  const p = PERSONAS.find(x => x.id === id)!
  const r = buildReview(p.legs)
  const h = r.shown[0]
  const flagged = r.positions.filter(x => h.habit.flaggedIds.includes(x.id))
  console.log('---', p.name, '| shown', r.shown.length, '| net', r.totals.net, '| top', h.habit.habitId, h.habit.costInr)
  console.log('STRENGTH:', r.strengthText)
  console.log('TITLE:', h.text.title); console.log('BODY:', h.text.body)
  console.log('BARS:', flagged.length, 'lost', flagged.filter(x => x.netPnl < 0).length)
  console.log('RULE:', describeRule(suggestRule(h.habit)))
}
