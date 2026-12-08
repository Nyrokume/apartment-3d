// Перевод документа v6 в формат прототипа, который понимают перенесённые построители (plan.js, furniture.js).
import { normFloor, normWall } from "@/engine/data.js"
import { builtinMaterials } from "@/data"
import type { Item, Material, Surface, Variant } from "@/domain/types"

export type LegacySpec = Record<string, unknown>

export function surfaceSpec(s: Surface, kind: "floor" | "wall", extra: Record<string, Material> = {}): LegacySpec {
  const m = extra[s.materialId] ?? builtinMaterials[s.materialId]
  const base: Record<string, unknown> =
    !m || m.kind === "paint"
      ? { pattern: "paint", color: s.tint ?? (m && "color" in m ? m.color : "#ece4d8") }
      : m.kind === "procedural"
        ? { pattern: m.pattern, color: s.tint ?? m.color, color2: m.color2 }
        : { pattern: "paint", color: "#ece4d8" }
  base.scale = s.scale
  base.rot = s.rotation
  if (s.tile) base.tile = [...s.tile]
  if (kind === "wall") {
    base.skirting = s.skirting ? { h: s.skirting.height, color: s.skirting.color } : { h: 0 }
    base.wainscot = s.wainscot ? { h: s.wainscot.height, color: s.wainscot.color } : { h: 0 }
    return normWall(base)
  }
  return normFloor(base)
}

export interface LegacyWall {
  id: string
  a: [number, number]
  b: [number, number]
  t: number
  ext: boolean
  openings: { id: string; i: number; type: string; offset: number; width: number; height: number; sill: number; hinge?: string; swing?: number; open?: number; closed?: boolean; glass?: boolean }[]
}
export interface LegacyPlan {
  ceiling: number
  walls: LegacyWall[]
  rooms: { id: string; name: string; poly: [number, number][]; exclude: number[][]; floor: LegacySpec; wall: LegacySpec; ceilingColor: string }[]
  faces: Record<string, LegacySpec>
  extras: { type: string; x: number; y: number; w: number; d: number; h: number; elev: number }[]
}

export function toLegacyPlan(v: Variant, materials: Record<string, Material> = {}): LegacyPlan {
  const p = v.plan
  const walls: LegacyWall[] = Object.values(p.walls).map((w) => ({
    id: w.id,
    a: [p.corners[w.a].x, p.corners[w.a].y],
    b: [p.corners[w.b].x, p.corners[w.b].y],
    t: w.thickness,
    ext: w.exterior,
    openings: Object.values(p.openings)
      .filter((o) => o.wallId === w.id)
      .map((o, i) => ({ id: o.id, i, type: o.kind, offset: o.offset, width: o.width, height: o.height, sill: o.sill, hinge: o.hinge, swing: o.swing, open: o.openAngle, closed: o.closed, glass: o.glazed })),
  }))
  const faces: Record<string, LegacySpec> = {}
  const rooms = Object.values(p.rooms).map((r) => {
    for (const [k, s] of Object.entries(r.faces)) faces[`${k}|${r.id}`] = surfaceSpec(s, "wall", materials)
    const exclude = r.holes.map((h) => {
      const xs = h.map((q) => q[0]), ys = h.map((q) => q[1])
      const x = Math.min(...xs), y = Math.min(...ys)
      return [x, y, Math.max(...xs) - x, Math.max(...ys) - y]
    })
    return { id: r.id, name: r.name, poly: r.polygon.map((q) => [q[0], q[1]] as [number, number]), exclude, floor: surfaceSpec(r.floor, "floor", materials), wall: surfaceSpec(r.walls, "wall", materials), ceilingColor: r.ceiling.color }
  })
  const extras = Object.values(p.fixtures).map((f) => ({ type: f.kind, x: f.x, y: f.y, w: f.w, d: f.d, h: f.h, elev: f.elevation }))
  return { ceiling: p.ceilingHeight, walls, rooms, faces, extras }
}

export function toLegacyItem(it: Item) {
  const mats: Record<string, string> = {}
  for (const [slot, id] of Object.entries(it.materials)) mats[slot] = id.replace(/^fm:/, "")
  return { id: it.id, type: it.catalogId, x: it.x, y: it.y, rot: it.rotation, w: it.size.w, d: it.size.d, h: it.size.h, elev: it.elevation, mats, hidden: !!it.hidden }
}
