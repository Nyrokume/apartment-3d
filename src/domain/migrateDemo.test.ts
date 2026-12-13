import { describe, expect, it } from "vitest"
import { createDemoProject } from "@/data"
import { DEMO_REV, DEMO_STEPS, migrateDemo, planHash } from "./migrateDemo"
import { normalizeProject } from "./normalizeProject"
import type { Item, Project } from "./types"

type Patch = { add: Record<string, Item>; remove: Record<string, Item>; change: Record<string, { was: Record<string, unknown>; now: Record<string, unknown> }> }

/** Сохранение ревизии rev: текущие данные демо, откатанные обратными шагами. */
function savedAt(rev: number): Project {
  const p = structuredClone(createDemoProject()) as Project
  for (const step of [...DEMO_STEPS].reverse()) {
    if (step.rev <= rev) break
    for (const vid of ["A", "B"]) {
      const patch = step[vid] as unknown as Patch
      const items = p.variants[vid].items as Record<string, Item>
      for (const id of Object.keys(patch.add)) delete items[id]
      for (const [id, it] of Object.entries(patch.remove)) items[id] = structuredClone(it)
      for (const [id, ch] of Object.entries(patch.change)) {
        const it = items[id] as unknown as Record<string, unknown>
        for (const [k, was] of Object.entries(ch.was)) {
          if (was == null) delete it[k]
          else it[k] = structuredClone(was)
        }
      }
    }
  }
  if (rev <= 1) delete p.demoRev
  else p.demoRev = rev
  return p
}

const ws = (p: Project, v: string) => Object.values(p.variants[v].items).filter((i) => i.catalogId.startsWith("ws_"))
const room = (p: Project, v: string, x: number, y: number) => {
  const inside = (poly: readonly (readonly [number, number])[]) => {
    let c = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j]
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
    }
    return c
  }
  return Object.values(p.variants[v].plan.rooms).find((r) => inside(r.polygon))?.id
}

describe("миграция демо-квартиры", () => {
  for (const rev of [1, 2, 3]) {
    it("сохранение ревизии " + rev + " без правок приводится к текущим данным в A и B", () => {
      const fresh = createDemoProject()
      const m = migrateDemo(savedAt(rev))
      expect(m.demoRev).toBe(DEMO_REV)
      for (const v of ["A", "B"]) expect(m.variants[v].items).toEqual(fresh.variants[v].items)
    })
  }

  it("после миграции до rev 4 стол рабочего места стоит на лоджии в A и B", () => {
    const m = normalizeProject(savedAt(2))
    for (const v of ["A", "B"]) {
      const desk = ws(m, v).find((i) => i.catalogId === "ws_desk")!
      expect(room(m, v, desk.x, desk.y)).toBe("loggia")
      for (const t of ["ws_desk", "ws_chair", "ws_monitor", "ws_pc", "ws_lamp", "ws_shelf"]) expect(ws(m, v).some((i) => i.catalogId === t)).toBe(true)
    }
  })

  it("rev 4: план заменяется, только если сохранённый план — старый демо-план (по хешу); правленый не трогается", () => {
    const fresh = createDemoProject()
    for (const v of ["A", "B"]) {
      const h = (DEMO_STEPS.find((s) => s.rev === 4)![v] as unknown as Patch & { planWasHash?: string }).planWasHash
      expect(h).toBeTruthy()
      expect(planHash(fresh.variants[v].plan)).not.toBe(h)
    }
    const p = savedAt(3)
    p.variants.B.plan = { ...p.variants.B.plan, ceilingHeight: 2.65 }
    expect(migrateDemo(p).variants.B.plan.ceilingHeight).toBe(2.65)
  })

  it("правки пользователя не теряются", () => {
    const p = savedAt(3)
    const a = p.variants.A.items as Record<string, Item>
    const step = DEMO_STEPS.find((s) => s.rev === 4)!.A as unknown as Patch
    const removedId = Object.keys(step.remove)[0]
    const movedId = Object.keys(step.change).find((id) => a[id] && "x" in step.change[id].now)!
    a[removedId] = { ...a[removedId], x: 9.1 }
    a[movedId] = { ...a[movedId], x: 7.77 }
    a.mine = { ...a[movedId], id: "mine", x: 1.23 }
    const m = migrateDemo(p).variants.A.items
    expect(m[removedId]?.x).toBe(9.1)
    expect(m[movedId].x).toBe(7.77)
    expect(m.mine.x).toBe(1.23)
  })

  it("идемпотентна и не трогает чужие проекты и уже новые", () => {
    const once = migrateDemo(savedAt(1))
    expect(migrateDemo(once)).toBe(once)
    const other = { ...savedAt(1), id: "mine" }
    expect(migrateDemo(other)).toBe(other)
    const fresh = createDemoProject()
    expect(migrateDemo(fresh)).toBe(fresh)
  })
})
