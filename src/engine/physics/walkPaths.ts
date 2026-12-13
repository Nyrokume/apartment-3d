// Поиск пути на сетке для тестов прогулки: свободные клетки с учётом радиуса капсулы, стен, мебели и открытых створок.
import type { Variant } from "@/domain/types"
import { buildPhysicsModel, insideApartment, leafDir, type BoxCollider } from "./colliders"

function distToBox(px: number, py: number, b: BoxCollider) {
  const c = Math.cos(b.rotY), s = Math.sin(b.rotY), rx = px - b.pos[0], ry = py - b.pos[2]
  const lx = rx * c - ry * s, ly = rx * s + ry * c
  return Math.hypot(Math.max(Math.abs(lx) - b.half[0], 0), Math.max(Math.abs(ly) - b.half[2], 0))
}

/** Путь (точки плана) от from до to по сетке step с зазором clear; null — пути нет. */
export function gridPath(v: Pick<Variant, "plan" | "items">, from: [number, number], to: [number, number], clear = 0.27, step = 0.05): [number, number][] | null {
  const m = buildPhysicsModel(v)
  const leaves: BoxCollider[] = m.doors.map((d) => {
    const [dx, dy] = leafDir(d, d.initialAngle)
    return { id: "leaf", kind: "item", pos: [d.hinge[0] + (dx * d.width) / 2, 1, d.hinge[1] + (dy * d.width) / 2], half: [d.width / 2, 1, 0.025], rotY: Math.atan2(-dy, dx) }
  })
  // препятствия на высоте тела: выше 0.22 м (autostep) снизу и ниже 1.7 м
  const obs = [...m.boxes, ...leaves].filter((b) => b.kind !== "floor" && b.kind !== "ceiling" && b.kind !== "bounds" && b.pos[1] + b.half[1] > 0.22 && b.pos[1] - b.half[1] < 1.7)
  const { minX, maxX, minZ, maxZ } = m.bounds
  const nx = Math.ceil((maxX - minX) / step) + 1, nz = Math.ceil((maxZ - minZ) / step) + 1
  const free = new Uint8Array(nx * nz)
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = minX + i * step, y = minZ + j * step
    free[i * nz + j] = insideApartment(v, x, y) && obs.every((b) => distToBox(x, y, b) >= clear) ? 1 : 0
  }
  const idx = (p: [number, number]) => [Math.round((p[0] - minX) / step), Math.round((p[1] - minZ) / step)] as const
  // старт/цель, попавшие в занятую клетку (стенка/мебель рядом), — к ближайшей свободной в радиусе 0.35 м
  const snap = (p: [number, number]) => {
    const [i0, j0] = idx(p), r = Math.ceil(0.35 / step)
    let best: [number, number] | null = null, bd = Infinity
    for (let di = -r; di <= r; di++) for (let dj = -r; dj <= r; dj++) {
      const i = i0 + di, j = j0 + dj
      if (i < 0 || j < 0 || i >= nx || j >= nz || !free[i * nz + j]) continue
      const d = di * di + dj * dj
      if (d < bd) { bd = d; best = [i, j] }
    }
    return best
  }
  const s0 = snap(from), t0 = snap(to)
  if (!s0 || !t0) return null
  const [si, sj] = s0, [ti, tj] = t0
  const prev = new Int32Array(nx * nz).fill(-1)
  const q = [si * nz + sj]
  prev[q[0]] = q[0]
  for (let h = 0; h < q.length; h++) {
    const c = q[h]
    if (c === ti * nz + tj) break
    const ci = Math.floor(c / nz), cj = c % nz
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const ni = ci + di, nj = cj + dj
      if (ni < 0 || nj < 0 || ni >= nx || nj >= nz) continue
      const n = ni * nz + nj
      if (prev[n] >= 0 || !free[n]) continue
      prev[n] = c
      q.push(n)
    }
  }
  const t = ti * nz + tj
  if (prev[t] < 0) return null
  const path: [number, number][] = []
  for (let c = t; ; c = prev[c]) { path.push([minX + Math.floor(c / nz) * step, minZ + (c % nz) * step]); if (prev[c] === c) break }
  return path.reverse()
}
