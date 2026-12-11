import { describe, expect, it } from "vitest"
import a from "@/data/apartment-a.json"
import b from "@/data/apartment-b.json"
import materials from "@/data/materials.json"
import catalog from "@/data/catalog.json"
import { STYLE_PRESETS, ROOM_ROLES, kelvinToHex } from "@/domain/styles"
import { STYLE_IDS } from "@/domain/styleId"
import { getFixtures, LIGHT_GROUP_LABEL, FIXTURE_KINDS, MAX_SHADOW_LIGHTS } from "@/domain/lighting"

type P = [number, number]
type It = { id: string; catalogId: string; x: number; y: number; elevation: number; rotation: number; size: { w: number; d: number; h: number } }
type V = { plan: { ceilingHeight: number; rooms: Record<string, { id: string; polygon: P[] }>; walls: Record<string, { id: string; a: string; b: string }>; corners: Record<string, { x: number; y: number }>; openings: Record<string, { wallId: string; kind: string; offset: number; width: number; closed?: boolean }> }; items: Record<string, It> }
const variants: Record<string, V> = { A: a as unknown as V, B: b as unknown as V }
const mats = materials as Record<string, unknown>

function pip([x, y]: P, poly: P[]) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}
function rect(it: It) {
  const q = ((Math.round(it.rotation / 90) % 2) + 2) % 2
  const w = q ? it.size.d : it.size.w, d = q ? it.size.w : it.size.d
  return { x0: it.x - w / 2, x1: it.x + w / 2, y0: it.y - d / 2, y1: it.y + d / 2, z0: it.elevation, z1: it.elevation + it.size.h }
}
type R = ReturnType<typeof rect>
const hit2 = (p: R, q: R, e = 0.005) => p.x0 < q.x1 - e && q.x0 < p.x1 - e && p.y0 < q.y1 - e && q.y0 < p.y1 - e
const hit3 = (p: R, q: R) => hit2(p, q) && p.z0 < q.z1 - 0.005 && q.z0 < p.z1 - 0.005
const FLAT = new Set(["rug", "curtain", "radiator"])
const ws = (v: V) => Object.values(v.items).filter((i) => i.catalogId.startsWith("ws_"))
const roomOf = (v: V, x: number, y: number) => Object.values(v.plan.rooms).find((r) => pip([x, y], r.polygon))

/** Проёмы комнаты: середина и сторона распахивания (квадрат ширины двери внутри комнаты). */
function doors(v: V, roomId: string) {
  const out: { mid: P; swing: R }[] = []
  for (const o of Object.values(v.plan.openings)) {
    if (o.kind === "window") continue
    const w = v.plan.walls[o.wallId], A = v.plan.corners[w.a], B = v.plan.corners[w.b]
    const L = Math.hypot(B.x - A.x, B.y - A.y), ux = (B.x - A.x) / L, uy = (B.y - A.y) / L
    const s = o.offset + o.width / 2, m: P = [A.x + ux * s, A.y + uy * s]
    for (const sg of [1, -1]) {
      const nx = -uy * sg, ny = ux * sg, p: P = [m[0] + nx * 0.4, m[1] + ny * 0.4]
      if (roomOf(v, ...p)?.id !== roomId) continue
      const s0 = o.offset, s1 = o.offset + o.width
      const pts: P[] = [[A.x + ux * s0, A.y + uy * s0], [A.x + ux * s1, A.y + uy * s1], [A.x + ux * s0 + nx * o.width, A.y + uy * s0 + ny * o.width], [A.x + ux * s1 + nx * o.width, A.y + uy * s1 + ny * o.width]]
      const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1])
      out.push({ mid: [m[0] + nx * 0.45, m[1] + ny * 0.45], swing: { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), z0: 0, z1: 2.1 } })
    }
  }
  return out
}

