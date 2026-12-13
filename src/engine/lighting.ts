// applyLighting: идемпотентно включает режим «день / вечер / ночь» и состояния светильников.
// Сцена не пересоздаётся: светильники-предметы управляются через их собственные источники света,
// остальные (бра, LED-ленты) живут в одной группе «__fixtures», которая строится один раз на вариант.
import * as THREE from 'three'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'
import type { LightingMode } from '@/domain/lightingMode'
import { getFixtures, type LightFixture } from '@/domain/lighting'
import { STYLE_PRESETS, kelvinToHex } from '@/domain/styles'
import { sceneSignature } from './sceneRev'
import { engineState, installSceneHook, registerEnforcer, type EngineRuntime } from './sceneState'

export { getFixtures, LIGHT_GROUP_LABEL, fixtureIdsInGroup, FIXTURE_KINDS, MAX_SHADOW_LIGHTS } from '@/domain/lighting'
export type { LightFixture, FixtureKind } from '@/domain/lighting'
export type { LightingMode } from '@/domain/lightingMode'
export type { EngineRuntime } from './sceneState'

export interface LightingArgs {
  mode: LightingMode
  /** Id выключенных светильников; по умолчанию все включены. */
  off: ReadonlySet<string>
}

// Пересчёт «кд» из данных в интенсивность three (физический режим, экспозиция ACES)
const FACTOR: Record<LightingMode, number> = { day: 0, evening: 0.14, night: 0.22 }
const GROUP = '__fixtures'
let rectInit = false

export function applyLighting(runtime: EngineRuntime, args: LightingArgs) {
  installSceneHook(runtime)
  engineState.mode = args.mode
  engineState.off = args.off ?? new Set()
  if (runtime.mobile != null) engineState.mobile = runtime.mobile
  if (runtime.variantId) engineState.variantId = runtime.variantId
  ensureFixtureGroup(runtime.scene, engineState.variantId)
  runtime.invalidate?.()
}

function ensureFixtureGroup(scene: THREE.Scene, variantId: string) {
  let g = scene.getObjectByName(GROUP) as THREE.Group | undefined
  if (g && g.userData.variantId === variantId) return g
  if (g) {
    scene.remove(g)
    g.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      ;(m.material as THREE.Material | undefined)?.dispose?.()
    })
  }
  g = new THREE.Group()
  g.name = GROUP
  g.userData.variantId = variantId
  for (const f of getFixtures(variantId)) {
    if (f.itemId) continue
    const fg = new THREE.Group()
    fg.position.set(f.position.x, f.position.z, f.position.y)
    fg.rotation.y = -((f.rotation ?? 0) * Math.PI) / 180
    fg.userData.fixtureId = f.id
    const bulb = new THREE.MeshStandardMaterial({ color: 0xfff3e0, emissive: new THREE.Color(f.color), emissiveIntensity: 0, roughness: 0.5 })
    bulb.userData.bulb = true
    if (f.kind === 'led') {
      const L = f.length ?? 1
      const strip = new THREE.Mesh(new THREE.BoxGeometry(L, 0.012, 0.018), bulb)
      strip.userData.fixtureId = f.id
      fg.add(strip)
      if (!rectInit) {
        RectAreaLightUniformsLib.init()
        rectInit = true
      }
      const rl = new THREE.RectAreaLight(f.color, 0, L, 0.05)
      rl.rotation.x = f.facing === 'up' ? Math.PI / 2 : -Math.PI / 2
      rl.position.y = f.facing === 'up' ? 0.01 : -0.01
      rl.userData.fixtureId = f.id
      fg.add(rl)
    } else {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide }))
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.01, 16), bulb)
      glow.position.y = -0.07
      glow.userData.fixtureId = f.id
      fg.add(body, glow)
      const pl = new THREE.PointLight(f.color, 0, 3.5, 2)
      pl.position.y = -0.12
      pl.userData.fixtureId = f.id
      fg.add(pl)
    }
    g.add(fg)
  }
  scene.add(g)
  g.updateMatrixWorld(true)
  return g
}

const tmpColor = new THREE.Color()
const bgColor = new THREE.Color()
const indexCache = new Map<string, { byId: Map<string, LightFixture>; byItem: Map<string, LightFixture> }>()
/** Индексы светильников варианта: считаются один раз, а не на каждый кадр. */
function indexOf(variantId: string) {
  let e = indexCache.get(variantId)
  if (!e) {
    const fixtures = getFixtures(variantId)
    e = { byId: new Map(fixtures.map((f) => [f.id, f])), byItem: new Map(fixtures.filter((f) => f.itemId).map((f) => [f.itemId!, f])) }
    indexCache.set(variantId, e)
  }
  return e
}
/** Самый яркий точечный светильник каждой комнаты — для low/телефона. */
const allowedCache = new Map<string, Set<string>>()
export function allowedLights(variantId: string): Set<string> {
  let s = allowedCache.get(variantId)
  if (!s) {
    const best = new Map<string, LightFixture>()
    for (const f of getFixtures(variantId)) {
      if (f.kind === 'led' || f.kind === 'monitor') continue
      const b = best.get(f.room)
      if (!b || f.intensity > b.intensity) best.set(f.room, f)
    }
    s = new Set([...best.values()].map((f) => f.id))
    allowedCache.set(variantId, s)
  }
  return s
}
const BG: Record<LightingMode, string> = { day: '#e9e5df', evening: '#3a332c', night: '#07080b' }

