import { useMemo } from "react"
import { LampIcon, MoonIcon, SunIcon, SunsetIcon } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { STYLE_IDS, STYLE_LABELS, isStyleId, type StyleId } from "@/domain/styleId"
import { LIGHTING_MODES, LIGHTING_LABELS, isLightingMode, type LightingMode } from "@/domain/lightingMode"
import { LIGHT_GROUP_LABEL, getFixtures, type LightFixture } from "@/domain/lighting"
import { selectLighting, selectLightsOff, selectStyle, useProject, useUi } from "@/store"
import { useIsMobile } from "@/hooks/useMedia"

/** «Модерн | Хай-тек» — тот же вид, что у переключателя режимов: outline, одиночный выбор. */
export function StyleSwitch({ className, large = false }: { className?: string; large?: boolean }) {
  const style = useProject(selectStyle)
  const setStyle = useProject((s) => s.setStyle)
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={style}
      onValueChange={(v) => isStyleId(v) && setStyle(v as StyleId)}
      aria-label="Стиль интерьера"
      // На телефоне и узком планшете 4 стиля стоят сеткой 2×2 в меню проекта.
      className={cn(large && "grid grid-cols-2", className)}
    >
      {STYLE_IDS.map((id) => (
        <ToggleGroupItem key={id} value={id} aria-label={STYLE_LABELS[id]} className={large ? "h-10 min-w-0 flex-1 px-1.5" : undefined}>
          {STYLE_LABELS[id]}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

const LIGHT_ICONS: Record<LightingMode, React.ReactNode> = { day: <SunIcon />, evening: <SunsetIcon />, night: <MoonIcon /> }

/** «День | Вечер | Ночь» значками с подсказками; withText — с подписями (меню на телефоне). */
export function LightingSwitch({ className, withText = false, tips = true }: { className?: string; withText?: boolean; tips?: boolean }) {
  const lighting = useProject(selectLighting)
  const setLighting = useProject((s) => s.setLighting)
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={lighting}
      onValueChange={(v) => isLightingMode(v) && setLighting(v as LightingMode)}
      aria-label="Время суток"
      className={className}
    >
      {LIGHTING_MODES.map((m) => (
        <Tooltip key={m}>
          <TooltipTrigger asChild>
            <ToggleGroupItem value={m} aria-label={LIGHTING_LABELS[m]} className={withText ? "h-10 flex-1" : "w-9 px-0"}>
              {LIGHT_ICONS[m]}
              {withText && LIGHTING_LABELS[m]}
            </ToggleGroupItem>
          </TooltipTrigger>
          {tips && !withText && <TooltipContent>{LIGHTING_LABELS[m]}</TooltipContent>}
        </Tooltip>
      ))}
    </ToggleGroup>
  )
}

/** Содержимое панели «Свет»: группы светильников активного варианта, выключатель у каждого и у группы. */
export function LightPanel() {
  const variantId = useProject((s) => s.activeVariantId)
  const lighting = useProject(selectLighting)
  const off = useProject(selectLightsOff)
  const toggleLight = useProject((s) => s.toggleLight)
  const setLightGroup = useProject((s) => s.setLightGroup)
  const setAllLights = useProject((s) => s.setAllLights)
  const list = useMemo(() => getFixtures(variantId), [variantId])
  const bloomPref = useUi((s) => s.bloom)
  const setBloom = useUi((s) => s.setBloom)
  const mobile = useIsMobile()
  const bloom = bloomPref ?? !mobile
  const offSet = useMemo(() => new Set(off), [off])
  const groups = useMemo(() => {
    const m = new Map<string, LightFixture[]>()
    for (const f of list) m.set(f.group, [...(m.get(f.group) ?? []), f])
    const order = Object.keys(LIGHT_GROUP_LABEL)
    return [...m.entries()].sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99))
  }, [list])
  const day = lighting === "day"
  const allOn = list.length > 0 && list.every((f) => !offSet.has(f.id))
  const allOff = list.length > 0 && list.every((f) => offSet.has(f.id))

  return (
    <div className="flex flex-col gap-3" data-testid="light-panel">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Свет</h2>
        <LightingSwitch tips={false} />
      </div>
      {day && <p className="text-sm text-muted-foreground">Днём светильники выключены. Выберите «Вечер» или «Ночь».</p>}
      <div className="flex min-h-10 items-center justify-between gap-3">
        <Label htmlFor="light-bloom" className="font-normal">Свечение</Label>
        <Switch id="light-bloom" disabled={day} checked={bloom} onCheckedChange={(v) => setBloom(v)} />
      </div>
      {list.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">Светильников пока нет</p>
      ) : (
        <>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1 max-md:h-10" disabled={day || allOn} onClick={() => setAllLights(true)}>Включить все</Button>
            <Button variant="outline" size="sm" className="flex-1 max-md:h-10" disabled={day || allOff} onClick={() => setAllLights(false)}>Выключить все</Button>
          </div>
          <div className="max-h-[min(50dvh,420px)] overflow-y-auto overscroll-contain">
            <div className="flex flex-col gap-4 pr-2">
              {groups.map(([group, items]) => {
                const onCount = items.filter((f) => !offSet.has(f.id)).length
                const title = LIGHT_GROUP_LABEL[group] || group || "Светильники"
                return (
                  <section key={group} aria-label={title} className="flex flex-col">
                    <div className="flex min-h-10 items-center justify-between gap-3 border-b pb-1">
                      <Label htmlFor={"lg-" + group} className="font-medium">{title}</Label>
                      <Switch id={"lg-" + group} disabled={day} checked={onCount === items.length} aria-label={title + ": все"} onCheckedChange={(v) => setLightGroup(group, v)} />
                    </div>
                    {items.map((f) => (
                      <div key={f.id} className="flex min-h-10 items-center justify-between gap-3 pl-1">
                        <Label htmlFor={"lf-" + f.id} className="min-w-0 truncate font-normal">{f.label}</Label>
                        <Switch id={"lf-" + f.id} disabled={day} checked={!offSet.has(f.id)} onCheckedChange={() => toggleLight(f.id)} />
                      </div>
                    ))}
                  </section>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/** Кнопка «Свет» поверх вьюпорта — рядом с инструментами вида. */
export function LightPanelButton({ className }: { className?: string }) {
  const mobile = useIsMobile()
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button variant="outline" size="icon" aria-label="Свет" className={className}><LampIcon /></Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Свет</TooltipContent>
      </Tooltip>
      <PopoverContent side={mobile ? "bottom" : "left"} align="start" collisionPadding={8} className="max-h-[calc(100dvh-5rem)] w-72 max-w-[calc(100vw-16px)] overflow-y-auto"><LightPanel /></PopoverContent>
    </Popover>
  )
}
