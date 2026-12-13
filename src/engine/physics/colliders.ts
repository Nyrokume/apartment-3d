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

/**
 * Прямоугольники дверных проёмов (дверь/проход) на всю толщину стены с запасом: контуры помещений идут по внутренним
 * граням стен, и полоса стены в проёме не принадлежит ни одному помещению. Без них страховка прогулки
 * (WalkController: «вне квартиры — шаг отменяется») не пускала капсулу через дверь между помещениями с зазором-стеной.
 */
const doorwayCache = new WeakMap<object, [number, number][][]>()
export function doorwayPolygons(v: Pick<Variant, "plan">): [number, number][][] {
  const hit = doorwayCache.get(v.plan)
  if (hit) return hit
  const p = v.plan, out: [number, number][][] = []
  for (const o of Object.values(p.openings)) {
    if (o.kind !== "door" && o.kind !== "passage") continue
    const w = p.walls[o.wallId]
    if (!w) continue
    const A = p.corners[w.a], B = p.corners[w.b]
    const L = Math.hypot(B.x - A.x, B.y - A.y)
    if (L < 0.02) continue
    const ux = (B.x - A.x) / L, uy = (B.y - A.y) / L, nx = -uy, ny = ux, h = w.thickness / 2 + 0.08
    const P = (s: number, n: number): [number, number] => [A.x + ux * s + nx * n, A.y + uy * s + ny * n]
    out.push([P(o.offset, -h), P(o.offset + o.width, -h), P(o.offset + o.width, h), P(o.offset, h)])
  }
  doorwayCache.set(v.plan, out)
  return out
}

/** Внутри квартиры: любое помещение (включая лоджию) или дверной проём между ними. */
export function insideApartment(v: Pick<Variant, "plan">, x: number, y: number) {
  return Object.values(v.plan.rooms).some((r) => pip(x, y, r.polygon as never)) || doorwayPolygons(v).some((q) => pip(x, y, q))
}

/** Луч в плане (x, y) против повёрнутого прямоугольника коробки; расстояние до входа или Infinity. */
function rayBox(ox: number, oy: number, dx: number, dy: number, b: BoxCollider): number {
  const c = Math.cos(b.rotY), sn = Math.sin(b.rotY)
  // локальная система коробки (three X → план x, Z → план y)
  const rx = ox - b.pos[0], ry = oy - b.pos[2]
  const lx = rx * c - ry * sn, ly = rx * sn + ry * c
  const ldx = dx * c - dy * sn, ldy = dx * sn + dy * c
  let t0 = 0, t1 = Infinity
  for (const [p, d, h] of [[lx, ldx, b.half[0]], [ly, ldy, b.half[2]]] as const) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(p) > h) return Infinity; continue }
    const a1 = (-h - p) / d, a2 = (h - p) / d
    t0 = Math.max(t0, Math.min(a1, a2)); t1 = Math.min(t1, Math.max(a1, a2))
  }
  return t0 <= t1 ? t0 : Infinity
}
function distToBox(px: number, py: number, b: BoxCollider): number {
  const c = Math.cos(b.rotY), sn = Math.sin(b.rotY)
  const rx = px - b.pos[0], ry = py - b.pos[2]
  const lx = rx * c - ry * sn, ly = rx * sn + ry * c
  return Math.hypot(Math.max(Math.abs(lx) - b.half[0], 0), Math.max(Math.abs(ly) - b.half[2], 0))
}

/**
 * Створки дверей как тонкие коробки (для расчёта обзора из точки появления).
 * Угол створки в момент появления не известен заранее: двери могли закрыть кликом в орбите, физика могла их сдвинуть.
 * Поэтому каждая створка учитывается в обоих крайних положениях — открытом и закрытом: обзор должен быть свободен
 * при любом положении дверей. Раньше бралось только начальное (открытое) положение, и в A луч шёл сквозь проём,
 * перед которым на деле стояла закрытая створка в 1.4 м.
 */
function leafBoxes(model: PhysicsModel): BoxCollider[] {
  return model.doors.flatMap((d) => [d.openAngle, 0].map((ang) => {
    const [dx, dy] = leafDir(d, ang)
    return { id: "leaf:" + d.id, kind: "item" as const, pos: [d.hinge[0] + (dx * d.width) / 2, d.height / 2, d.hinge[1] + (dy * d.width) / 2] as [number, number, number], half: [d.width / 2, d.height / 2, 0.03] as [number, number, number], rotY: Math.atan2(-dy, dx) }
  }))
}

/**
 * Точка появления: у входной двери внутри квартиры, лицом туда, откуда открывается длинный обзор без упора в дверь/стену
 * в упор. Перебор позиций в прихожей (не ближе 0.45 м к препятствиям) и направлений; оценка — свободная длина веера лучей
 * на высоте глаз минус удаление от входа. Запасной путь — 0.8 м внутрь от входа.
 */