function lightColor(f: LightFixture | undefined, kind: string | undefined) {
  const p = STYLE_PRESETS[engineState.style]
  if (kind === 'monitor') return f?.color ?? '#9fc4ff'
  return kelvinToHex(kind === 'led' ? p.light.ledKelvin : p.light.kelvin)
}

let lightKey = ''
let offRef: ReadonlySet<string> | null = null
let offStr = ''
registerEnforcer('lighting', (scene, gl) => {
  const mode = engineState.mode
  const k = FACTOR[mode]
  const p = STYLE_PRESETS[engineState.style]
  const { byId, byItem } = indexOf(engineState.variantId)
  const shadows = !engineState.mobile && mode !== 'day'
  const fixtureOf = (o: THREE.Object3D) => {
    const id = o.userData.fixtureId as string | undefined
    if (id) return { f: byId.get(id), linked: true }
    const it = o.userData.itemId as string | undefined
    if (it) return { f: byItem.get(it), linked: true }
    return { f: undefined, linked: false }
  }
  scene.background = bgColor.set(BG[mode])
  scene.environmentIntensity = mode === 'day' ? 0.35 : mode === 'evening' ? 0.05 : 0.012
  gl.toneMappingExposure = (mode === 'day' ? 0.92 : mode === "evening" ? 1.0 : 0.95) * engineState.exposure
  if (engineState.off !== offRef) {
    offRef = engineState.off
    offStr = [...engineState.off].sort().join(',')
  }
  // обход сцены — только если изменилась структура или параметры освещения (дёшевые скаляры выше выставляются каждый кадр)
  const key = [sceneSignature(scene), mode, engineState.style, engineState.variantId, engineState.quality, engineState.mobile, engineState.exposure, offStr].join('|')
  if (key === lightKey) return
  lightKey = key
  const allowed = allowedLights(engineState.variantId)
  const lowCap = engineState.mobile || engineState.quality === 'low'
  scene.traverse((o) => {
    if ((o as THREE.GridHelper).type === 'GridHelper') o.visible = mode === 'day'
    const light = o as THREE.Light
    if (light.isLight) {
      const { f, linked } = fixtureOf(o)
      if (linked || o.userData.lamp) {
        const on = f ? !engineState.off.has(f.id) : true
        const kind = f?.kind ?? (o.userData.glow ? 'monitor' : undefined)
        // RectAreaLight дорог для мобильного GPU: на телефоне ленты светятся только эмиссивной полосой
        // на телефоне и в low — один источник на комнату (самый яркий, с запасом яркости), остальные только светятся эмиссией
        const capped = lowCap && (!f || !allowed.has(f.id))
        light.visible = mode !== 'day' && !capped && !(lowCap && (light as THREE.RectAreaLight).isRectAreaLight)
        const base = f?.intensity ?? (kind === 'monitor' ? 1.2 : 4)
        light.intensity = on ? base * k * p.light.intensity * (lowCap ? 1.7 : 1) : 0
        light.color.set(lightColor(f, kind))
        const cs = shadows && !!f?.castShadow && (light as THREE.PointLight).isPointLight
        if (light.castShadow !== cs) {
          light.castShadow = cs
          if (cs) {
            const pl = light as THREE.PointLight
            pl.shadow.mapSize.set(512, 512)
            pl.shadow.bias = -0.002
            pl.shadow.radius = 3
          }
        }
        return
      }
      if ((light as THREE.DirectionalLight).isDirectionalLight) {
        light.intensity = mode === 'day' ? 2.9 : mode === 'evening' ? 0.12 : 0.05
        light.color.set(mode === 'day' ? p.light.sun : '#7f93c2')
      } else if ((light as THREE.HemisphereLight).isHemisphereLight) {
        light.intensity = mode === 'day' ? 0.75 : mode === 'evening' ? 0.12 : 0.04
      }
      return
    }
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const m = mesh.material as THREE.MeshStandardMaterial
    if (!m || Array.isArray(m)) return
    if (m.userData.bulb) {
      const { f } = fixtureOf(o)
      const on = f ? !engineState.off.has(f.id) : true
      m.emissive.set(lightColor(f, f?.kind))
      m.emissiveIntensity = mode === 'day' ? 0.35 : on ? 0.6 + 2.5 * k : 0 // ночью без слепящих плафонов
    } else if (m.userData.screen) {
      const { f } = fixtureOf(o)
      const on = f ? !engineState.off.has(f.id) : true
      m.emissive.set(tmpColor.set(f?.color ?? '#9fc4ff'))
      m.emissiveIntensity = mode === 'day' ? 0.25 : on ? 0.9 : 0.02
    }
  })
})
