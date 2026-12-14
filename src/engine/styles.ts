// applyStyle: идемпотентно перекрашивает существующую сцену под стиль. Сцена не пересоздаётся:
// меняются материалы мешей (исходные хранятся в userData.__orig) и видимость вариантов моделей.
import * as THREE from 'three'
import type { StyleId } from '@/domain/styleId'
import { STYLE_PRESETS, type RoomRole, type StyleSurface } from '@/domain/styles'
import { surfaceMaterial, paintMaterial, mat } from "@/engine/textures.js"
import { surfaceSpec } from '@/engine/adapter'
import { sceneSignature } from './sceneRev'
import { engineState, installSceneHook, registerEnforcer, type EngineRuntime } from './sceneState'

export type { EngineRuntime } from './sceneState'

export function applyStyle(runtime: EngineRuntime, id: StyleId) {
  installSceneHook(runtime)
  if (!STYLE_PRESETS[id]) return
  if (engineState.style !== id) {
    engineState.style = id
    engineState.styleVersion++
  }
  runtime.invalidate?.()
}

export function currentStyle(): StyleId {
  return engineState.style
}

type Mat = THREE.Material & { userData: Record<string, unknown> }
const cache = new Map<string, THREE.Material>()
const once = (k: string, f: () => THREE.Material) => {
  let m = cache.get(k)
  if (!m) cache.set(k, (m = f()))
  return m
}

function specOf(s: StyleSurface, kind: 'floor' | 'wall') {
  return surfaceSpec({ materialId: s.materialId, scale: 1, rotation: 0, tile: s.tile } as never, kind) as { pattern: string; color: string }
}

function surfaceFor(s: StyleSurface, kind: 'floor' | 'wall', side: THREE.Side) {
  return once(`s|${kind}|${JSON.stringify(s)}|${side}`, () => {
    const base = surfaceMaterial(specOf(s, kind)) as THREE.MeshStandardMaterial
    if (s.roughness == null && s.metalness == null && side === THREE.FrontSide) return base
    const m = base.clone()
    if (s.roughness != null) m.roughness = s.roughness
    if (s.metalness != null) m.metalness = s.metalness
    m.side = side
    return m
  })
}

/** Отделка «по умолчанию» (как в данных и в пресете Модерн) — только её стиль и подменяет; правки пользователя сохраняются. */
function isStock(m: Mat, role: RoomRole, kind: 'floor' | 'wall') {
  const sp = m.userData.spec as { pattern: string; color: string } | undefined
  if (!sp) return false
  const r = STYLE_PRESETS.modern.rooms[role]
  const st = specOf(kind === 'floor' ? r.floor : r.walls, kind)
  return sp.pattern === st.pattern && String(sp.color).toLowerCase() === String(st.color).toLowerCase()
}

const isRole = (r: unknown): r is RoomRole => typeof r === 'string' && r in STYLE_PRESETS.modern.rooms

function restyle(m: Mat, ctx: { kind?: 'floor' | 'wall' | 'ceiling' | 'skirting'; role?: string }): THREE.Material {
  const p = STYLE_PRESETS[engineState.style]
  const key = m.userData.paletteKey as string | undefined
  if (key) {
    const to = p.furniture.materials['fm:' + key]
    if (!to) return m
    const nm = mat(to.replace(/^fm:/, '')) as THREE.Material
    if (m.side === nm.side) return nm
    return once(`p|${to}|${m.side}`, () => Object.assign(nm.clone(), { side: m.side }))
  }
  if ((ctx.kind === 'floor' || ctx.kind === 'wall') && isRole(ctx.role)) {
    if (!isStock(m, ctx.role, ctx.kind)) return m
    const r = p.rooms[ctx.role]
    return surfaceFor(ctx.kind === 'floor' ? r.floor : r.walls, ctx.kind, m.side)
  }
  if (ctx.kind === 'ceiling') return once(`c|${p.ceiling.color}`, () => Object.assign(paintMaterial(p.ceiling.color, 1).clone(), { side: THREE.DoubleSide }))
  if (ctx.kind === 'skirting' && p.skirting && (m as THREE.MeshStandardMaterial).color?.getHexString() === 'f1efea')
    return paintMaterial(p.skirting, 0.4)
  return m
}

function styleMesh(o: THREE.Mesh) {
  const ud = o.userData
  if (ud.__sv === engineState.styleVersion) return
  ud.__sv = engineState.styleVersion
  if (!ud.__orig) ud.__orig = Array.isArray(o.material) ? [...o.material] : o.material
  const orig = ud.__orig as Mat | Mat[]
  if (Array.isArray(orig)) {
    const faces = (ud.faces ?? {}) as Record<number, { roomId: string } | null>
    o.material = orig.map((m, i) => restyle(m, faces[i] ? { kind: 'wall', role: faces[i]!.roomId } : {}))
  } else {
    const ctx = ud.ceiling
      ? { kind: 'ceiling' as const }
      : ud.roomId && !ud.itemId
        ? { kind: 'floor' as const, role: ud.roomId as string }
        : ud.face
          ? { kind: 'skirting' as const }
          : {}
    o.material = restyle(orig, ctx)
  }
}

let styleKey = ''
registerEnforcer('style', (scene) => {
  const st = engineState.style
  const key = sceneSignature(scene) + '|' + st + '|' + engineState.styleVersion
  if (key === styleKey) return
  styleKey = key
  scene.traverse((o) => {
    const v = o.userData.styleVariant
    if (v) {
      // своя модель стиля, если у предмета она есть; иначе — модель семейства (Джапанди/Органик → Модерн)
      const own = o.parent?.children.some((c) => c.userData.styleVariant === st)
      o.visible = v === (own ? st : (STYLE_PRESETS[st]?.family ?? 'modern'))
    }
    if ((o as THREE.Mesh).isMesh && o.name !== 'sel') styleMesh(o as THREE.Mesh)
  })
})
