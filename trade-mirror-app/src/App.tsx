import { useEffect, useMemo, useState } from 'react'
import { PERSONAS } from './data/personas'
import { buildReview } from './engine/review'
import type { Rule } from './engine/rules'
import type { HabitId } from './engine/types'
import { EvalsTab } from './ui/EvalsTab'
import { loadRules, saveRules, type ActiveRules } from './ui/storage'
import { Story } from './ui/Story'
import { TraderPicker } from './ui/TraderPicker'

type Tab = 'review' | 'evals'

// One trader picker at a time: in the top bar on wide screens, in its own row on phones.
function useWide(query = '(min-width: 900px)') {
  const [wide, setWide] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(query).matches)
  useEffect(() => {
    const mq = matchMedia(query)
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return wide
}

// Placeholder product sections, so the Review tab reads as a feature inside a trading app.
const OTHER_TABS = ['Watchlist', 'Options', 'Portfolio']

export default function App() {
  const [tab, setTab] = useState<Tab>('review')
  const [personaId, setPersonaId] = useState(PERSONAS[0].id)
  const [rules, setRules] = useState<ActiveRules>(() => loadRules(PERSONAS[0].id))
  const [pickerOpen, setPickerOpen] = useState(false)
  const wide = useWide()
  const persona = PERSONAS.find((p) => p.id === personaId)!
  const review = useMemo(() => buildReview(persona.legs), [persona])

  const pickPersona = (id: string) => {
    setPersonaId(id)
    setRules(loadRules(id))
  }

  const setRule = (habitId: HabitId, rule: Rule | undefined) => {
    // Functional update, so turning on several rules in one click doesn't lose any.
    setRules((prev) => {
      const next = { ...prev }
      if (rule) next[habitId] = rule
      else delete next[habitId]
      saveRules(personaId, next)
      return next
    })
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="mark" aria-hidden="true" />
            Trade Mirror
          </div>
          {tab === 'review' && wide && (
            <div className="top-picker">
              <TraderPicker personas={PERSONAS} value={personaId} onChange={pickPersona} open={pickerOpen} onOpenChange={setPickerOpen} />
            </div>
          )}
          <nav className="mainnav" aria-label="Sections">
            {OTHER_TABS.map((t) => (
              <span key={t} className="navitem muted" title="Not part of this prototype">
                {t}
              </span>
            ))}
            <button className={`navitem ${tab === 'review' ? 'on' : ''}`} aria-pressed={tab === 'review'} onClick={() => setTab('review')}>
              Review <span className="new">New</span>
            </button>
            <button className={`navitem ${tab === 'evals' ? 'on' : ''}`} aria-pressed={tab === 'evals'} onClick={() => setTab('evals')}>
              Evals
            </button>
          </nav>
        </div>
      </header>

      <div className="app">
        {tab === 'review' && !wide && (
          <div className="subbar">
            <TraderPicker personas={PERSONAS} value={personaId} onChange={pickPersona} open={pickerOpen} onOpenChange={setPickerOpen} />
          </div>
        )}

        {tab === 'evals' ? (
          <EvalsTab />
        ) : (
          <Story
            key={personaId}
            persona={persona}
            review={review}
            rules={rules}
            onRule={setRule}
            onSwitchTrader={() => {
              window.scrollTo({ top: 0 })
              setPickerOpen(true)
            }}
          />
        )}

        <footer className="foot">
          Concept prototype for a product case study, not an official broker product. Synthetic data; describes past trades only and is not
          investment advice. Charges, prices and lot size are illustrative.
        </footer>
      </div>
    </div>
  )
}
