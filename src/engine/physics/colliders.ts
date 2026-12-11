// Чистая генерация коллайдеров и дверей из модели варианта (без three/rapier — тестируется в node).
// Оси three: X = x плана, Z = y плана, Y — высота.
import type { Variant } from "@/domain/types"

export type ColliderKind = "wall" | "window" | "entrance" | "lintel" | "floor" | "ceiling" | "item" | "bounds"
export interface BoxCollider {
  id: string
  kind: ColliderKind
  /** Центр в координатах three. */
  pos: [number, number, number]
  /** Полуразмеры. */
  half: [number, number, number]
  /** Поворот вокруг Y, рад. */
  rotY: number
}
export interface DoorSpec {
  /** id проёма (opening.id). */
  id: string
  wallId: string
  /** Ось петли в three (x, z). */
  hinge: [number, number]
  /** Поворот створки вокруг Y в закрытом положении. */
  closedRotY: number
  /** Знак: θ(a) = closedRotY + sign·a, a ∈ [0, openAngle]. */
  sign: 1 | -1
  /** Пределы шарнира (относительный угол, рад) — для revolute joint. */
  limits: [number, number]
  openAngle: number
  /** Угол по данным (0 — закрыта), рад. */
  initialAngle: number
  width: number
  height: number
  /** Сторона распахивания в плане (единичный вектор x,y). */
  swingNormal: [number, number]
  /** Направление створки в закрытом положении от петли (x,y плана). */
  closedDir: [number, number]
}
export interface PhysicsModel {
  boxes: BoxCollider[]
  doors: DoorSpec[]
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
  ceiling: number
}

const DEG = Math.PI / 180
/** Предметы, сквозь которые можно пройти. */
const PASS_THROUGH = new Set(["rug", "curtain", "ceiling_lamp", "pendant", "pendant_linear", "art", "mirror", "coat_rack", "towel_rail", "tv", "ws_shelf", "ws_acoustic", "k_hood"])