export function spawnFor(v: Pick<Variant, "plan"> & { items?: Variant["items"]; spawn?: { x: number; y: number; yaw: number } }): { x: number; y: number; yaw: number } {
  const ov = (v as { spawn?: { x: number; y: number; yaw: number } }).spawn
  if (ov && insideApartment(v, ov.x, ov.y)) return { x: ov.x, y: ov.y, yaw: ov.yaw }
  const p = v.plan
  const ent = Object.values(p.openings).find((o) => o.kind === "entrance")
  if (ent) {
    const w = p.walls[ent.wallId], A = p.corners[w.a], B = p.corners[w.b]
    const L = Math.hypot(B.x - A.x, B.y - A.y), ux = (B.x - A.x) / L, uy = (B.y - A.y) / L
    const s = ent.offset + ent.width / 2
    const cx = A.x + ux * s, cy = A.y + uy * s
    let basic: { x: number; y: number; yaw: number } | null = null
    for (const sg of [1, -1]) {
      const nx = -uy * sg, ny = ux * sg
      const x = cx + nx * 0.8, y = cy + ny * 0.8
      if (insideApartment(v, x, y)) { basic = { x, y, yaw: Math.atan2(-nx, -ny) }; break }
    }
    if (basic) {
      try {
        const model = buildPhysicsModel({ plan: p, items: v.items ?? {} })
        const eye = EYE_FOR_SPAWN
        const leaves = leafBoxes(model)
        const view = [...model.boxes, ...leaves].filter((b) => (b.kind === "wall" || b.kind === "window" || b.kind === "entrance" || b.kind === "item") && b.pos[1] + b.half[1] > eye)
        const body = [...model.boxes, ...leaves].filter((b) => b.kind === "wall" || b.kind === "window" || b.kind === "entrance" || b.kind === "item")
        const free = (ox: number, oy: number, dx: number, dy: number) => Math.min(7, ...view.map((b) => rayBox(ox, oy, dx, dy, b)))
        const room = Object.values(p.rooms).find((r) => pip(basic.x, basic.y, r.polygon as never))
        let best: { x: number; y: number; yaw: number; score: number } | null = null
        let relaxed: { x: number; y: number; yaw: number; score: number } | null = null
        if (room) {
          const xs = room.polygon.map((q) => q[0]), ys = room.polygon.map((q) => q[1])
          for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.15) for (let y = Math.min(...ys); y <= Math.max(...ys); y += 0.15) {
            if (!pip(x, y, room.polygon as never)) continue
            const dEnt = Math.hypot(x - cx, y - cy)
            if (dEnt > 3.2 || body.some((b) => distToBox(x, y, b) < 0.36)) continue
            // не стоим вплотную к проёму (дверь в упор — то, что нужно было убрать)
            if (model.doors.some((d) => Math.hypot(x - (d.hinge[0] + (d.closedDir[0] * d.width) / 2), y - (d.hinge[1] + (d.closedDir[1] * d.width) / 2)) < 0.7)) continue
            for (let k = 0; k < 24; k++) {
              const yaw = (k / 24) * Math.PI * 2 - Math.PI
              const dirs = [-20, -12, -6, 0, 6, 12, 20].map((a) => yaw + (a * Math.PI) / 180)
              const ds = dirs.map((a) => free(x, y, -Math.sin(a), -Math.cos(a)))
              const center = ds[3], mn = Math.min(...ds)
              // мягкий вариант: если строгого (3 м вперёд) нет — лучший из тех, где в веере ±20° ничего ближе 1.2 м
              if (mn >= 1.2 && off0(yaw, basic.yaw) <= (65 * Math.PI) / 180) {
                const rs = mn * 2 + ds.reduce((q, d) => q + d, 0) / ds.length - 0.5 * dEnt
                if (!relaxed || rs > relaxed.score) relaxed = { x, y, yaw, score: rs }
              }
              if (center < 3 || mn < 1.5) continue // в упор (дверь/стена/створка) в веере ±25° — не годится
              const off = Math.abs(Math.atan2(Math.sin(yaw - basic.yaw), Math.cos(yaw - basic.yaw)))
              if (off > (65 * Math.PI) / 180) continue // смотрим внутрь квартиры, а не вдоль/на входную стену
              const score = ds.reduce((a, d) => a + d, 0) / ds.length + 0.6 * Math.min(mn, 3) - 0.7 * dEnt
              if (!best || score > best.score) best = { x, y, yaw, score }
            }
          }
        }
        if (best) return { x: best.x, y: best.y, yaw: best.yaw }
        if (relaxed) return { x: relaxed.x, y: relaxed.y, yaw: relaxed.yaw }
      } catch (e) {
        void e
        /* запасной вариант ниже */
      }
      return basic
    }
  }
  const r = Object.values(p.rooms)[0]
  const xs = r.polygon.map((q) => q[0]), ys = r.polygon.map((q) => q[1])
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, yaw: Math.PI }
}
const EYE_FOR_SPAWN = 1.65
const off0 = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))

/** Направление взгляда при yaw: (−sin yaw, −cos yaw) в плане (камера three смотрит в −Z). */
/** Для тестов и отладки: свободная длина взгляда от точки появления (м) и зазор до ближайшего препятствия (м). */
export function spawnReport(v: Pick<Variant, "plan"> & { items?: Variant["items"] }, s: { x: number; y: number; yaw: number }) {
  const model = buildPhysicsModel({ plan: v.plan, items: v.items ?? {} })
  const solid = [...model.boxes, ...leafBoxes(model)].filter((b) => b.kind === "wall" || b.kind === "window" || b.kind === "entrance" || b.kind === "item")
  const view = solid.filter((b) => b.pos[1] + b.half[1] > EYE_FOR_SPAWN)
  const sight = Math.min(30, ...view.map((b) => rayBox(s.x, s.y, -Math.sin(s.yaw), -Math.cos(s.yaw), b)))
  const fanMin = Math.min(...[-20, -12, -6, 0, 6, 12, 20].map((a) => { const t = s.yaw + (a * Math.PI) / 180; return Math.min(30, ...view.map((b) => rayBox(s.x, s.y, -Math.sin(t), -Math.cos(t), b))) }))
  return { sight, fanMin, clearance: Math.min(...solid.map((b) => distToBox(s.x, s.y, b))) }
}