/** Связность по сетке 5 см для «человека» диаметром 0.7 м. */
function reachable(v: V, roomId: string, from: P, to: P[]) {
  const room = v.plan.rooms[roomId], xs = room.polygon.map((p) => p[0]), ys = room.polygon.map((p) => p[1])
  const S = 0.05, X0 = Math.min(...xs), Y0 = Math.min(...ys), NX = Math.ceil((Math.max(...xs) - X0) / S), NY = Math.ceil((Math.max(...ys) - Y0) / S)
  const obs = Object.values(v.items).filter((i) => !FLAT.has(i.catalogId) && i.elevation < 0.3 && i.size.h > 0.05).map(rect)
  const free = new Uint8Array(NX * NY)
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + (i + 0.5) * S, y = Y0 + (j + 0.5) * S
    free[j * NX + i] = pip([x, y], room.polygon) && !obs.some((r) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1) ? 1 : 0
  }
  const R = Math.round(0.35 / S), ok = new Uint8Array(NX * NY)
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    let good = 1
    for (let dj = -R; dj <= R && good; dj++) for (let di = -R; di <= R; di++) {
      if (di * di + dj * dj > R * R) continue
      const ii = i + di, jj = j + dj
      if (ii < 0 || jj < 0 || ii >= NX || jj >= NY || !free[jj * NX + ii]) { good = 0; break }
    }
    ok[j * NX + i] = good
  }
  const cell = ([x, y]: P) => [Math.floor((x - X0) / S), Math.floor((y - Y0) / S)]
  const near = (p: P) => { const [ci, cj] = cell(p); const res: number[] = []; for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) { const i = ci + di, j = cj + dj; if (i >= 0 && j >= 0 && i < NX && j < NY && ok[j * NX + i]) res.push(j * NX + i) } return res }
  const seen = new Uint8Array(NX * NY), q = near(from)
  q.forEach((k) => (seen[k] = 1))
  while (q.length) {
    const k = q.pop()!, i = k % NX, j = (k - i) / NX
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i + di, jj = j + dj, kk = jj * NX + ii
      if (ii >= 0 && jj >= 0 && ii < NX && jj < NY && ok[kk] && !seen[kk]) { seen[kk] = 1; q.push(kk) }
    }
  }
  return to.map((p) => near(p).some((k) => seen[k]))
}

describe("пресеты стилей", () => {
  it("оба стиля заданы для всех помещений и ссылаются на существующие материалы", () => {
    for (const id of STYLE_IDS) {
      const p = STYLE_PRESETS[id]
      expect(p.id).toBe(id)
      for (const r of ROOM_ROLES) {
        expect(mats[p.rooms[r].floor.materialId], p.rooms[r].floor.materialId).toBeTruthy()
        expect(mats[p.rooms[r].walls.materialId], p.rooms[r].walls.materialId).toBeTruthy()
        expect(p.rooms[r].floor.materialId.startsWith("fl:")).toBe(true)
        expect(p.rooms[r].walls.materialId.startsWith("wl:")).toBe(true)
      }
      for (const [from, to] of Object.entries(p.furniture.materials)) {
        expect(mats[from], from).toBeTruthy()
        expect(mats[to], to).toBeTruthy()
      }
      for (const k of Object.keys(p.furniture.variants)) expect((catalog as Record<string, unknown>)[k], k).toBeTruthy()
    }
  })
  it("температура света: Модерн ≈2700 K теплее, Хай-тек ≈4000 K", () => {
    expect(STYLE_PRESETS.modern.light.kelvin).toBe(2700)
    expect(STYLE_PRESETS.hitech.light.kelvin).toBe(4000)
    const warm = kelvinToHex(2700), neutral = kelvinToHex(4000)
    expect(parseInt(warm.slice(5, 7), 16)).toBeLessThan(parseInt(neutral.slice(5, 7), 16))
  })
  it("Хай-тек отличается от Модерна отделкой", () => {
    expect(STYLE_PRESETS.hitech.rooms.bedroom.floor.materialId).toBe("fl:concrete")
    expect(STYLE_PRESETS.modern.rooms.bedroom.floor.materialId).not.toBe(STYLE_PRESETS.hitech.rooms.bedroom.floor.materialId)
  })
})

