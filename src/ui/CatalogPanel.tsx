import { useMemo, useState } from "react"
import { SearchIcon } from "lucide-react"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { catalog } from "@/data"
import type { CatalogCategory, CatalogEntry } from "@/domain/types"
import { addCatalogItem } from "@/store/actions"
import { useThumbs } from "@/store/thumbStore"

const CATEGORIES: { id: CatalogCategory | "all"; name: string }[] = [
  { id: "all", name: "Все" },
  { id: "living", name: "Комната" },
  { id: "kitchen", name: "Кухня" },
  { id: "hall", name: "Прихожая" },
  { id: "bath", name: "Санузел" },
  { id: "decor", name: "Свет и декор" },
  { id: "workspace", name: "Рабочее место" },
]

const cm = (m: number) => Math.round(m * 100)

export function CatalogPanel({ onAdded }: { onAdded?: () => void }) {
  const [q, setQ] = useState("")
  const [cat, setCat] = useState<string>("all")

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return Object.values(catalog).filter(
      (e) => (cat === "all" || e.category === cat) && (!needle || e.name.toLowerCase().includes(needle) || e.tags.some((t) => t.includes(needle))),
    )
  }, [q, cat])

  const thumbs = useThumbs((s) => s.thumbs)
  const add = (e: CatalogEntry) => {
    addCatalogItem(e)
    onAdded?.()
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <InputGroup>
        <InputGroupAddon><SearchIcon /></InputGroupAddon>
        <InputGroupInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Диван, стол, лампа" aria-label="Поиск по каталогу" type="search" />
      </InputGroup>
      <ScrollArea className="-mx-1 shrink-0">
        <ToggleGroup type="single" value={cat} onValueChange={(v) => v && setCat(v)} variant="outline" size="sm" className="w-max px-1 pb-2" aria-label="Категория">
          {CATEGORIES.map((c) => <ToggleGroupItem key={c.id} value={c.id} className="max-md:h-11">{c.name}</ToggleGroupItem>)}
        </ToggleGroup>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
      <ScrollArea className="min-h-0 flex-1">
        {list.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>Ничего не нашлось</EmptyTitle>
              <EmptyDescription>Попробуйте другое слово или категорию «Все».</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-2 pb-3 pr-3">
            {list.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => add(e)}
                  className="flex w-full flex-col gap-1 rounded-lg border bg-card p-2 text-left text-card-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="grid aspect-[4/3] place-items-center overflow-hidden rounded-md bg-muted">
                    {thumbs[e.id] ? <img src={thumbs[e.id]} alt="" className="size-full object-contain" draggable={false} /> : <Skeleton className="size-full" />}
                  </span>
                  <span className="line-clamp-2 min-h-10 text-sm font-medium leading-5">{e.name}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">{cm(e.size.w)}×{cm(e.size.d)}×{cm(e.size.h)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </ScrollArea>
    </div>
  )
}
