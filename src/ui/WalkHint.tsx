import { useEffect, useState } from "react"
import { Kbd } from "@/components/ui/kbd"

/** Подсказка управления прогулкой на компьютере: видна несколько секунд и гаснет. */
export function WalkHint() {
  const [shown, setShown] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setShown(false), 4500)
    return () => clearTimeout(t)
  }, [])
  return (
    <div
      role="status"
      aria-label="WASD — идти, Space — прыжок, E — дверь, Esc — выход"
      className={`pointer-events-none absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-full border bg-popover px-4 py-2 text-sm text-popover-foreground shadow-md transition-opacity duration-700 ${shown ? "opacity-100" : "opacity-0"}`}
    >
      <span className="whitespace-nowrap"><Kbd>WASD</Kbd> — идти</span>
      <span className="whitespace-nowrap"><Kbd>Space</Kbd> — прыжок</span>
      <span className="whitespace-nowrap"><Kbd>E</Kbd> — дверь</span>
      <span className="whitespace-nowrap"><Kbd>Esc</Kbd> — выход</span>
    </div>
  )
}
