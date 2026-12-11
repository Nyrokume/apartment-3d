import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { BoxIcon, EyeOffIcon, ListIcon, SlidersHorizontalIcon, SunIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { useIsMobile } from "@/hooks/useMedia"
import { Plan2D } from "@/scene/Plan2D"
import { selectActiveVariant, useProject, useUi, type SheetTab } from "@/store"
import { CatalogPanel } from "./CatalogPanel"
import { ContextPanel } from "./ContextPanel"
import { Header, ModeSwitch } from "./Header"
import { Preloader } from "./Preloader"
import { PropertiesPanel } from "./PropertiesPanel"
import { useShortcuts } from "./useShortcuts"
import { ViewportTools, ViewSettings } from "./ViewControls"
import { WalkHint } from "./WalkHint"
import { catalog } from "@/data"
import { startAutosave } from "@/store/actions"

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="grid size-full place-items-center p-6 text-center">
        <div className="flex max-w-sm flex-col items-center gap-3">
          <p className="text-base font-medium">3D-вид не запустился</p>
          <p className="text-sm text-muted-foreground">Браузер не дал WebGL. План и каталог работают — переключитесь на «План» или обновите страницу.</p>
          <Button variant="outline" onClick={() => location.reload()}>Обновить</Button>
        </div>
      </div>
    )
  }
}

// 3D-чанк грузится отдельно: оболочка и 2D-план работают, пока он качается (и без WebGL).
const coarsePointer = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches

// Диалог фото-рендера (radix radio/progress) грузится при первом открытии.
const PhotoDialog = lazy(() => import("./PhotoDialog").then((m) => ({ default: m.PhotoDialog })))

const Viewport3D = lazy(() => import("@/scene/Viewport3D").then((m) => ({ default: m.Viewport3D })))

function Viewport({ onReady, mobile }: { onReady: () => void; mobile: boolean }) {
  const mode = useUi((s) => s.mode)
  const photoOpen = useUi((s) => s.photoOpen)
  useEffect(() => {
    if (mode === "plan") onReady()
  }, [mode, onReady])
  return (
    <div className="relative size-full overflow-hidden bg-muted">
      {mode === "plan" ? <Plan2D /> : (
        <SceneBoundary>
          <Suspense fallback={<Skeleton className="size-full rounded-none" />}>
            <Viewport3D onReady={onReady} />
          </Suspense>
        </SceneBoundary>
      )}
      <ViewportTools mobile={mobile} />
      {mode === "walk" && !mobile && !coarsePointer && <WalkHint />}
      {photoOpen && (
        <Suspense fallback={null}>
          <PhotoDialog />
        </Suspense>
      )}
      <ContextPanel />
    </div>
  )
}

function LeftPanel({ onAdded }: { onAdded?: () => void }) {
  return (
    <Tabs defaultValue="catalog" className="flex h-full min-h-0 flex-col gap-3 p-3">
      <TabsList className="w-full">
        <TabsTrigger value="catalog">Каталог</TabsTrigger>
        <TabsTrigger value="objects">Объекты</TabsTrigger>
      </TabsList>
      <TabsContent value="catalog" className="flex min-h-0 flex-1 flex-col"><CatalogPanel onAdded={onAdded} /></TabsContent>
      <TabsContent value="objects" className="min-h-0 flex-1"><ObjectList /></TabsContent>
    </Tabs>
  )
}

