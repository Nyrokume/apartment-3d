import { toast } from "sonner"
import { interiorPoint, planBounds, roomArea } from "@/domain/geometry"
import { SCHEMA_VERSION, type CatalogEntry, type Project } from "@/domain/types"
import { normalizeProject } from "@/domain/normalizeProject"
import { createDemoProject } from "@/data"
import { engine } from "@/engine/runtime"
import { selectActiveVariant, STORAGE_KEY, useProject } from "./index"
import { useUi } from "./uiStore"

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

/** Новый предмет — в центр выбранной комнаты или в свободную точку внутри квартиры. */
export function addCatalogItem(e: CatalogEntry) {
  const s = useProject.getState()
  const v = selectActiveVariant(s)
  const sel = useUi.getState().selection
  const rooms = Object.values(v.plan.rooms).sort((a, b) => roomArea(b) - roomArea(a))
  const room = (sel?.kind === "room" && v.plan.rooms[sel.id]) || rooms[0]
  let x: number, y: number
  if (room) [x, y] = interiorPoint(room)
  else {
    const b = planBounds(v.plan)
    x = (b.minX + b.maxX) / 2
    y = (b.minY + b.maxY) / 2
  }
  const id = uid("n")
  s.addItem({ id, catalogId: e.id, x: +x.toFixed(2), y: +y.toFixed(2), elevation: e.elevation, rotation: 0, size: { ...e.size }, materials: {} })
  useUi.getState().select({ kind: "item", id })
}

export function duplicateItem(id: string) {
  const s = useProject.getState()
  const it = selectActiveVariant(s).items[id]
  if (!it) return
  const nid = uid(`${it.catalogId}-`)
  s.apply("Дублирование", (d) => {
    d.variants[s.activeVariantId].items[nid] = { ...it, id: nid, x: +(it.x + 0.3).toFixed(2), y: +(it.y + 0.3).toFixed(2), hidden: false, materials: { ...it.materials }, size: { ...it.size } }
  })
  useUi.getState().select({ kind: "item", id: nid })
}

export function removeSelected() {
  const sel = useUi.getState().selection
  if (sel?.kind !== "item") return
  useProject.getState().removeItem(sel.id)
  useUi.getState().select(null)
}

// ---------- сохранение ----------
let timer: ReturnType<typeof setTimeout> | undefined
export function startAutosave() {
  return useProject.subscribe((s, prev) => {
    if (s.project === prev.project) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(useProject.getState().project))
        useProject.getState().markSaved()
      } catch {
        toast.error("Не получилось сохранить в браузере — скачайте файл проекта")
      }
    }, 500)
  })
}

function download(name: string, href: string) {
  const a = document.createElement("a")
  a.href = href
  a.download = name
  a.click()
}

export function exportJson() {
  const p = useProject.getState().project
  const url = URL.createObjectURL(new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }))
  download("kvartira.json", url)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function importJson() {
  const input = document.createElement("input")
  input.type = "file"
  input.accept = "application/json,.json"
  input.onchange = async () => {
    const f = input.files?.[0]
    if (!f) return
    try {
      const p = JSON.parse(await f.text()) as Project
      if (p?.schemaVersion !== SCHEMA_VERSION || !p.variants || !p.variantOrder?.length) throw new Error("schema")
      useProject.getState().load(normalizeProject(p))
      useUi.getState().select(null)
      toast.success(`Открыт проект «${p.name}»`)
    } catch {
      toast.error("Это не файл проекта или он из другой версии")
    }
  }
  input.click()
}

export function exportPng() {
  const ui = useUi.getState()
  if (ui.mode === "plan") {
    const svg = document.querySelector<SVGSVGElement>('svg[aria-label="План квартиры"]')
    if (!svg) return
    const r = svg.getBoundingClientRect()
    const clone = svg.cloneNode(true) as SVGSVGElement
    clone.setAttribute("width", String(r.width * 2))
    clone.setAttribute("height", String(r.height * 2))
    const img = new Image()
    img.onload = () => {
      const c = document.createElement("canvas")
      c.width = r.width * 2
      c.height = r.height * 2
      const ctx = c.getContext("2d")!
      ctx.fillStyle = "#f3f1ec"
      ctx.fillRect(0, 0, c.width, c.height)
      ctx.drawImage(img, 0, 0)
      download("plan.png", c.toDataURL("image/png"))
    }
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(inlineStyles(svg, clone))}`
    return
  }
  const url = engine.capture?.()
  if (url) download("kvartira.png", url)
}

/** Копирует вычисленные fill/stroke из живого SVG в клон, чтобы картинка совпала с экраном. */
function inlineStyles(src: SVGSVGElement, dst: SVGSVGElement) {
  const a = src.querySelectorAll<SVGElement>("*"), b = dst.querySelectorAll<SVGElement>("*")
  a.forEach((el, i) => {
    const cs = getComputedStyle(el)
    const t = b[i]
    if (!t) return
    for (const k of ["fill", "stroke", "fill-opacity", "stroke-opacity", "font-family", "font-weight", "font-size"]) t.style.setProperty(k, cs.getPropertyValue(k))
    t.removeAttribute("class")
  })
  return new XMLSerializer().serializeToString(dst)
}

export function resetDemo() {
  useProject.getState().load(createDemoProject())
  useUi.getState().select(null)
  toast("Демо-квартира восстановлена")
}
