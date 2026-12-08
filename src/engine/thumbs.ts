import * as THREE from "three"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { useThumbs } from "@/store/thumbStore"
import { buildItem } from "@/engine/furniture.js"
import { specSwatchCSS } from "@/engine/textures.js"
import { surfaceSpec } from "@/engine/adapter"
import { builtinMaterials, catalog } from "@/data"


/** CSS-фоны для образцов отделки (та же процедурная текстура, что и в сцене). */
export function renderSwatches() {
  const out: Record<string, string> = {}
  for (const m of Object.values(builtinMaterials)) {
    const kind = m.id.startsWith("fl:") ? "floor" : m.id.startsWith("wl:") ? "wall" : null
    if (!kind) continue
    out[m.id] = specSwatchCSS(surfaceSpec({ materialId: m.id, scale: 1, rotation: 0 } as never, kind))
  }
  useThumbs.setState({ swatches: out })
}

let started = false
/** Рисует превью каталога один раз в отдельном маленьком рендерере и освобождает контекст. */
export async function renderThumbs() {
  if (started) return
  started = true
  const size = 160
  const tr = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  tr.setSize(size, size)
  tr.toneMapping = THREE.ACESFilmicToneMapping
  tr.outputColorSpace = THREE.SRGBColorSpace
  const sc = new THREE.Scene()
  const pm = new THREE.PMREMGenerator(tr)
  sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
  sc.environmentIntensity = 0.6
  sc.add(new THREE.HemisphereLight(0xffffff, 0xbbb2a6, 1.4))
  const dl = new THREE.DirectionalLight(0xffffff, 1.6)
  dl.position.set(2, 4, 3)
  sc.add(dl)
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 50)
  const out: Record<string, string> = {}
  let i = 0
  for (const e of Object.values(catalog)) {
    const g = buildItem({ type: e.id, w: e.size.w, d: e.size.d, h: e.size.h, elev: 0, mats: {} }, e.size.h + 0.3)
    g.traverse((o) => { if ((o as THREE.Light).isLight) o.visible = false })
    sc.add(g)
    const box = new THREE.Box3().setFromObject(g)
    const sz = box.getSize(new THREE.Vector3())
    const ctr = box.getCenter(new THREE.Vector3())
    const rad = Math.max(sz.length() / 2, 0.15)
    const dist = (rad / Math.sin((30 * Math.PI) / 360)) * 0.95
    cam.position.copy(ctr).add(new THREE.Vector3(0.62, 0.48, 0.95).normalize().multiplyScalar(dist))
    cam.lookAt(ctr)
    tr.render(sc, cam)
    out[e.id] = tr.domElement.toDataURL("image/webp", 0.85)
    sc.remove(g)
    if (++i % 8 === 0) {
      useThumbs.setState({ thumbs: { ...out } })
      await new Promise((r) => setTimeout(r, 0))
    }
  }
  useThumbs.setState({ thumbs: out })
  pm.dispose()
  tr.dispose()
  tr.forceContextLoss()
}
