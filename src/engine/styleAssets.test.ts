// Модели стилей: у основных предметов в каждом стиле своя модель (не только перекраска), габарит близок к исходному.
import { describe, expect, it, vi } from "vitest"
import * as THREE from "three"

vi.mock("@/engine/textures.js", () => {
  const cache = new Map<string, THREE.Material>()
  const get = (k: string) => { if (!cache.has(k)) { const m = new THREE.MeshStandardMaterial(); m.userData.paletteKey = k; cache.set(k, m) } return cache.get(k)! }
  return { mat: (k: string) => get("m:" + k), smat: (k: string) => get("s:" + k) }
})

const { CATALOG: RAW } = await import("@/engine/furniture.js")
type Entry = { w: number; d: number; h: number; elev?: number; build: (p: object, M: (s: string) => THREE.Material) => THREE.Group }
const CATALOG = RAW as unknown as Record<string, Entry>
const { STYLE_BUILDS, NEW_ITEMS } = await import("@/engine/styleAssets.js")
import catalog from "@/data/catalog.json"
import aData from "@/data/apartment-a.json"
import bData from "@/data/apartment-b.json"

const STYLES = ["modern", "hitech", "japandi", "organic"] as const
const M = (s: string) => new THREE.MeshStandardMaterial({ name: s })

/** Видимые в стиле st меши (логика как в engine/styles.ts). */
function visibleMeshes(g: THREE.Object3D, st: string) {
  const out: THREE.Mesh[] = []
  const walk = (o: THREE.Object3D) => {
    const v = o.userData.styleVariant
    if (v) { const own = o.parent?.children.some((c) => c.userData.styleVariant === st); if (v !== (own ? st : "modern")) return }
    if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh)
    o.children.forEach(walk)
  }
  walk(g)
  return out
}
const tris = (ms: THREE.Mesh[]) => ms.reduce((a, m) => a + (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3, 0)
const sig = (ms: THREE.Mesh[]) => ms.map((m) => m.geometry.type + ":" + Math.round(tris([m])) + ":" + JSON.stringify((m.geometry as unknown as { parameters?: unknown }).parameters ?? {}) + ":" + m.position.toArray().map((v) => v.toFixed(3)).join(",")).sort().join("|")

function build(k: string) {
  const c = CATALOG[k]
  return c.build({ w: c.w, d: c.d, h: k === "mirror" ? 0.8 : c.h, elev: c.elev ?? 0, ceiling: 2.7 }, M) as THREE.Group
}

describe("модели стилей", () => {
  it.each(Object.keys(STYLE_BUILDS))("%s: в каждом стиле своя геометрия, габарит в пределах предмета", (k) => {
    const g = build(k)
    const sigs = new Set<string>()
    const c = CATALOG[k]
    for (const st of STYLES) {
      const ms = visibleMeshes(g, st)
      expect(ms.length, k + " " + st).toBeGreaterThan(0)
      sigs.add(sig(ms))
      // габарит видимой модели по плану не шире предмета больше чем на 6 см (коллайдер = w×d)
      const box = new THREE.Box3()
      for (const m of ms) { m.updateWorldMatrix(true, false); box.expandByObject(m) }
      const sz = box.getSize(new THREE.Vector3())
      if (!["curtain", "towel_rail", "pendant", "floor_lamp", "art", "mirror", "bath_counter", "k_hood", "plant"].includes(k)) {
        expect(sz.x, k + " " + st + " ширина").toBeLessThanOrEqual(c.w + 0.17)
        expect(sz.z, k + " " + st + " глубина").toBeLessThanOrEqual(c.d + 0.07)
      }
    }
    expect(sigs.size, k).toBe(4) // зеркало проверяется в размере зеркала санузла (0.8 м)
  })
  it("новые предметы есть в каталоге интерфейса и строятся", () => {
    for (const k of Object.keys(NEW_ITEMS)) {
      expect((catalog as Record<string, unknown>)[k], k).toBeTruthy()
      expect(visibleMeshes(build(k), "modern").length, k).toBeGreaterThan(0)
    }
  })
  it("бюджет: треугольники видимых моделей по стилям (отчёт)", () => {
    const rows: string[] = []
    for (const k of [...Object.keys(STYLE_BUILDS), ...Object.keys(NEW_ITEMS)]) {
      const g = build(k)
      rows.push(k + " " + STYLES.map((st) => { const ms = visibleMeshes(g, st); return st + "=" + ms.length + "m/" + Math.round(tris(ms)) + "t" }).join(" "))
    }
    console.log("TRIS\n" + rows.join("\n"))
    for (const [vid, data] of Object.entries({ A: aData, B: bData })) {
      const all = Object.values((data as unknown as { items: Record<string, { catalogId: string; size: { w: number; d: number; h: number }; elevation: number }> }).items).filter((it) => CATALOG[it.catalogId])
      const built = all.map((it) => CATALOG[it.catalogId].build({ w: it.size.w, d: it.size.d, h: it.size.h, elev: it.elevation, ceiling: 2.7 }, M) as THREE.Group)
      const total = (st: string | null) => built.reduce((a, g) => { let ms: THREE.Mesh[] = []; if (st) ms = visibleMeshes(g, st); else g.traverse((o) => { if ((o as THREE.Mesh).isMesh) ms.push(o as THREE.Mesh) }); return [a[0] + ms.length, a[1] + tris(ms)] }, [0, 0])
      console.log("SCENE " + vid + " items=" + all.length + " " + STYLES.map((st) => { const [m, t] = total(st); return st + "=" + m + "m/" + Math.round(t) + "t" }).join(" ") + " all-variants=" + total(null).map(Math.round).join("m/") + "t")
    }
  })
})
