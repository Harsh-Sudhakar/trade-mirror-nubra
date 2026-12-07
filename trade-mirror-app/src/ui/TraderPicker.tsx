import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Persona } from '../data/personas'

interface Props {
  personas: Persona[]
  value: string
  onChange: (id: string) => void
  open: boolean
  onOpenChange: (open: boolean) => void
}

const tagFor = (p: Persona) => (p.heldOut ? 'Held-out test' : p.planted.length === 0 ? 'No habits' : null)

// Styled listbox instead of the native <select>, so it matches the rest of the app on every OS.
export function TraderPicker({ personas, value, onChange, open, onOpenChange }: Props) {
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const [active, setActive] = useState(() => Math.max(0, personas.findIndex((p) => p.id === value)))
  const current = personas.find((p) => p.id === value)!

  useEffect(() => {
    if (!open) return
    setActive(Math.max(0, personas.findIndex((p) => p.id === value)))
    listRef.current?.focus()
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) onOpenChange(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open, value, personas, onOpenChange])

  useEffect(() => {
    if (open) listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const choose = (id: string) => {
    onChange(id)
    onOpenChange(false)
    buttonRef.current?.focus()
  }

  const onListKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') setActive((a) => Math.min(personas.length - 1, a + 1))
    else if (e.key === 'ArrowUp') setActive((a) => Math.max(0, a - 1))
    else if (e.key === 'Home') setActive(0)
    else if (e.key === 'End') setActive(personas.length - 1)
    else if (e.key === 'Enter' || e.key === ' ') choose(personas[active].id)
    else if (e.key === 'Escape' || e.key === 'Tab') {
      onOpenChange(false)
      if (e.key === 'Escape') buttonRef.current?.focus()
      return
    } else return
    e.preventDefault()
  }

  return (
    <div className="tpick" ref={rootRef}>
      <button
        ref={buttonRef}
        className={`tpick-btn ${open ? 'open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Sample trader: ${current.name}`}
        onClick={() => onOpenChange(!open)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            onOpenChange(true)
          }
        }}
      >
        <span className="avatar" aria-hidden="true">
          {current.name[0]}
        </span>
        <span className="tpick-text">
          <span className="tpick-label">Viewing trader</span>
          <strong>{current.name}</strong>
        </span>
        <svg className="chev" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <ul
          ref={listRef}
          className="tpick-list"
          role="listbox"
          tabIndex={-1}
          aria-label="Sample traders"
          aria-activedescendant={`trader-${personas[active].id}`}
          onKeyDown={onListKey}
        >
          <li className="tpick-head" role="presentation">
            Sample traders · synthetic data
          </li>
          {personas.map((p, i) => {
            const tag = tagFor(p)
            return (
              <li
                key={p.id}
                id={`trader-${p.id}`}
                data-index={i}
                role="option"
                aria-selected={p.id === value}
                className={`tpick-item ${i === active ? 'active' : ''} ${p.id === value ? 'selected' : ''}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(p.id)}
              >
                <span className="avatar" aria-hidden="true">
                  {p.name[0]}
                </span>
                <span className="tpick-text">
                  <strong>
                    {p.name}
                    {tag && <span className="tpick-tag">{tag}</span>}
                  </strong>
                  <span>{p.blurb.replace(/ \(.*\)$/, '')}</span>
                </span>
                {p.id === value && (
                  <svg className="check" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
