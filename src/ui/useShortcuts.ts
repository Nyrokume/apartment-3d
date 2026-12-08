import { useEffect } from "react"
import { toast } from "sonner"
import { useProject, useUi } from "@/store"
import { duplicateItem } from "@/store/actions"

const inField = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))

/** Горячие клавиши по физической клавише (e.code): работают в любой раскладке. */
export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (inField(e.target)) return
      const p = useProject.getState()
      const ui = useUi.getState()
      const mod = e.ctrlKey || e.metaKey
      const sel = ui.selection?.kind === "item" ? ui.selection.id : null
      if (mod && e.code === "KeyZ") {
        e.preventDefault()
        const label = e.shiftKey ? p.redo() : p.undo()
        if (label) toast(`${e.shiftKey ? "Возвращено" : "Отменено"}: ${label}`, { duration: 2000 })
      } else if (mod && e.code === "KeyY") {
        e.preventDefault()
        const label = p.redo()
        if (label) toast(`Возвращено: ${label}`, { duration: 2000 })
      } else if (!mod && e.code === "KeyR" && sel && ui.mode !== "walk") p.rotateItem(sel, e.shiftKey ? -15 : 90)
      else if ((e.code === "Delete" || e.code === "Backspace") && sel) { p.removeItem(sel); ui.select(null) }
      else if (e.code === "KeyH" && sel) p.apply("Скрытие", (d) => { d.variants[p.activeVariantId].items[sel].hidden = true })
      else if (mod && e.code === "KeyD" && sel) { e.preventDefault(); duplicateItem(sel) }
      else if (!mod && e.code === "KeyM" && ui.mode !== "walk") ui.toggleMeasure()
      else if (sel && !mod && /^Arrow/.test(e.code) && ui.mode !== "walk") {
        e.preventDefault()
        const it = p.project.variants[p.activeVariantId].items[sel]
        const st = e.shiftKey ? 0.1 : 0.01
        const [dx, dy] = e.code === "ArrowLeft" ? [-st, 0] : e.code === "ArrowRight" ? [st, 0] : e.code === "ArrowUp" ? [0, -st] : [0, st]
        if (it) p.moveItem(sel, +(it.x + dx).toFixed(3), +(it.y + dy).toFixed(3))
      }
      else if (e.code === "Escape") {
        if (ui.measuring) ui.toggleMeasure(false)
        else if (ui.mode === "walk" && !document.pointerLockElement) ui.setMode(ui.prevMode)
        else ui.select(null)
      }
      else if (!mod && e.code === "KeyT") ui.setMode(ui.mode === "plan" ? "3d" : "plan")
    }
    addEventListener("keydown", onKey)
    return () => removeEventListener("keydown", onKey)
  }, [])
}