function ObjectList() {
  const map = useProject((s) => selectActiveVariant(s).items)
  const apply = useProject((s) => s.apply)
  const vid = useProject((s) => s.activeVariantId)
  const items = useMemo(() => Object.values(map).sort((a, b) => (catalog[a.catalogId]?.name ?? "").localeCompare(catalog[b.catalogId]?.name ?? "", "ru")), [map])
  const select = useUi((s) => s.select)
  const selId = useUi((s) => (s.selection?.kind === "item" ? s.selection.id : null))
  return (
    <ScrollArea className="h-full">
      <ul className="flex flex-col pb-3 pr-3">
        {items.map((it) => (
          <li key={it.id} className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => select({ kind: "item", id: it.id })}
              aria-current={selId === it.id}
              className="min-h-11 min-w-0 flex-1 truncate rounded-md px-2 text-left text-sm hover:bg-muted aria-[current=true]:bg-muted aria-[current=true]:font-medium md:min-h-9 data-[hidden=true]:text-muted-foreground"
              data-hidden={!!it.hidden}
            >
              {catalog[it.catalogId]?.name ?? it.catalogId}
            </button>
            {it.hidden && (
              <Button variant="ghost" size="icon" aria-label="Показать" className="max-md:size-11" onClick={() => apply("Показ", (d) => { d.variants[vid].items[it.id].hidden = false })}>
                <EyeOffIcon />
              </Button>
            )}
          </li>
        ))}
      </ul>
    </ScrollArea>
  )
}

type SheetSize = "peek" | "half" | "full"
const SHEET_H: Record<SheetSize, string> = {
  peek: "64px",
  half: "min(46dvh, 420px)",
  full: "calc(100dvh - 56px - 56px - env(safe-area-inset-bottom) - 8px)",
}
const TITLES: Record<Exclude<SheetTab, null>, string> = { catalog: "Каталог", objects: "Объекты", props: "Свойства", view: "Вид" }

/**
 * Нижняя панель телефона: стоит над таб-баром (никогда его не перекрывает), три высоты.
 * Своя, а не vaul: у vaul видимая часть контента зависела от сдвига всей панели, и карточки уезжали под край.
 */
function MobileSheet() {
  const sheet = useUi((s) => s.sheet)
  const setSheet = useUi((s) => s.setSheet)
  const [size, setSize] = useState<SheetSize>("half")
  const drag = useRef<{ y: number; size: SheetSize } | null>(null)
  useEffect(() => {
    if (sheet) setSize((s) => (s === "peek" ? "half" : s))
  }, [sheet])
  if (!sheet) return null
  const order: SheetSize[] = ["peek", "half", "full"]
  const onDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { y: e.clientY, size }
  }
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    const dy = e.clientY - d.y
    const i = order.indexOf(d.size)
    if (Math.abs(dy) < 8) setSize(order[(i + 1) % 3])
    else if (dy < 0) setSize(order[Math.min(2, i + 1)])
    else if (i === 0) setSheet(null)
    else setSize(order[i - 1])
  }
  return (
    <section
      aria-label={TITLES[sheet]}
      className="fixed inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom))] z-40 flex flex-col overflow-hidden rounded-t-xl border-t bg-background shadow-[0_-8px_24px_rgba(0,0,0,0.08)] transition-[height] duration-200 ease-out motion-reduce:transition-none"
      style={{ height: SHEET_H[size] }}
    >
      <div className="flex h-16 shrink-0 touch-none items-center gap-2 px-2" onPointerDown={onDown} onPointerUp={onUp}>
        <button type="button" aria-label={size === "full" ? "Свернуть панель" : "Развернуть панель"} className="flex h-11 flex-1 flex-col items-start justify-center gap-1 px-2 text-left">
          <span aria-hidden className="mx-auto h-1 w-10 rounded-full bg-muted-foreground/30" />
          <span className="text-base font-medium">{TITLES[sheet]}</span>
        </button>
        <Button variant="ghost" size="icon" className="size-11" aria-label="Закрыть" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onClick={() => setSheet(null)}>
          <XIcon />
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden" hidden={size === "peek"}>
        {sheet === "catalog" && <div className="flex h-full flex-col px-3"><CatalogPanel onAdded={() => setSheet(null)} /></div>}
        {sheet === "objects" && <div className="h-full pl-3"><ObjectList /></div>}
        {sheet === "props" && <PropertiesPanel />}
        {sheet === "view" && <div className="h-full overflow-auto px-4 pb-4"><ViewSettings /></div>}
      </div>
    </section>
  )
}

