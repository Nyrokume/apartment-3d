import { describe, expect, it } from "vitest"
import a from "@/data/apartment-a.json"
import b from "@/data/apartment-b.json"
import type { Variant } from "@/domain/types"
import { buildPhysicsModel, insideApartment, leafDir, spawnFor, spawnReport } from "./colliders"

const variants = { A: a as unknown as Variant, B: b as unknown as Variant }

describe("физика: коллайдеры, двери, границы", () => {
  for (const [id, v] of Object.entries(variants)) {
    const m = buildPhysicsModel(v)
    it(id + ": стены, пол, потолок, мебель и страховочный короб", () => {
      expect(m.boxes.filter((x) => x.kind === "wall").length).toBeGreaterThan(Object.keys(v.plan.walls).length - 1)
      expect(m.boxes.some((x) => x.kind === "floor")).toBe(true)
      const c = m.boxes.find((x) => x.kind === "ceiling")!
      expect(c.pos[1] - c.half[1]).toBeCloseTo(v.plan.ceilingHeight)
      expect(m.boxes.filter((x) => x.kind === "bounds").length).toBe(4)
      for (const x of m.boxes) for (const h of x.half) expect(h).toBeGreaterThan(0)
      const items = m.boxes.filter((x) => x.kind === "item").map((x) => x.id)
      expect(items).toContain("item:ws-desk")
      expect(items).toContain("item:ws-chair")
      expect(items.some((x) => /rug/.test(x))).toBe(false)
    })
    it(id + ": проёмы дверей свободны, окна и вход — сплошные", () => {
      for (const o of Object.values(v.plan.openings)) {
        const w = v.plan.walls[o.wallId], A = v.plan.corners[w.a], B = v.plan.corners[w.b]
        const L = Math.hypot(B.x - A.x, B.y - A.y), s = o.offset + o.width / 2
        const px = A.x + ((B.x - A.x) / L) * s, py = A.y + ((B.y - A.y) / L) * s
        const hit = m.boxes.some((x) => {
          if (x.kind !== "wall") return false
          const dx = px - x.pos[0], dz = py - x.pos[2], c = Math.cos(x.rotY), sn = Math.sin(x.rotY)
          const lx = dx * c - dz * sn, lz = dx * sn + dz * c
          return Math.abs(lx) < x.half[0] - 1e-3 && Math.abs(lz) < x.half[2] + 1e-3
        })
        expect(hit, o.id + " " + o.kind).toBe(o.kind === "window" || o.kind === "entrance")
      }
    })
    it(id + ": шарниры дверей — пределы по углу распахивания, створка уходит в сторону распахивания", () => {
      const doors = Object.values(v.plan.openings).filter((o) => o.kind === "door")
      expect(m.doors.length).toBe(doors.length)
      for (const d of m.doors) {
        expect(d.limits[1] - d.limits[0]).toBeCloseTo(d.openAngle)
        expect(d.limits[0] <= 0 && d.limits[1] >= 0).toBe(true)
        expect(d.sign * d.openAngle).toBeCloseTo(d.sign > 0 ? d.limits[1] : d.limits[0])
        const mid = leafDir(d, d.openAngle / 2)
        expect(mid[0] * d.swingNormal[0] + mid[1] * d.swingNormal[1]).toBeGreaterThan(0.5)
        const closed = leafDir(d, 0)
        expect(closed[0] * d.closedDir[0] + closed[1] * d.closedDir[1]).toBeCloseTo(1)
        // угол three: θ(a) = closedRotY + sign·a даёт то же направление (x = cos θ, z = −sin θ)
        for (const ang of [0, d.openAngle / 2, d.openAngle]) {
          const th = d.closedRotY + d.sign * ang, dir = leafDir(d, ang)
          expect(Math.cos(th)).toBeCloseTo(dir[0], 5)
          expect(-Math.sin(th)).toBeCloseTo(dir[1], 5)
        }
      }
    })
    it(id + ": спавн — свободный обзор вглубь квартиры, не в упор к двери или стене", () => {
      const s = spawnFor(v)
      const r = spawnReport(v, s)
      // створки учитываются и открытыми, и закрытыми: в тесной прихожей 3 м вперёд может не быть,
      // поэтому требуем, чтобы во всём веере ±20° ничего не стояло ближе 1.2 м (не в упор к двери/створке)
      expect(r.fanMin).toBeGreaterThanOrEqual(1.2)
      expect(r.clearance).toBeGreaterThanOrEqual(0.3)
      const ent = Object.values(v.plan.openings).find((o) => o.kind === "entrance")!
      expect(ent).toBeTruthy()
    })
    it(id + ": точка появления у входа внутри квартиры, снаружи — вне", () => {
      const s = spawnFor(v)
      expect(insideApartment(v, s.x, s.y)).toBe(true)
      // A: заданная вручную точка появления (spawn) стоит в кухне-столовой, а не в прихожей
      if (!(v as { spawn?: unknown }).spawn) expect(v.plan.rooms.hall && insideApartment({ plan: { ...v.plan, rooms: { hall: v.plan.rooms.hall } } } as unknown as Variant, s.x, s.y)).toBe(true)
      expect(insideApartment(v, m.bounds.minX - 0.5, m.bounds.minZ - 0.5)).toBe(false)
      expect(insideApartment(v, (m.bounds.minX + m.bounds.maxX) / 2, m.bounds.maxZ + 0.6)).toBe(false)
      const loggia = Object.values(v.plan.rooms).find((r) => r.id === "loggia")!
      const lx = loggia.polygon.reduce((s, p) => s + p[0], 0) / loggia.polygon.length, ly = loggia.polygon.reduce((s, p) => s + p[1], 0) / loggia.polygon.length
      expect(insideApartment(v, lx, ly)).toBe(true)
    })
  }
})
