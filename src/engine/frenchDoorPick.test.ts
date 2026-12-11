// Регрессия: клик по одной створке французской двери (два соседних проёма) переключал соседнюю.
// Проверяем реальным путём: построитель plan.js → лучи Raycaster → pickDoorFromHits из doors.ts.
import { describe, expect, it, vi } from "vitest"
import * as THREE from "three"
import a from "@/data/apartment-a.json"
import b from "@/data/apartment-b.json"
import type { Variant } from "@/domain/types"
import { toLegacyPlan } from "./adapter"
import { buildPlanGroups } from "@/engine/plan.js"
import { pickDoorFromHits, type DoorHit } from "./doors"

// canvas-текстуры в node недоступны: материалы подменяем простыми
vi.mock("./textures.js", async () => {
  const T = await import("three")
  const m = () => new T.MeshBasicMaterial()
  return { surfaceMaterial: m, paintMaterial: m, mat: m, smat: () => new T.MeshBasicMaterial({ transparent: true, opacity: 0.3 }) }
})

const variants = { A: a as unknown as Variant, B: b as unknown as Variant }

interface Pair { wallId: string; ids: [string, string] }
/** Пары дверных проёмов одной стены, у которых края сходятся (двустворчатые двери). */
function pairsOf(v: Variant): Pair[] {
  const res: Pair[] = []
  for (const w of Object.values(v.plan.walls)) {
    const ops = Object.values(v.plan.openings).filter((o) => o.wallId === w.id && o.kind === "door").sort((x, y) => x.offset - y.offset)
    for (let i = 0; i + 1 < ops.length; i++) if (Math.abs(ops[i].offset + ops[i].width - ops[i + 1].offset) < 0.015) res.push({ wallId: w.id, ids: [ops[i].id, ops[i + 1].id] })
  }
  return res
}

function build(v: Variant, doorsOpen: boolean) {
  const lp = toLegacyPlan(v)
  const G = buildPlanGroups({ plan: lp, view: { mode: "3d", wallH: lp.ceiling, labels: false, dims: false, ceiling: false, doorsOpen } }) as Record<string, THREE.Group>
  const root = new THREE.Group()
  root.add(G.floors, G.walls, G.extras, G.base)
  root.updateMatrixWorld(true)
  return { root, wallIds: lp.walls.map((w) => w.id) }
}

/** id двери, у которой есть створка/зона клика, по объекту. */
function doorIdOf(o: THREE.Object3D | null): string | null {
  for (let n = o; n; n = n.parent) {
    const d = n.userData?.door as { id?: string } | undefined
    if (d?.id) return d.id
  }
  return null
}

describe("французские двери: клик по створке выбирает именно её", () => {
  for (const [vid, v] of Object.entries(variants)) {
    const pairs = pairsOf(v)
    it(vid + ": есть пара створок", () => expect(pairs.length).toBeGreaterThan(0))
    for (const doorsOpen of [false, true]) {
      it(vid + (doorsOpen ? ": створки открыты" : ": створки закрыты") + ", косые лучи с обеих сторон", () => {
        const { root, wallIds } = build(v, doorsOpen)
        const rc = new THREE.Raycaster() // как в R3F: пороги по умолчанию (у линий 1 м)
        let checked = 0
        const wrong: string[] = []
        for (const p of pairs) {
          for (const id of p.ids) {
            let grp: THREE.Object3D | null = null
            root.traverse((o) => { if ((o.userData.doorLeaf as { id?: string } | undefined)?.id === id) grp = o.parent })
            expect(grp, "проём " + id).toBeTruthy()
            const g = grp as unknown as THREE.Object3D
            const W = v.plan.openings[id].width, H = v.plan.openings[id].height
            const wallN = new THREE.Vector3(0, 0, 1).applyQuaternion(g.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize()
            const wallT = new THREE.Vector3(wallN.z, 0, -wallN.x)
            for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) for (const hh of [0.15, 0.4, 0.8]) {
              // точка проёма в плоскости стены (когда створка закрыта, она лежит ровно тут)
              const tgt = g.localToWorld(new THREE.Vector3((f - 0.5) * W, hh * H, 0))
              for (const s of [1, -1]) for (const ang of [0, 25, 45, 60, 70]) for (const lat of [1, -1]) {
                const th = (ang * Math.PI) / 180
                const dir = wallN.clone().multiplyScalar(s * Math.cos(th)).add(wallT.clone().multiplyScalar(lat * Math.sin(th)))
                const origin = tgt.clone().add(dir.multiplyScalar(2.2)).add(new THREE.Vector3(0, 0.4, 0))
                rc.set(origin, tgt.clone().sub(origin).normalize())
                const hits = rc.intersectObject(root, true)
                const real = hits.find((h) => h.object.visible && h.object.type === "Mesh")
                const first = real ? doorIdOf(real.object) : null
                // считаем только случаи, когда пользователь видит створку этого проёма: перед ней ничего нет
                if (first !== id) continue
                checked++
                const picked = pickDoorFromHits(hits as unknown as DoorHit[], wallIds)
                if (picked !== id) wrong.push(id + " f=" + f + " h=" + hh + " s=" + s + " ang=" + ang + " lat=" + lat + " → " + picked)
              }
            }
          }
        }
        expect(checked).toBeGreaterThan(60)
        expect(wrong).toEqual([])
      })
    }
  }

  it("зоны клика двух створок не пересекаются и не заходят друг на друга", () => {
    for (const v of Object.values(variants)) {
      const { root } = build(v, false)
      for (const p of pairsOf(v)) {
        const boxes = p.ids.map((id) => {
          let bb: THREE.Box3 | null = null
          root.traverse((o) => {
            if (!o.visible && (o.userData.door as { id?: string } | undefined)?.id === id) bb = new THREE.Box3().setFromObject(o)
          })
          expect(bb, "зона клика " + id).toBeTruthy()
          return bb as unknown as THREE.Box3
        })
        const eps = 1e-6
        const ox = Math.min(boxes[0].max.x, boxes[1].max.x) - Math.max(boxes[0].min.x, boxes[1].min.x)
        const oz = Math.min(boxes[0].max.z, boxes[1].max.z) - Math.max(boxes[0].min.z, boxes[1].min.z)
        expect(Math.min(ox, oz)).toBeLessThanOrEqual(eps)
      }
    }
  })

  it("линии плана (дуги открывания, каркас кондиционера) не перехватывают клик", () => {
    for (const v of Object.values(variants)) {
      const { root } = build(v, true)
      const rc = new THREE.Raycaster()
      let lines = 0
      root.traverse((o) => {
        if (!(o instanceof THREE.Line)) return // Line и LineSegments
        if (o.material instanceof THREE.LineBasicMaterial && o.renderOrder >= 999) return // выделение
        const pos = o.geometry.attributes.position
        const p = o.localToWorld(new THREE.Vector3().fromBufferAttribute(pos, 0))
        rc.set(p.clone().add(new THREE.Vector3(0, 0, -1)), new THREE.Vector3(0, 0, 1))
        lines++
        expect(rc.intersectObject(o, false), "линия " + o.type).toHaveLength(0)
      })
      expect(lines).toBeGreaterThan(0)
    }
  })
})
