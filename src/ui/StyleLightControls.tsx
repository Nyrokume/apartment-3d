import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import { LampIcon, MoonIcon, SunIcon, SunsetIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { STYLE_IDS, STYLE_LABELS, isStyleId, type StyleId } from "@/domain/styleId"
import { LIGHTING_MODES, LIGHTING_LABELS, isLightingMode, type LightingMode } from "@/domain/lightingMode"
import { getFixtureVersion, getLightGroupLabels, refreshFixtures, subscribeFixtures, type LightFixture } from "@/engine/styleBridge"
import { selectLighting, selectLightsOff, selectStyle, useProject } from "@/store"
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
      className={className}
    >
      {STYLE_IDS.map((id) => (
        <ToggleGroupItem key={id} value={id} aria-label={STYLE_LABELS[id]} className={large ? "h-10 flex-1" : undefined}>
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

function useFixtures(variantId: string) {
  const [state, setState] = useState<{ list: LightFixture[]; labels: Record<string, string> }>({ list: [], labels: {} })
  const version = useSyncExternalStore(subscribeFixtures, getFixtureVersion, () => 0)
  useEffect(() => {
    let alive = true
    void Promise.all([refreshFixtures(variantId), getLightGroupLabels()]).then(([list, labels]) => {
      if (alive) setState({ list, labels })
    })
    return () => {
      alive = false
    }
  }, [variantId, version])
  return state
}

/** Содержимое панели «Свет»: группы светильников активного варианта, выключатель у каждого и у группы. */
export function LightPanel() {
  const variantId = useProject((s) => s.activeVariantId)
  const lighting = useProject(selectLighting)
  const off = useProject(selectLightsOff)
  const toggleLight = useProject((s) => s.toggleLight)
  const setLightGroup = useProject((s) => s.setLightGroup)
  const setAllLights = useProject((s) => s.setAllLights)
  const { list, labels } = useFixtures(variantId)
  const offSet = useMemo(() => new Set(off), [off])
  const groups = useMemo(() => {
    const m = new Map<string, LightFixture[]>()
    for (const f of list) m.set(f.group, [...(m.get(f.group) ?? []), f])
    return [...m.entries()]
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
      {list.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-center text-sm text-muted-foreground">Светильников пока нет</p>
      ) : (
        <>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="flex-1 max-md:h-10" disabled={day || allOn} onClick={() => setAllLights(true)}>Включить все</Button>
            <Button variant="outline" size="sm" className="flex-1 max-md:h-10" disabled={day || allOff} onClick={() => setAllLights(false)}>Выключить все</Button>
          </div>
          <ScrollArea className="max-h-[50dvh]">
            <div className="flex flex-col gap-4 pr-3">
              {groups.map(([group, items]) => {
                const onCount = items.filter((f) => !offSet.has(f.id)).length
                const title = labels[group] || group || "Светильники"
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
          </ScrollArea>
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
      <PopoverContent side={mobile ? "bottom" : "left"} align="start" collisionPadding={8} className="w-72 max-w-[calc(100vw-16px)]"><LightPanel /></PopoverContent>
    </Popover>
  )
}
