import { describe, expect, it } from 'vitest'
import { runEvals } from '../src/evals/runEvals'

describe('ship bar', () => {
  for (const row of runEvals(true)) {
    it(`[${row.category}] ${row.name}`, () => {
      expect(row.actual, `expected ${row.expected}`).toBe(row.pass ? row.actual : `PASS: ${row.expected}`)
    })
  }
})
