// Регрессия «коллизии и проходимость»: headless-Rapier с параметрами WalkController (walkSim) + путь по сетке (walkPaths).
import { beforeAll, describe, expect, it } from "vitest"
import a from "@/data/apartment-a.json"
import b from "@/data/apartment-b.json"
import type { Variant } from "@/domain/types"
import { buildPhysicsModel, insideApartment, leafDir, spawnFor, type BoxCollider } from "./colliders"
import { initRapier, makeSim, SIM, type Sim } from "./walkSim"
import { gridPath } from "./walkPaths"

const VARIANTS = { A: a as unknown as Variant, B: b as unknown as Variant }

function doorCentres(v: Variant) {
  const p = v.plan
  return Object.values(p.openings).filter((o) => o.kind === "door" || o.kind === "passage").map((o) => {
    const w = p.walls[o.wallId], A = p.corners[w.a], B = p.corners[w.b]
    const L = Math.hypot(B.x - A.x, B.y - A.y), ux = (B.x - A.x) / L, uy = (B.y - A.y) / L
    const s = o.offset + o.width / 2
    return { id: o.id, cx: A.x + ux * s, cy: A.y + uy * s, nx: -uy, ny: ux, width: o.width }
  })
}

/** Идёт капсулой по точкам пути (каждая 2-я клетка); false — застряла. */
function follow(sim: Sim, path: [number, number][]) {
  sim.teleport(path[0][0], path[0][1])
  for (let i = 0; i < 10; i++) sim.step(0, 0)
  for (let k = 2; k < path.length + 1; k += 2) {
    const p = path[Math.min(k, path.length - 1)]
    if (!sim.walkTo(p[0], p[1], 240, 0.08)) return false
  }
  return true
}

function roomPoint(v: Variant, id: string): [number, number] {
  const pg = v.plan.rooms[id].polygon as { x: number; y: number }[] | [number, number][]
  const pts = (pg as unknown[]).map((q) => (Array.isArray(q) ? (q as [number, number]) : [(q as { x: number }).x, (q as { y: number }).y] as [number, number]))
  const m = buildPhysicsModel(v)
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1])
  let best: [number, number] = [xs[0], ys[0]], bd = -1
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.05) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 0.05) {
    if (!v.plan.rooms[id] || !insideApartment(v, x, y)) continue
    const d = Math.min(...m.boxes.filter((bx) => bx.kind !== "floor" && bx.kind !== "ceiling" && bx.kind !== "bounds" && bx.pos[1] + bx.half[1] > 0.22 && bx.pos[1] - bx.half[1] < 1.7).map((bx) => boxDist(x, y, bx)))
    if (d > bd) { bd = d; best = [x, y] }
    if (bd > 0.6) return best
  }
  return best
}
function boxDist(px: number, py: number, bx: BoxCollider) {
  const c = Math.cos(bx.rotY), s = Math.sin(bx.rotY), rx = px - bx.pos[0], ry = py - bx.pos[2]
  const lx = rx * c - ry * s, ly = rx * s + ry * c
  return Math.hypot(Math.max(Math.abs(lx) - bx.half[0], 0), Math.max(Math.abs(ly) - bx.half[2], 0))
}

beforeAll(async () => { await initRapier() })

describe.each(Object.entries(VARIANTS))("вариант %s: проходимость", (vid, v) => {
  it("проём двери/прохода считается внутри квартиры (guard WalkController не откатывает шаг в проёме)", () => {
    for (const d of doorCentres(v)) expect(insideApartment(v, d.cx, d.cy), vid + " " + d.id).toBe(true)
  })

  it.each(doorCentres(VARIANTS[vid as "A" | "B"]).map((d) => [d.id, d] as const))("через %s можно пройти в обе стороны (капсула r=0.25, створки открыты)", (_id, d) => {
    const sim = makeSim(v)
    try {
      for (const sg of [1, -1]) {
        const from: [number, number] = [d.cx - d.nx * sg * 0.55, d.cy - d.ny * sg * 0.55], to: [number, number] = [d.cx + d.nx * sg * 0.55, d.cy + d.ny * sg * 0.55]
        const path = gridPath(v, from, to)
        expect(path, vid + " " + d.id + " нет пути по сетке").not.toBeNull()
        expect(follow(sim, path!), vid + " " + d.id + " капсула застряла: " + JSON.stringify(sim.pos())).toBe(true)
      }
    } finally { sim.free() }
  }, 30000)

  it("из точки появления капсулой можно дойти до каждого помещения", () => {
    const sp = spawnFor(v)
    const sim = makeSim(v)
    try {
      for (const id of Object.keys(v.plan.rooms)) {
        const t = roomPoint(v, id)
        const path = gridPath(v, [sp.x, sp.y], t)
        expect(path, vid + " " + id + " недостижимо").not.toBeNull()
        expect(follow(sim, path!), vid + " " + id + " застряла " + JSON.stringify(sim.pos())).toBe(true)
      }
    } finally { sim.free() }
  }, 60000)

  it("точка появления свободна: капсула не сдвигается и стоит на полу", () => {
    const sp = spawnFor(v)
    const sim = makeSim(v)
    sim.teleport(sp.x, sp.y)
    for (let i = 0; i < 40; i++) sim.step(0, 0)
    const p = sim.pos()
    expect(Math.hypot(p.x - sp.x, p.z - sp.y)).toBeLessThan(0.02)
    expect(sim.grounded()).toBe(true)
    sim.free()
  })

  it("прыжок: голова не выше потолка, из квартиры не выпрыгнуть", () => {
    const sp = spawnFor(v)
    const sim = makeSim(v)
    sim.teleport(sp.x, sp.y)
    for (let i = 0; i < 10; i++) sim.step(0, 0)
    let top = 0
    for (let i = 0; i < 90; i++) { sim.step(0, 0, i === 0); top = Math.max(top, sim.pos().y + SIM.HALF + SIM.RADIUS) }
    expect(top).toBeLessThan(v.plan.ceilingHeight)
    expect(insideApartment(v, sim.pos().x, sim.pos().z)).toBe(true)
    sim.free()
  })

  it("ни один коллайдер мебели не попадает в сектор открывания створки", () => {
    const m = buildPhysicsModel(v)
    const items = m.boxes.filter((bx) => bx.kind === "item" && bx.pos[1] - bx.half[1] < 1.9)
    for (const d of m.doors) for (let k = 0; k <= 12; k++) {
      const [dx, dy] = leafDir(d, (d.initialAngle * k) / 12)
      for (let t = 0.1; t <= 1; t += 0.1) {
        const x = d.hinge[0] + dx * d.width * t, y = d.hinge[1] + dy * d.width * t
        for (const bx of items) expect(boxDist(x, y, bx) > 0.03, vid + " " + d.id + " задевает " + bx.id).toBe(true)
      }
    }
  })
})
