import { makeRng } from '../src/data/rng'
import { buildReview } from '../src/engine/review'
import { randomBook, FUZZ_BOOKS } from '../src/evals/fuzz'
const rng = makeRng(20261030)
const flagged: Record<string, number> = {}, touched: Record<string, number> = {}
let shownBooks = 0, spreads = 0, positions = 0
for (let b = 0; b < FUZZ_BOOKS; b++) {
  const r = buildReview(randomBook(rng))
  positions += r.positions.length; spreads += r.positions.filter(p => p.multiLeg).length
  if (r.shown.length) shownBooks++
  for (const h of r.all) { if (h.status === 'flagged') flagged[h.habitId] = (flagged[h.habitId] ?? 0) + 1; if (h.flaggedIds.length) touched[h.habitId] = (touched[h.habitId] ?? 0) + 1 }
  // approximate: keeps rng roughly in step with runFuzz
  rng.int(0, 375); rng.chance(0.5); if (rng.chance(0.5)) rng.int(0, 90); rng.int(0, 12); rng.chance(0.5); rng.int(-8, 8); rng.int(1, 10); rng.range(2, 250)
}
console.log({ positions, spreads, booksWithHabitsShown: shownBooks, flagged, habitsWithAnyFlaggedTrades: touched })
