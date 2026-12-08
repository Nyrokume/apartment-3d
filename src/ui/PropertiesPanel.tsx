import { useMemo } from "react"
import { CopyIcon, RotateCcwIcon, RotateCwIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { builtinMaterials, catalog, materialColor } from "@/data"
import { roomArea } from "@/domain/geometry"
import { selectActiveVariant, useProject, useUi } from "@/store"
import { useThumbs } from "@/store/thumbStore"
import { duplicateItem } from "@/store/actions"

const fmt = (n: number) => n.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const FURNITURE_SWATCHES = Object.values(builtinMaterials).filter((m) => m.id.startsWith("fm:"))
const FLOORS = Object.values(builtinMaterials).filter((m) => m.id.startsWith("fl:"))
const WALLS = Object.values(builtinMaterials).filter((m) => m.id.startsWith("wl:") && m.name !== "Своя отделка")
const CEILINGS = [
  { c: "#ffffff", n: "Белый" },
  { c: "#f4f2ee", n: "Молочный" },
  { c: "#ece4d8", n: "Тёплый белый" },
  { c: "#d6cdc0", n: "Грейдж" },
  { c: "#4b4c4e", n: "Графит" },
]

function MaterialGrid({ label, list, value, onPick }: { label: string; list: { id: string; name: string }[]; value: string; onPick: (id: string) => void }) {
  const sw = useThumbs((s) => s.swatches)
  return (
    <div className="flex flex-col gap-2">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <ToggleGroup type="single" value={value} onValueChange={(v) => v && onPick(v)} className="grid grid-cols-5 gap-1.5" spacing={1} aria-label={label}>
        {list.map((m) => (
          <ToggleGroupItem
            key={m.id}
            value={m.id}
            aria-label={m.name}
            title={m.name}
            className="aspect-square h-auto min-h-11 w-full rounded-md border p-0 data-[state=on]:ring-2 data-[state=on]:ring-ring data-[state=on]:ring-offset-2 data-[state=on]:ring-offset-background"
            style={{ background: sw[m.id] ?? materialColor(m.id) }}
          />
        ))}
      </ToggleGroup>
    </div>
  )
}

function RoomProps({ id }: { id: string }) {
  const room = useProject((s) => selectActiveVariant(s).plan.rooms[id])
  const apply = useProject((s) => s.apply)
  const vid = useProject((s) => s.activeVariantId)
  if (!room) return null
  const set = (label: string, fn: (r: typeof room) => void) => apply(label, (d) => { fn(d.variants[vid].plan.rooms[id]) })
  return (
    <div className="flex flex-col gap-5 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="truncate text-base font-medium">{room.name}</h2>
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">{fmt(roomArea(room))} м²</span>
      </div>
      <MaterialGrid label="Пол" list={FLOORS} value={room.floor.materialId} onPick={(m) => set("Пол", (r) => { r.floor.materialId = m; delete r.floor.tint })} />
      <MaterialGrid label="Стены" list={WALLS} value={room.walls.materialId} onPick={(m) => set("Стены", (r) => { r.walls.materialId = m; delete r.walls.tint })} />
      <div className="flex flex-col gap-2">
        <Label className="text-xs text-muted-foreground">Потолок</Label>
        <ToggleGroup type="single" value={room.ceiling.color} onValueChange={(v) => v && set("Потолок", (r) => { r.ceiling.color = v })} className="grid grid-cols-5 gap-1.5" spacing={1} aria-label="Потолок">
          {CEILINGS.map((c) => (
            <ToggleGroupItem key={c.c} value={c.c} aria-label={c.n} title={c.n} className="aspect-square h-auto min-h-11 w-full rounded-md border p-0 data-[state=on]:ring-2 data-[state=on]:ring-ring data-[state=on]:ring-offset-2 data-[state=on]:ring-offset-background" style={{ background: c.c }} />
          ))}
        </ToggleGroup>
      </div>
    </div>
  )
}

function NumberField({ label, unit, value, onCommit }: { label: string; unit: string; value: number; onCommit: (v: number) => void }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <InputGroup>
        <InputGroupInput
          key={value}
          type="number"
          inputMode="decimal"
          defaultValue={value}
          className="tabular-nums"
          onBlur={(e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v) && v !== value) onCommit(v) }}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        <InputGroupAddon align="inline-end"><InputGroupText>{unit}</InputGroupText></InputGroupAddon>
      </InputGroup>
    </div>
  )
}