function TabBar() {
  const sheet = useUi((s) => s.sheet)
  const setSheet = useUi((s) => s.setSheet)
  const hasSel = useUi((s) => s.selection !== null)
  const tabs: { id: Exclude<SheetTab, null>; label: string; icon: React.ReactNode }[] = [
    { id: "catalog", label: "Каталог", icon: <BoxIcon /> },
    { id: "objects", label: "Объекты", icon: <ListIcon /> },
    { id: "props", label: "Свойства", icon: <SlidersHorizontalIcon /> },
    { id: "view", label: "Вид", icon: <SunIcon /> },
  ]
  return (
    <nav aria-label="Панели" className="fixed inset-x-0 bottom-0 z-[60] grid h-[calc(56px+env(safe-area-inset-bottom))] grid-cols-4 border-t bg-background pb-[env(safe-area-inset-bottom)]">
      {tabs.map((t) => (
        <Button
          key={t.id}
          variant="ghost"
          aria-pressed={sheet === t.id}
          onClick={() => setSheet(sheet === t.id ? null : t.id)}
          className="h-14 flex-col gap-0.5 rounded-none text-xs data-[active=true]:text-foreground aria-pressed:bg-muted [&_svg]:size-5"
          data-active={sheet === t.id || (t.id === "props" && hasSel)}
        >
          {t.icon}
          {t.label}
        </Button>
      ))}
    </nav>
  )
}

export function AppShell() {
  const mobile = useIsMobile()
  const leftOpen = useUi((s) => s.leftOpen)
  const [ready, setReady] = useState(false)
  const markReady = useMemo(() => () => setReady(true), [])
  const mode = useUi((s) => s.mode)
  const selection = useUi((s) => s.selection)
  const setSheet = useUi((s) => s.setSheet)
  useShortcuts()
  useEffect(() => startAutosave(), [])
  useEffect(() => {
    const t = setTimeout(() => {
      import("@/engine/thumbs").then((m) => {
        m.renderSwatches()
        return m.renderThumbs()
      }).catch(() => {})
    }, 600)
    return () => clearTimeout(t)
  }, [])
  // на телефоне выбор предмета/комнаты сразу открывает «Свойства», прогулка прячет панель
  useEffect(() => {
    const cur = useUi.getState().sheet
    if (mobile && selection && cur !== null && cur !== "props") setSheet("props")
  }, [mobile, selection, setSheet])
  useEffect(() => {
    if (mobile && mode === "walk") setSheet(null)
  }, [mobile, mode, setSheet])
  return (
    <TooltipProvider delayDuration={400}>
      <div className="flex h-dvh flex-col bg-background">
        <Header mobile={mobile} />
        {mobile ? (
          <>
            <main className="relative min-h-0 flex-1 pb-[calc(56px+env(safe-area-inset-bottom))]">
              <Viewport onReady={markReady} mobile />
              <div className="absolute left-3 top-3 z-10"><ModeSwitch compact /></div>
            </main>
            <MobileSheet />
            <TabBar />
          </>
        ) : (
          <ResizablePanelGroup orientation="horizontal" className="min-h-0 flex-1">
            {leftOpen && (
              <>
                <ResizablePanel id="left" defaultSize="22%" minSize="240px" maxSize="420px"><LeftPanel /></ResizablePanel>
                <ResizableHandle />
              </>
            )}
            <ResizablePanel id="center" minSize="320px"><Viewport onReady={markReady} mobile={false} /></ResizablePanel>
            <ResizableHandle />
            <ResizablePanel id="right" defaultSize="22%" minSize="240px" maxSize="400px"><PropertiesPanel /></ResizablePanel>
          </ResizablePanelGroup>
        )}
      </div>
      <Toaster position={mobile ? "top-center" : "bottom-center"} offset={mobile ? 64 : undefined} />
      <Preloader ready={ready} />
    </TooltipProvider>
  )
}
