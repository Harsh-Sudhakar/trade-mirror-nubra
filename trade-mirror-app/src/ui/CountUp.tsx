import { useEffect, useState } from 'react'
import { formatInr } from '../engine/util'

const prefersReducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

// Counts a ₹ amount up from zero so the number lands with some weight.
export function CountUp({ value }: { value: number }) {
  const target = Math.abs(value)
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? target : 0))

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(target)
      return
    }
    let raf = 0
    const start = performance.now()
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 900)
      setShown(target * (1 - Math.pow(1 - k, 3)))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target])

  return (
    <>
      <span aria-hidden="true">{formatInr(shown)}</span>
      <span className="sr-only">{formatInr(target)}</span>
    </>
  )
}
