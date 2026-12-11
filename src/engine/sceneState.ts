// Общее состояние стиля и освещения для сцены и хук, который применяет его перед каждым кадром.
// Так стиль и свет переживают любую пересборку групп плана и предметов без пересоздания сцены.
import type * as THREE from 'three'
import type { StyleId } from '@/domain/styleId'
import type { LightingMode } from '@/domain/lightingMode'

export interface EngineRuntime {
  scene: THREE.Scene
  gl?: THREE.WebGLRenderer
  camera?: THREE.Camera
  invalidate?: () => void
  /** Активный вариант (A/B) — нужен освещению. */
  variantId?: string
  /** Телефон: без теней и с упрощённым светом. По умолчанию — pointer: coarse. */
  mobile?: boolean
}

export const engineState = {
  style: 'modern' as StyleId,
  styleVersion: 1,
  mode: 'day' as LightingMode,
  off: new Set<string>() as ReadonlySet<string>,
  variantId: 'A',
  /** Пресет качества RenderPipeline: low ограничивает число точечных источников. */
  quality: 'medium' as 'low' | 'medium' | 'high',
  /** Множитель экспозиции поверх режима освещения. */
  exposure: 1,
  mobile: typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches,
}

type Enforcer = (scene: THREE.Scene, gl: THREE.WebGLRenderer) => void
const enforcers = new Map<string, Enforcer>()
export function registerEnforcer(name: string, fn: Enforcer) {
  enforcers.set(name, fn)
}

const HOOK = '__engineHook'
export function installSceneHook(rt: EngineRuntime) {
  const s = rt.scene
  if (s.userData[HOOK]) return
  s.userData[HOOK] = true
  const prev = s.onBeforeRender
  s.onBeforeRender = function (renderer, scene, camera, target, material, group) {
    prev.call(this, renderer, scene, camera, target, material, group)
    for (const fn of enforcers.values()) fn(s, renderer)
  }
}
