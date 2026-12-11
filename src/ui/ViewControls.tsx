import { useRef } from "react"
import { FocusIcon, LogOutIcon, MoonIcon, RulerIcon, SlidersHorizontalIcon, SunIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { walkInput } from "@/engine/runtime"
import { selectActiveVariant, useProject, useUi } from "@/store"
import { LightPanelButton } from "./StyleLightControls"

const fmtLen = (l: number) => `${l.toFixed(2).replace(".", ",")} м`

/** Настройки вида: свет, двери, срез стен, подписи, потолок, лампы. */
export function ViewSettings() {
  const view = useUi((s) => s.view)
  const setView = useUi((s) => s.setView)
  const ceiling = useProject((s) => selectActiveVariant(s).plan.ceilingHeight)
  const sw = (key: "doorsOpen" | "labels" | "ceiling" | "lamps", label: string) => (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <Label htmlFor={`v-${key}`} className="font-normal">{label}</Label>
      <Switch id={`v-${key}`} checked={view[key]} onCheckedChange={(v) => setView({ [key]: v })} />
    </div>
  )
  return (
    <div className="flex flex-col gap-2">
      <ToggleGroup type="single" variant="outline" value={view.light} onValueChange={(v) => v && setView({ light: v as "day" | "evening" })} className="w-full" aria-label="Освещение">
        <ToggleGroupItem value="day" className="h-11 flex-1"><SunIcon />День</ToggleGroupItem>
        <ToggleGroupItem value="evening" className="h-11 flex-1"><MoonIcon />Вечер</ToggleGroupItem>
      </ToggleGroup>
      <div className="flex flex-col gap-3 py-2">
        <div className="flex items-baseline justify-between">
          <Label className="font-normal">Высота стен</Label>
          <span className="text-sm tabular-nums text-muted-foreground">{view.wallH.toFixed(1).replace(".", ",")} м</span>
        </div>
        <Slider min={0.3} max={ceiling} step={0.1} value={[view.wallH]} onValueChange={([v]) => setView({ wallH: v })} aria-label="Высота стен" />
      </div>
      {sw("doorsOpen", "Двери открыты")}
      {sw("lamps", "Светильники")}
      {sw("labels", "Названия комнат")}
      {sw("ceiling", "Потолок")}
    </div>
  )
}

function Tip({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** Инструменты поверх вьюпорта: рулетка, вид, сброс камеры, выход из прогулки. */
export function ViewportTools({ mobile }: { mobile: boolean }) {
  const mode = useUi((s) => s.mode)
  const prevMode = useUi((s) => s.prevMode)
  const setMode = useUi((s) => s.setMode)
  const measuring = useUi((s) => s.measuring)
  const toggleMeasure = useUi((s) => s.toggleMeasure)
  const resetCamera = useUi((s) => s.resetCamera)
  const measure = useUi((s) => s.measure)
  const L = measure.length === 2 ? Math.hypot(measure[1][0] - measure[0][0], measure[1][1] - measure[0][1]) : null
  const cls = "size-11 md:size-9 bg-background shadow-sm"
  if (mode === "walk")
    return (
      <div className="absolute right-3 top-3 z-10">
        <Button variant="outline" className="h-11 bg-background shadow-sm md:h-9" onClick={() => setMode(prevMode)}><LogOutIcon />Выйти</Button>
      </div>
    )
  return (
    <>
      <div className="absolute right-3 top-3 z-10 flex flex-col gap-2">
        <LightPanelButton className={cls} />
        <Tip label="Рулетка · M">
          <Button variant="outline" size="icon" aria-label="Рулетка" aria-pressed={measuring} onClick={() => toggleMeasure()} className={`${cls} aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground`}>
            <RulerIcon />
          </Button>
        </Tip>
        {!mobile && (
          <Popover>
            <Tip label="Вид">
              <PopoverTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Вид" className={cls}><SlidersHorizontalIcon /></Button>
              </PopoverTrigger>
            </Tip>
            <PopoverContent side="left" align="start" className="w-72"><ViewSettings /></PopoverContent>
          </Popover>
        )}
        <Tip label="Показать всю квартиру">
          <Button variant="outline" size="icon" aria-label="Показать всю квартиру" onClick={resetCamera} className={cls}><FocusIcon /></Button>
        </Tip>
      </div>
      {measuring && (
        <div role="status" className="pointer-events-none absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full border bg-popover px-4 py-2 text-sm font-medium tabular-nums text-popover-foreground shadow-md">
          {L !== null ? fmtLen(L) : measure.length ? "Вторая точка" : "Первая точка"}
        </div>
      )}
    </>
  )
}

/** Сенсорный джойстик прогулки (левый нижний угол). Взгляд — перетаскиванием по сцене. */
export function WalkJoystick() {
  const base = useRef<HTMLDivElement>(null)
  const knob = useRef<HTMLDivElement>(null)
  const id = useRef<number | null>(null)
  const R = 48
  const move = (e: React.PointerEvent) => {
    if (id.current !== e.pointerId || !base.current) return
    const r = base.current.getBoundingClientRect()
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2)
    const d = Math.hypot(dx, dy)
    if (d > R) {
      dx *= R / d
      dy *= R / d
    }
    walkInput.x = dx / R
    walkInput.y = -dy / R
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`
  }
  const end = () => {
    id.current = null
    walkInput.x = walkInput.y = 0
    if (knob.current) knob.current.style.transform = ""
  }
  return (
    <div
      ref={base}
      aria-label="Джойстик"
      className="absolute bottom-6 left-6 z-10 grid size-32 touch-none place-items-center rounded-full border-2 border-white/70 bg-black/25"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        id.current = e.pointerId
        move(e)
      }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div ref={knob} className="size-14 rounded-full bg-white/90 shadow-md" />
    </div>
  )
}
