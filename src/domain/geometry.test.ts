import { describe, expect, it } from "vitest"
import { createDemoProject } from "@/data"
import { pointInPolygon, roomArea, wallSegments } from "./geometry"
import { catalog } from "@/data"
import type { Item, Vec2 } from "./types"

describe("geometry", () => {
  it("делит стену вокруг двери и окна", () => {
    const segs = wallSegments(4, 2.7, [
      { id: "d", wallId: "w", kind: "door", offset: 1, width: 1, height: 2.05, sill: 0 },
      { id: "o", wallId: "w", kind: "window", offset: 2.5, width: 1, height: 1.2, sill: 0.9 },
    ])
    // простенок 0–1, перемычка над дверью, простенок 2–2.5, подоконник, перемычка над окном, простенок 3.5–4
    expect(segs).toHaveLength(6)
    const covered = segs.reduce((s, g) => s + (g.to - g.from) * (g.y1 - g.y0), 0)
    expect(covered).toBeCloseTo(4 * 2.7 - 1 * 2.05 - 1 * 1.2, 5)
  })

  it("площади помещений совпадают с тем, что показывал прототип (эталон из скриншотов 01 и 14)", () => {
    const gold: Record<string, Record<string, number>> = {
      // после перестановки: спальня — левая комната (бывшая кухня), кухня — правая; мокрые зоны на месте.
      // rev 4 (реальные стояки): кухня — ниша за стеклянной перегородкой, остальное — гостиная
      A: { storage: 2.94, hall: 4.71, bath: 4.2, bedroom: 13.29, loggia: 3.78, kitchen: 5.797, living: 8.004 },
      B: { bath: 4.3, hall: 4.16, bedroom: 13.67, kitchen: 4.1, living: 11.495, loggia: 3.72 },
    }
    const p = createDemoProject()
    for (const [v, rooms] of Object.entries(gold))
      for (const [id, area] of Object.entries(rooms)) expect(roomArea(p.variants[v].plan.rooms[id])).toBeCloseTo(area, 2)
  })
})

const corners = (it: Item, pad = 0.015): Vec2[] => {
  const a = (it.rotation * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
  const hw = it.size.w / 2 - pad, hd = it.size.d / 2 - pad
  // поворот как в сцене: rotation.y, ось Y плана = ось Z сцены
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, z]) => [it.x + x * c + z * s, it.y - x * s + z * c] as Vec2)
}

describe("перестановка кухни и спальни", () => {
  const p = createDemoProject()
  for (const v of ["A", "B"]) {
    const plan = p.variants[v].plan
    const items = Object.values(p.variants[v].items)
    const inRoom = (id: string) => items.filter((it) => pointInPolygon([it.x, it.y], plan.rooms[id].polygon))

    it(`${v}: мойка и рабочая линия стоят в новой кухне`, () => {
      const kitchenItems = inRoom("kitchen").map((it) => it.catalogId)
      expect(kitchenItems).toEqual(expect.arrayContaining(["k_sink", "k_hob", "k_base", "k_tall"]))
      expect(inRoom("bedroom").some((it) => it.catalogId === "bed")).toBe(true)
      expect(inRoom("bedroom").filter((it) => catalog[it.catalogId]?.category === "kitchen")).toEqual([])
    })

    it(`${v}: кухонные предметы не заходят в санузел`, () => {
      const bath = plan.rooms.bath.polygon
      for (const it of items.filter((i) => catalog[i.catalogId]?.category === "kitchen"))
        for (const q of corners(it)) expect(pointInPolygon(q, bath), `${it.id}`).toBe(false)
    })

    it(`${v}: мебель спальни и кухни целиком внутри своих комнат`, () => {
      for (const id of ["bedroom", "kitchen"]) {
        const r = plan.rooms[id]
        for (const it of inRoom(id)) {
          if (it.elevation > 0.5 && !["k_wall", "hood"].some((k) => it.catalogId.includes(k))) continue
          for (const q of corners(it)) {
            const ok = pointInPolygon(q, r.polygon) && !r.holes.some((h) => pointInPolygon(q, h))
            expect(ok, `${v}/${id}/${it.id} ${it.catalogId} угол ${q.map((n) => n.toFixed(2))}`).toBe(true)
          }
        }
      }
    })
  }
})
