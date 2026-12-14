import { BoxIcon, DownloadIcon, EllipsisIcon, FolderOpenIcon, FootprintsIcon, ApertureIcon, ImageIcon, LayoutPanelLeftIcon, MapIcon, Redo2Icon, RotateCcwIcon, Undo2Icon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Kbd } from "@/components/ui/kbd"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { exportJson, exportPng, importJson, resetDemo } from "@/store/actions"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { selectCanRedo, selectCanUndo, useProject, useUi, type ViewMode } from "@/store"
import { LightingSwitch, StyleSwitch } from "./StyleLightControls"
import { lockPointer } from "@/engine/runtime"
import { useMedia } from "@/hooks/useMedia"

const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches

export function ModeSwitch({ compact = false }: { compact?: boolean }) {
  const mode = useUi((s) => s.mode)
  const setMode = useUi((s) => s.setMode)
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={mode}
      onValueChange={(v) => {
        if (!v) return
        // Pointer lock разрешён только в обработчике клика — берём его сразу, если 3D-сцена уже открыта.
        if (v === "walk" && !coarse) lockPointer()
        setMode(v as ViewMode)
      }}
      aria-label="Режим просмотра"
      className={compact ? "bg-background" : undefined}
    >
      <ToggleGroupItem value="plan" aria-label="План" className={compact ? "size-11" : undefined}><MapIcon />{!compact && "План"}</ToggleGroupItem>
      <ToggleGroupItem value="3d" aria-label="3D" className={compact ? "size-11" : undefined}><BoxIcon />{!compact && "3D"}</ToggleGroupItem>
      <ToggleGroupItem value="walk" aria-label="Прогулка" className={compact ? "size-11" : undefined}><FootprintsIcon />{!compact && "Прогулка"}</ToggleGroupItem>
    </ToggleGroup>
  )
}

export function VariantTabs() {
  const order = useProject((s) => s.project.variantOrder)
  const names = useProject((s) => s.project.variants)
  const active = useProject((s) => s.activeVariantId)
  const set = useProject((s) => s.setActiveVariant)
  return (
    <Tabs value={active} onValueChange={set}>
      <TabsList aria-label="Планировка">
        {order.map((id) => (
          <TabsTrigger key={id} value={id} className="min-w-10 max-md:h-10">{names[id].name.replace(/^Вариант\s*/i, "") || id}</TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}

export function UndoRedo() {
  const canUndo = useProject(selectCanUndo)
  const canRedo = useProject(selectCanRedo)
  const undo = useProject((s) => s.undo)
  const redo = useProject((s) => s.redo)
  const run = (fn: () => string | null, verb: string) => () => {
    const label = fn()
    if (label) toast(`${verb}: ${label}`, { duration: 2000 })
  }
  return (
    <div className="flex items-center gap-1">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" className="max-md:size-11" aria-label="Отменить" disabled={!canUndo} onClick={run(undo, "Отменено")}><Undo2Icon /></Button>
        </TooltipTrigger>
        <TooltipContent>Отменить <Kbd>Ctrl Z</Kbd></TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" className="max-md:size-11" aria-label="Повторить" disabled={!canRedo} onClick={run(redo, "Возвращено")}><Redo2Icon /></Button>
        </TooltipTrigger>
        <TooltipContent>Повторить <Kbd>Ctrl Shift Z</Kbd></TooltipContent>
      </Tooltip>
    </div>
  )
}

function ProjectMenu({ mobile, stylesInMenu = mobile }: { mobile: boolean; stylesInMenu?: boolean }) {
  const mode = useUi((s) => s.mode)
  const setPhotoOpen = useUi((s) => s.setPhotoOpen)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Меню проекта" className="max-md:size-11"><EllipsisIcon /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {stylesInMenu && (
          <div className="flex flex-col gap-2 p-1 pb-2" onKeyDown={(e) => e.key !== "Escape" && e.key !== "Tab" && e.stopPropagation()}>
            <StyleSwitch large className="w-full" />
            <LightingSwitch withText className="w-full" />
          </div>
        )}
        {stylesInMenu && <DropdownMenuSeparator />}
        <DropdownMenuItem onSelect={exportPng}><ImageIcon />Скачать картинку</DropdownMenuItem>
        <DropdownMenuItem disabled={mode === "plan"} onSelect={() => setPhotoOpen(true)}><ApertureIcon />Фото-рендер…</DropdownMenuItem>
        <DropdownMenuItem onSelect={exportJson}><DownloadIcon />Скачать проект</DropdownMenuItem>
        <DropdownMenuItem onSelect={importJson}><FolderOpenIcon />Открыть проект…</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={resetDemo}><RotateCcwIcon />Вернуть демо-квартиру</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function Header({ mobile }: { mobile: boolean }) {
  const name = useProject((s) => s.project.name)
  const toggleLeft = useUi((s) => s.toggleLeft)
  // С 4 стилями шапка помещается от ~1100 px; на 768–1099 px стиль выбирают в меню проекта.
  const narrow = useMedia("(max-width: 1099px)")
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background px-2 md:h-12 md:gap-3 md:px-3">
      {!mobile && (
        <Button variant="ghost" size="icon" aria-label="Каталог" onClick={toggleLeft}><LayoutPanelLeftIcon /></Button>
      )}
      {!mobile && <h1 className="truncate text-sm font-medium">{name}</h1>}
      <VariantTabs />
      {!mobile && !narrow && <StyleSwitch />}
      {!mobile && <LightingSwitch />}
      {!mobile && <div className="mx-auto"><ModeSwitch /></div>}
      <div className="ml-auto flex items-center gap-0.5">
        <UndoRedo />
        <ProjectMenu mobile={mobile} stylesInMenu={mobile || narrow} />
      </div>
    </header>
  )
}
