import type { Rule } from '../engine/rules'
import type { HabitId } from '../engine/types'

export type ActiveRules = Partial<Record<HabitId, Rule>>

// Demo-only persistence. Storage can be empty or blocked (incognito), so every access is guarded.
const key = (personaId: string) => `trade-mirror.rules.${personaId}`

export function loadRules(personaId: string): ActiveRules {
  try {
    const raw = localStorage.getItem(key(personaId))
    return raw ? (JSON.parse(raw) as ActiveRules) : {}
  } catch {
    return {}
  }
}

export function saveRules(personaId: string, rules: ActiveRules) {
  try {
    localStorage.setItem(key(personaId), JSON.stringify(rules))
  } catch {
    // ignore: rules still work for this session
  }
}