function ItemProps({ id }: { id: string }) {
  const item = useProject((s) => selectActiveVariant(s).items[id])
  const apply = useProject((s) => s.apply)
  const rotate = useProject((s) => s.rotateItem)
  const remove = useProject((s) => s.removeItem)
  const setMat = useProject((s) => s.setItemMaterial)
  const select = useUi((s) => s.select)
  const vid = useProject((s) => s.activeVariantId)
  if (!item) return null
  const entry = catalog[item.catalogId]
  const set = (label: string, fn: (it: typeof item) => void) => apply(label, (d) => { fn(d.variants[vid].items[id]) })
  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="truncate text-base font-medium">{entry?.name ?? item.catalogId}</h2>
        <div className="flex shrink-0 gap-1">
          <Button variant="ghost" size="icon" aria-label="Дублировать" className="max-md:size-11" onClick={() => duplicateItem(id)}><CopyIcon /></Button>
          <Button variant="ghost" size="icon" aria-label="Удалить" className="max-md:size-11" onClick={() => { remove(id); select(null) }}><Trash2Icon /></Button>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <NumberField label="Ширина" unit="см" value={Math.round(item.size.w * 100)} onCommit={(v) => set("Размер", (it) => { it.size.w = v / 100 })} />
        <NumberField label="Глубина" unit="см" value={Math.round(item.size.d * 100)} onCommit={(v) => set("Размер", (it) => { it.size.d = v / 100 })} />
        <NumberField label="Высота" unit="см" value={Math.round(item.size.h * 100)} onCommit={(v) => set("Размер", (it) => { it.size.h = v / 100 })} />
        <NumberField label="X" unit="м" value={item.x} onCommit={(v) => set("Положение", (it) => { it.x = v })} />
        <NumberField label="Y" unit="м" value={item.y} onCommit={(v) => set("Положение", (it) => { it.y = v })} />
        <NumberField label="Подъём" unit="см" value={Math.round(item.elevation * 100)} onCommit={(v) => set("Положение", (it) => { it.elevation = v / 100 })} />
      </div>
      <div className="flex items-end gap-2">
        <NumberField label="Поворот" unit="°" value={item.rotation} onCommit={(v) => set("Поворот", (it) => { it.rotation = v })} />
        <Button variant="outline" size="icon" className="max-md:size-11" aria-label="Повернуть на −90°" onClick={() => rotate(id, -90)}><RotateCcwIcon /></Button>
        <Button variant="outline" size="icon" className="max-md:size-11" aria-label="Повернуть на +90°" onClick={() => rotate(id, 90)}><RotateCwIcon /></Button>
      </div>
      <Separator />
      {entry && Object.entries(entry.slots).map(([slot, def]) => (
        <div key={slot} className="flex flex-col gap-2">
          <Label className="text-xs text-muted-foreground">{def.label}</Label>
          <ToggleGroup type="single" value={item.materials[slot] ?? def.default} onValueChange={(v) => v && setMat(id, slot, v)} className="flex-wrap" spacing={1} aria-label={def.label}>
            {FURNITURE_SWATCHES.map((m) => (
              <ToggleGroupItem key={m.id} value={m.id} aria-label={m.name} title={m.name} className="size-8 min-w-8 rounded-full border p-0 max-md:size-11 data-[state=on]:ring-2 data-[state=on]:ring-ring data-[state=on]:ring-offset-2 data-[state=on]:ring-offset-background" style={{ background: materialColor(m.id) }} />
            ))}
          </ToggleGroup>
        </div>
      ))}
    </div>
  )
}

function ApartmentSummary() {
  const planRooms = useProject((s) => selectActiveVariant(s).plan.rooms)
  const rooms = useMemo(() => Object.values(planRooms), [planRooms])
  const select = useUi((s) => s.select)
  if (rooms.length === 0)
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>Пока ни одной комнаты</EmptyTitle>
          <EmptyDescription>Откройте файл проекта или верните демо-квартиру в меню.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    )
  const total = rooms.reduce((s, r) => s + roomArea(r), 0)
  return (
    <div className="flex flex-col gap-2 p-4">
      <h2 className="text-base font-medium">Квартира · {fmt(total)} м²</h2>
      <ul className="flex flex-col">
        {rooms.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => select({ kind: "room", id: r.id })} className="flex min-h-11 w-full items-center justify-between rounded-md px-2 text-left text-sm hover:bg-muted md:min-h-9">
              <span>{r.name}</span>
              <span className="tabular-nums">{fmt(roomArea(r))} м²</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function PropertiesPanel() {
  const selection = useUi((s) => s.selection)
  return (
    <ScrollArea className="h-full">
      {selection?.kind === "item" ? <ItemProps id={selection.id} /> : selection?.kind === "room" ? <RoomProps id={selection.id} /> : <ApartmentSummary />}
    </ScrollArea>
  )
}