describe("светильники", () => {
  for (const vid of ["A", "B"]) {
    const v = variants[vid], fx = getFixtures(vid)
    it(vid + ": данные корректны", () => {
      expect(fx.length).toBeGreaterThan(10)
      expect(new Set(fx.map((f) => f.id)).size).toBe(fx.length)
      for (const f of fx) {
        expect(FIXTURE_KINDS).toContain(f.kind)
        expect(LIGHT_GROUP_LABEL[f.group], f.group).toBeTruthy()
        expect(f.label.length).toBeGreaterThan(2)
        expect(f.color).toMatch(/^#[0-9a-f]{6}$/i)
        expect(f.intensity).toBeGreaterThan(0)
        expect(f.position.z).toBeGreaterThan(0)
        expect(f.position.z).toBeLessThanOrEqual(v.plan.ceilingHeight)
        const room = v.plan.rooms[f.room]
        expect(room, f.id).toBeTruthy()
        expect(pip([f.position.x, f.position.y], room.polygon), f.id + " внутри " + f.room).toBe(true)
        if (f.itemId) {
          const it = v.items[f.itemId]
          expect(it, f.itemId).toBeTruthy()
          expect(Math.hypot(it.x - f.position.x, it.y - f.position.y)).toBeLessThan(0.2)
        }
        if (f.kind === "led") expect(f.length).toBeGreaterThan(0.2)
      }
      expect(fx.filter((f) => f.castShadow).length).toBeLessThanOrEqual(MAX_SHADOW_LIGHTS)
    })
    it(vid + ": свет есть в каждом помещении", () => {
      for (const r of Object.keys(v.plan.rooms)) expect(fx.some((f) => f.room === r), r).toBe(true)
      expect(fx.some((f) => f.kind === "monitor")).toBe(true)
    })
  }
})

describe("рабочее место", () => {
  for (const vid of ["A", "B"]) {
    const v = variants[vid]
    const items = ws(v)
    it(vid + ": все предметы на месте, внутри одной комнаты", () => {
      const kinds = new Set(items.map((i) => i.catalogId))
      for (const k of ["ws_desk", "ws_chair", "ws_monitor", "ws_pc", "ws_lamp", "ws_shelf", "ws_keyboard", "ws_acoustic"]) expect(kinds.has(k), k).toBe(true)
      const desk = items.find((i) => i.catalogId === "ws_desk")!
      // на лоджии (глубина ~1.2 м) — компактный стол 110–120 × 55–60
      expect(desk.size.w).toBeGreaterThanOrEqual(1.1)
      expect(desk.size.d).toBeGreaterThanOrEqual(0.55)
      const room = roomOf(v, desk.x, desk.y)!
      expect(room.id).toBe("loggia")
      for (const i of items) {
        const r = rect(i)
        for (const p of [[r.x0 + 0.01, r.y0 + 0.01], [r.x1 - 0.01, r.y0 + 0.01], [r.x0 + 0.01, r.y1 - 0.01], [r.x1 - 0.01, r.y1 - 0.01]] as P[])
          expect(pip(p, room.polygon), i.id + " внутри " + room.id).toBe(true)
      }
    })
    it(vid + ": нет пересечений с мебелью и между собой", () => {
      const desk = items.find((i) => i.catalogId === "ws_desk")!
      const deskTop = { ...rect(desk), z0: desk.size.h - 0.04 }
      for (const w of items) {
        for (const o of Object.values(v.items)) {
          if (o.id === w.id || FLAT.has(o.catalogId)) continue
          const isWs = o.catalogId.startsWith("ws_")
          const ra = w.id === desk.id && isWs ? deskTop : rect(w)
          const rb = o.id === desk.id ? deskTop : rect(o)
          expect(hit3(ra, rb), w.id + " × " + o.id).toBe(false)
        }
      }
    })
    it(vid + ": двери распахиваются свободно, проходы ≥ 0.7 м", () => {
      const desk = items.find((i) => i.catalogId === "ws_desk")!
      const room = roomOf(v, desk.x, desk.y)!
      const ds = doors(v, room.id)
      expect(ds.length).toBeGreaterThan(0)
      for (const d of ds) for (const i of items) if (i.elevation < 1) expect(hit2(rect(i), d.swing), i.id + " в створе двери").toBe(false)
      const chair = items.find((i) => i.catalogId === "ws_chair")!
      const approach: P = [chair.x + (chair.x - desk.x > 0 ? 0.7 : -0.7), chair.y]
      const res = reachable(v, room.id, ds[0].mid, [...ds.map((d) => d.mid), approach])
      expect(res.every(Boolean), JSON.stringify(res)).toBe(true)
    })
  }
})
