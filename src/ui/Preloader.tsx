import { useEffect, useState } from "react"

/**
 * Прелоадер: контур квартиры дорисовывается линией в такт загрузке сцены.
 * Показывается не дольше 4 с; при reduced motion — статичный контур.
 */
export function Preloader({ ready }: { ready: boolean }) {
  const [gone, setGone] = useState(false)
  const [minPassed, setMinPassed] = useState(false)
  useEffect(() => {
    const a = setTimeout(() => setMinPassed(true), 500)
    const b = setTimeout(() => setGone(true), 4000)
    return () => (clearTimeout(a), clearTimeout(b))
  }, [])
  const hidden = gone || (ready && minPassed)
  return (
    <div
      aria-hidden={hidden}
      className={`fixed inset-0 z-[60] grid place-items-center bg-background transition-opacity duration-300 motion-reduce:transition-none ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <svg viewBox="0 0 120 90" className="w-40 text-foreground" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="square">
        <path pathLength={1} className="preload-line" d="M10 10 H110 V80 H10 Z M45 10 V45 H10 M45 45 H80 V80" />
      </svg>
      <span className="sr-only" role="status">Загрузка</span>
    </div>
  )
}
