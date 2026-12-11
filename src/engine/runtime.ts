// Мост между сценой и интерфейсом: то, что нельзя положить в стор (рендерер, ввод прогулки).
import type * as THREE from "three"

export interface EngineThree {
  scene: THREE.Scene
  gl: THREE.WebGLRenderer
  camera: THREE.Camera
  invalidate: () => void
  /** Орбитальные контроли (только для e2e в dev). */
  controls?: () => { target: THREE.Vector3; update: () => unknown } | null
}

export const engine: { capture: (() => string) | null; three: EngineThree | null } = { capture: null, three: null }

// Только в dev-сервере: доступ для e2e-скриптов (в сборку не попадает).
if (import.meta.env.DEV) (globalThis as { __a3d?: typeof engine }).__a3d = engine

/** Захват мыши для прогулки — вызывать из обработчика клика (браузер требует жест пользователя). */
export function lockPointer() {
  const el = engine.three?.gl.domElement
  if (!el || document.pointerLockElement === el) return
  try {
    void el.requestPointerLock()?.catch?.(() => {})
  } catch {
    /* без pointer lock прогулка всё равно работает: щелчок по сцене захватит мышь */
  }
}

/** Ввод прогулки с сенсорного джойстика: x — вбок, y — вперёд (−1…1). */
export const walkInput = { x: 0, y: 0, lookDX: 0, lookDY: 0 }