export function buildPhysicsModel(v: Pick<Variant, "plan" | "items">, opts: { doorsOpen?: boolean } = {}): PhysicsModel {
  const p = v.plan
  const H = p.ceilingHeight
  const boxes: BoxCollider[] = []
  const doors: DoorSpec[] = []
  const xs: number[] = [], ys: number[] = []
  for (const c of Object.values(p.corners)) { xs.push(c.x); ys.push(c.y) }
  const bounds = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...ys), maxZ: Math.max(...ys) }

  for (const w of Object.values(p.walls)) {
    const A = p.corners[w.a], B = p.corners[w.b]
    const L = Math.hypot(B.x - A.x, B.y - A.y)
    if (L < 0.02) continue
    const ux = (B.x - A.x) / L, uy = (B.y - A.y) / L, nx = -uy, ny = ux, t = w.thickness
    const rotY = Math.atan2(-uy, ux)
    const piece = (id: string, kind: ColliderKind, s0: number, s1: number, y0: number, y1: number) => {
      if (s1 - s0 < 1e-3 || y1 - y0 < 1e-3) return
      const m = (s0 + s1) / 2
      boxes.push({ id, kind, pos: [A.x + ux * m, (y0 + y1) / 2, A.y + uy * m], half: [(s1 - s0) / 2, (y1 - y0) / 2, t / 2], rotY })
    }
    const ops = Object.values(p.openings).filter((o) => o.wallId === w.id && (o.kind === "door" || o.kind === "passage")).sort((a, b) => a.offset - b.offset)
    let s = -t / 2
    for (const o of ops) {
      piece(`${w.id}:${s.toFixed(2)}`, "wall", s, o.offset, 0, H)
      piece(`${o.id}:lintel`, "lintel", o.offset, o.offset + o.width, Math.min(o.height, H), H)
      s = o.offset + o.width
      if (o.kind !== "door") continue
      const hingeStart = (o.hinge ?? "start") === "start"
      const sh = hingeStart ? o.offset : o.offset + o.width
      const dir = hingeStart ? 1 : -1
      const swing = (o.swing ?? 1) >= 0 ? 1 : -1
      const hx = A.x + ux * sh + nx * swing * (t / 2) * 0.6, hy = A.y + uy * sh + ny * swing * (t / 2) * 0.6
      const closedRotY = Math.atan2(-dir * uy, dir * ux)
      const sign = (-swing * dir) as 1 | -1
      const open = (o.openAngle ?? 90) * DEG
      const init = opts.doorsOpen === false || o.closed ? 0 : open
      doors.push({ id: o.id, wallId: w.id, hinge: [hx, hy], closedRotY, sign, limits: sign > 0 ? [0, open] : [-open, 0], openAngle: open, initialAngle: init, width: o.width - 0.02, height: Math.min(o.height - 0.02, H), swingNormal: [nx * swing, ny * swing], closedDir: [ux * dir, uy * dir] })
    }
    piece(`${w.id}:end`, "wall", s, L + t / 2, 0, H)
    // окна и входная дверь не вырезаются: стена сплошная, квартира замкнута, наружу не выйти
  }
  const cx = (bounds.minX + bounds.maxX) / 2, cz = (bounds.minZ + bounds.maxZ) / 2
  const W = bounds.maxX - bounds.minX, D = bounds.maxZ - bounds.minZ
  boxes.push({ id: "floor", kind: "floor", pos: [cx, -0.1, cz], half: [W / 2 + 1, 0.1, D / 2 + 1], rotY: 0 })
  boxes.push({ id: "ceiling", kind: "ceiling", pos: [cx, H + 0.1, cz], half: [W / 2 + 1, 0.1, D / 2 + 1], rotY: 0 })
  // страховка: невидимый короб вокруг квартиры
  const m = 0.5, T = 1
  boxes.push({ id: "bounds-n", kind: "bounds", pos: [cx, H / 2, bounds.minZ - m - T / 2], half: [W / 2 + m + T, H, T / 2], rotY: 0 })
  boxes.push({ id: "bounds-s", kind: "bounds", pos: [cx, H / 2, bounds.maxZ + m + T / 2], half: [W / 2 + m + T, H, T / 2], rotY: 0 })
  boxes.push({ id: "bounds-w", kind: "bounds", pos: [bounds.minX - m - T / 2, H / 2, cz], half: [T / 2, H, D / 2 + m + T], rotY: 0 })
  boxes.push({ id: "bounds-e", kind: "bounds", pos: [bounds.maxX + m + T / 2, H / 2, cz], half: [T / 2, H, D / 2 + m + T], rotY: 0 })

  for (const it of Object.values(v.items)) {
    if (it.hidden || PASS_THROUGH.has(it.catalogId) || it.size.h < 0.03) continue
    if (it.elevation >= 1.9) continue
    boxes.push({ id: "item:" + it.id, kind: "item", pos: [it.x, it.elevation + it.size.h / 2, it.y], half: [it.size.w / 2, it.size.h / 2, it.size.d / 2], rotY: it.rotation * DEG })
  }
  return { boxes, doors, bounds, ceiling: H }
}

/** Направление створки (x, y плана) при угле a. */
export function leafDir(d: DoorSpec, a: number): [number, number] {
  return [d.closedDir[0] * Math.cos(a) + d.swingNormal[0] * Math.sin(a), d.closedDir[1] * Math.cos(a) + d.swingNormal[1] * Math.sin(a)]
}

function pip(x: number, y: number, poly: readonly (readonly [number, number])[]) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}

/** Внутри квартиры (любое помещение, включая лоджию). */
export function insideApartment(v: Pick<Variant, "plan">, x: number, y: number) {
  return Object.values(v.plan.rooms).some((r) => pip(x, y, r.polygon as never))
}

/** Точка появления: в 0.7 м от входной двери внутрь, лицом вглубь квартиры. yaw — поворот камеры вокруг Y. */
export function spawnFor(v: Pick<Variant, "plan">): { x: number; y: number; yaw: number } {
  const p = v.plan
  const ent = Object.values(p.openings).find((o) => o.kind === "entrance")
  if (ent) {
    const w = p.walls[ent.wallId], A = p.corners[w.a], B = p.corners[w.b]
    const L = Math.hypot(B.x - A.x, B.y - A.y), ux = (B.x - A.x) / L, uy = (B.y - A.y) / L
    const s = ent.offset + ent.width / 2
    for (const sg of [1, -1]) {
      const nx = -uy * sg, ny = ux * sg
      const x = A.x + ux * s + nx * 0.8, y = A.y + uy * s + ny * 0.8
      if (insideApartment(v, x, y)) return { x, y, yaw: Math.atan2(-nx, -ny) }
    }
  }
  const r = Object.values(p.rooms)[0]
  const xs = r.polygon.map((q) => q[0]), ys = r.polygon.map((q) => q[1])
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, yaw: Math.PI }
}
