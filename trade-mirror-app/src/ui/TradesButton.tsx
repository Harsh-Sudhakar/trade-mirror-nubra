import { useState } from 'react'
import type { Position } from '../engine/types'
import { TradeTable } from './TradeStrip'

// A clear button that opens the evidence trades right below it.
export function TradesButton({ positions }: { positions: Position[]; title?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="trades-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="3" width="12" height="2" rx="1" fill="currentColor" />
          <rect x="2" y="7" width="12" height="2" rx="1" fill="currentColor" />
          <rect x="2" y="11" width="8" height="2" rx="1" fill="currentColor" />
        </svg>
        {open ? 'Hide the trades' : `See the ${positions.length} trades behind this`}
        <span aria-hidden="true">{open ? '↑' : '↓'}</span>
      </button>
      {open && <TradeTable positions={positions} />}
    </>
  )
}
