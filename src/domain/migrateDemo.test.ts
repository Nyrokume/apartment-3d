import { describe, expect, it } from "vitest"
import migration from "@/data/demo-migration.json"
import { createDemoProject } from "@/data"
import { DEMO_REV, migrateDemo } from "./migrateDemo"
import { normalizeProject } from "./normalizeProject"
import type { Item, Project } from "./types"

type Patch = { add: Record<string, Item>; remove: Record<string, Item>; change: Record<string, { was: Record<string, unknown>; now: Record<string, unknown> }> }

/** Сохранение ревизии 1: текущие данные демо, откатанные обратным патчем. */
function legacyProject(): Project {
  const p = structuredClone(createDemoProject()) as Project
  delete p.demoRev
  for (const vid of ["A", "B"]) {
    const patch = (migration as unknown as Record<string, Patch>)[vid]
    const items = p.variants[vid].items as Record<string, Item>
    for (const id of Object.keys(patch.add)) delete items[id]
    for (const [id, it] of Object.entries(patch.remove)) items[id] = structuredClone(it)
    for (const [id, ch] of Object.entries(patch.change)) Object.assign(items[id], structuredClone(ch.was))
  }
  return p
}

describe("миграция демо-квартиры", () => {
  const pairs = ["A", "B"] as const

  it("старое сохранение без правок приводится к текущим данным в A и B", () => {
    const fresh = createDemoProject()
    const m = migrateDemo(legacyProject())
    expect(m.demoRev).toBe(DEMO_REV)
    for (const v of pairs) expect(m.variants[v].items).toEqual(fresh.variants[v].items)
  })

  it("рабочее место появляется в обоих вариантах", () => {
    const m = normalizeProject(legacyProject())
    for (const v of pairs)
      for (const t of ["ws_desk", "ws_chair", "ws_monitor", "ws_pc", "ws_lamp", "ws_shelf"])
        expect(Object.values(m.variants[v].items).some((i) => i.catalogId === t)).toBe(true)
  })

  it("правки пользователя не теряются", () => {
    const p = legacyProject()
    const a = p.variants.A.items as Record<string, Item>
    const removedId = Object.keys((migration as unknown as Record<string, Patch>).A.remove)[0]
    const movedId = Object.keys((migration as unknown as Record<string, Patch>).A.change)[0]
    const ch = (migration as unknown as Record<string, Patch>).A.change[movedId]
    const editedField = Object.keys(ch.now)[0]
    a[removedId] = { ...a[removedId], x: 9.1 }
    a[movedId] = { ...a[movedId], [editedField]: 7.77 } as Item
    a.mine = { ...a[movedId], id: "mine", x: 1.23 }
    const m = migrateDemo(p).variants.A.items
    expect(m[removedId]?.x).toBe(9.1)
    expect((m[movedId] as unknown as Record<string, unknown>)[editedField]).toBe(7.77)
    expect(m.mine.x).toBe(1.23)
    expect(m["ws-desk"]).toBeDefined()
  })

  it("идемпотентна и не трогает чужие проекты и уже новые", () => {
    const once = migrateDemo(legacyProject())
    expect(migrateDemo(once)).toBe(once)
    const other = { ...legacyProject(), id: "mine" }
    expect(migrateDemo(other)).toBe(other)
    const fresh = createDemoProject()
    expect(migrateDemo(fresh)).toBe(fresh)
  })
})
