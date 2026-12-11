import { ApertureIcon, FocusIcon, LogOutIcon, RulerIcon, SlidersHorizontalIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import type { RenderQuality } from "@/engine/renderQuality"
import { selectActiveVariant, useProject, useUi } from "@/store"
import { LightPanelButton } from "./StyleLightControls"

const fmtLen = (l: number) => `${l.toFixed(2).replace(".", ",")} м`

/** Настройки вида: свет, двери, срез стен, подписи, потолок, лампы. */
export function ViewSettings() {
  const view = useUi((s) => s.view)
  const setView = useUi((s) => s.setView)
  const ceiling = useProject((s) => selectActiveVariant(s).plan.ceilingHeight)
  const quality = useUi((s) => s.renderQuality)
  const setQuality = useUi((s) => s.setRenderQuality)
  const sw = (key: "doorsOpen" | "labels" | "ceiling", label: string) => (
    <div className="flex min-h-11 items-center justify-between gap-3">
      <Label htmlFor={`v-${key}`} className="font-normal">{label}</Label>
      <Switch id={`v-${key}`} checked={view[key]} onCheckedChange={(v) => setView({ [key]: v })} />
    </div>
  )
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-3 py-2">
        <div className="flex items-baseline justify-between">
          <Label className="font-normal">Высота стен</Label>
          <span className="text-sm tabular-nums text-muted-foreground">{view.wallH.toFixed(1).replace(".", ",")} м</span>
        </div>
        <Slider min={0.3} max={ceiling} step={0.1} value={[view.wallH]} onValueChange={([v]) => setView({ wallH: v })} aria-label="Высота стен" />
      </div>
      {sw("doorsOpen", "Двери открыты")}
      {sw("labels", "Названия комнат")}
      {sw("ceiling", "Потолок")}
      <div className="flex flex-col gap-2 py-2">
        <Label className="font-normal">Качество</Label>
        <ToggleGroup type="single" variant="outline" value={quality} onValueChange={(v) => v && setQuality(v as RenderQuality)} aria-label="Качество" className="w-full">
          <ToggleGroupItem value="low" className="flex-1">Низкое</ToggleGroupItem>
          <ToggleGroupItem value="medium" className="flex-1">Среднее</ToggleGroupItem>
          <ToggleGroupItem value="high" className="flex-1">Высокое</ToggleGroupItem>
        </ToggleGroup>
      </div>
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
  const setPhotoOpen = useUi((s) => s.setPhotoOpen)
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
        <Tip label="Фото-рендер">
          <Button variant="outline" size="icon" aria-label="Фото-рендер" onClick={() => setPhotoOpen(true)} className={cls}><ApertureIcon /></Button>
        </Tip>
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
