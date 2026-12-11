// «Грязный флаг» структуры сцены: энфорсеры (стиль, свет, качество, двери) обходят всю сцену только когда она изменилась.
// Версия растёт на любой add/remove/clear у Object3D (R3F, plan.js, ItemsLayer, группа светильников) — патч прототипа ставится один раз.
import * as THREE from "three"

let rev = 1
const FLAG = "__sceneRevPatched"
const proto = THREE.Object3D.prototype as THREE.Object3D & Record<string, unknown>
if (!proto[FLAG]) {
  proto[FLAG] = true
  for (const k of ["add", "remove", "clear"] as const) {
    const orig = proto[k] as (...a: unknown[]) => unknown
    Object.defineProperty(proto, k, {
      configurable: true,
      writable: true,
      value: function (this: THREE.Object3D, ...a: unknown[]) {
        rev++
        return orig.apply(this, a)
      },
    })
  }
}

/** Принудительно пометить сцену изменённой (если что-то меняет материалы/видимость в обход add/remove). */
export const markSceneDirty = () => void rev++

/** Подпись структуры: версия + дешёвая проверка двух верхних уровней (на случай вставки в обход add, как делает R3F insertBefore). */
export function sceneSignature(scene: THREE.Object3D): string {
  let n = scene.children.length
  for (const c of scene.children) n += c.children.length * 31
  return rev + ":" + n
}
