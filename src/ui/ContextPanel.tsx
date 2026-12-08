import { useMemo } from "react"
import { useFloating, offset, flip, shift } from "@floating-ui/react-dom"
import { CopyIcon, EyeOffIcon, RotateCwIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { selectActiveVariant, useProject, useUi } from "@/store"
import { duplicateItem } from "@/store/actions"
import { useIsMobile } from "@/hooks/useMedia"

/**
 * Панель действий у выбранного предмета. Сплошная поверхность (bg-popover), без размытия:
 * поверх 3D читается при любом фоне. Якорь — виртуальный элемент в экранных координатах.
 */
export function ContextPanel() {
  const selection = useUi((s) => s.selection)
  const anchor = useUi((s) => s.anchor)
  const select = useUi((s) => s.select)
  const dragging = useProject((s) => s.openGestures.size > 0)
  const mobile = useIsMobile()
  const sheetOpen = useUi((s) => s.sheet !== null)
  const mode = useUi((s) => s.mode)
  const item = useProject((s) => (selection?.kind === "item" ? selectActiveVariant(s).items[selection.id] : undefined))
  const reference = useMemo(
    () => ({ getBoundingClientRect: () => new DOMRect(anchor?.x ?? 0, anchor?.y ?? 0, 0, 0) }),
    [anchor],
  )
  const { refs, floatingStyles } = useFloating({
    placement: "top",
    elements: { reference },
    middleware: [offset(12), flip({ padding: 56 }), shift({ padding: 8 })],
  })

  if (!item || !anchor || dragging || mode === "walk" || (mobile && sheetOpen)) return null
  const act = (fn: () => void) => () => fn()
  const btn = (label: string, kbd: string | null, icon: React.ReactNode, onClick: () => void, danger = false) => (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant={danger ? "destructive" : "ghost"} size="icon" aria-label={label} onClick={act(onClick)} className="max-md:size-11">{icon}</Button>
      </TooltipTrigger>
      <TooltipContent>{label}{kbd ? ` · ${kbd}` : ""}</TooltipContent>
    </Tooltip>
  )
  return (
    <div
      ref={refs.setFloating}
      style={floatingStyles}
      role="toolbar"
      aria-label="Действия с предметом"
      className="z-10 flex items-center gap-0.5 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
    >
      {btn("Повернуть", "R", <RotateCwIcon />, () => useProject.getState().rotateItem(item.id, 90))}
      {btn("Дублировать", "Ctrl D", <CopyIcon />, () => duplicateItem(item.id))}
      {btn("Скрыть", "H", <EyeOffIcon />, () => useProject.getState().apply("Скрытие", (d) => { d.variants[useProject.getState().activeVariantId].items[item.id].hidden = true }))}
      {btn("Удалить", "Del", <Trash2Icon />, () => { useProject.getState().removeItem(item.id); select(null) }, true)}
    </div>
  )
}
