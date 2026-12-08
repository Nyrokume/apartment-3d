import type { Corner, Opening, Plan, Vec2, Wall } from "./types"

export const round3 = (n: number) => Math.round(n * 1000) / 1000

export function polygonArea(p: readonly Vec2[]): number {
  let a = 0
  for (let i = 0; i < p.length; i++) {
    const [x1, y1] = p[i]
    const [x2, y2] = p[(i + 1) % p.length]
    a += x1 * y2 - x2 * y1
  }
  return Math.abs(a) / 2
}

export function roomArea(room: { polygon: Vec2[]; holes: Vec2[][] }): number {
  return polygonArea(room.polygon) - room.holes.reduce((s, h) => s + polygonArea(h), 0)
}

export function pointInPolygon([x, y]: Vec2, poly: readonly Vec2[]): boolean {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

export interface WallFrame {
  ax: number
  ay: number
  ux: number
  uy: number
  length: number
  /** Нормаль n = (-uy, ux): для стены вдоль +x смотрит на юг. */
  nx: number
  ny: number
}

export function wallFrame(w: Wall, corners: Record<string, Corner>): WallFrame {
  const a = corners[w.a]
  const b = corners[w.b]
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length = Math.hypot(dx, dy)
  const ux = dx / length
  const uy = dy / length
  return { ax: a.x, ay: a.y, ux, uy, length, nx: -uy, ny: ux }
}

export interface WallSegment {
  /** Диапазон вдоль стены, м от угла a. */
  from: number
  to: number
  /** Диапазон по высоте, м. */
  y0: number
  y1: number
}

/**
 * Разрезает стену на прямоугольные сегменты вокруг проёмов: простенки на полную высоту,
 * под подоконником и над перемычкой. Перекрывающиеся проёмы объединяются по границам.
 */
export function wallSegments(length: number, height: number, openings: readonly Opening[]): WallSegment[] {
  const sorted = [...openings].sort((p, q) => p.offset - q.offset)
  const out: WallSegment[] = []
  let cursor = 0
  for (const o of sorted) {
    const from = Math.max(cursor, Math.max(0, o.offset))
    const to = Math.min(length, o.offset + o.width)
    if (to <= from) continue
    if (from > cursor) out.push({ from: cursor, to: from, y0: 0, y1: height })
    if (o.sill > 0) out.push({ from, to, y0: 0, y1: Math.min(o.sill, height) })
    if (o.sill + o.height < height) out.push({ from, to, y0: o.sill + o.height, y1: height })
    cursor = to
  }
  if (cursor < length) out.push({ from: cursor, to: length, y0: 0, y1: height })
  return out
}

export function openingsOf(plan: Plan, wallId: string): Opening[] {
  return Object.values(plan.openings).filter((o) => o.wallId === wallId)
}

export function planBounds(plan: Plan) {
  const xs: number[] = []
  const ys: number[] = []
  for (const c of Object.values(plan.corners)) {
    xs.push(c.x)
    ys.push(c.y)
  }
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}

/** Точка внутри многоугольника, дальше всего от краёв (грубый перебор — для подписи Г-образных комнат). */
export function interiorPoint(r: { polygon: Vec2[]; holes: Vec2[][] }): Vec2 {
  const xs = r.polygon.map((p) => p[0]), ys = r.polygon.map((p) => p[1])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  let best: Vec2 = [(x0 + x1) / 2, (y0 + y1) / 2], bestD = -1
  const edges: [Vec2, Vec2][] = [r.polygon, ...r.holes].flatMap((poly) => poly.map((p, i) => [p, poly[(i + 1) % poly.length]] as [Vec2, Vec2]))
  for (let i = 1; i < 24; i++)
    for (let j = 1; j < 24; j++) {
      const p: Vec2 = [x0 + ((x1 - x0) * i) / 24, y0 + ((y1 - y0) * j) / 24]
      if (!pointInPolygon(p, r.polygon) || r.holes.some((h) => pointInPolygon(p, h))) continue
      let d = Infinity
      for (const [a, b] of edges) {
        const vx = b[0] - a[0], vy = b[1] - a[1], L2 = vx * vx + vy * vy || 1
        const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2))
        d = Math.min(d, Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy))
      }
      d = Math.min(d, 1.1) - Math.hypot(p[0] - (x0 + x1) / 2, p[1] - (y0 + y1) / 2) * 0.05
      if (d > bestD) {
        bestD = d
        best = p
      }
    }
  return best
}

