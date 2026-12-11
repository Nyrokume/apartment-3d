// Двери без физики: анимированная петля для обычного режима (клик по двери) и общее состояние углов
// для режима прогулки. Состояние не сохраняется в проект.
import type * as THREE from "three"
import { registerEnforcer } from "./sceneState"

interface DoorState { angle: number; target: number; open: number }
const doors = new Map<string, DoorState>()
const listeners = new Set<() => void>()
export const doorRuntime = { walk: false }

/** id проёма по объекту, в который попал луч (или null). */
export function pickDoorId(o: THREE.Object3D | null): string | null {
  for (let n = o; n; n = n.parent) {
    const d = n.userData?.door as { id?: string } | undefined
    if (d?.id) return d.id
    const l = n.userData?.doorLeaf as { id?: string } | undefined
    if (l?.id) return l.id
  }
  return null
}

/** Переключить дверь (открыть/закрыть) с анимацией. Возвращает новое состояние «открыта». */
export function toggleDoor(id: string, scene?: THREE.Object3D): boolean {
  let s = doors.get(id)
  if (!s) {
    const leaf = scene ? findLeaf(scene, id) : null
    const ud = leaf?.userData.doorLeaf as { angle: number; openAngle: number } | undefined
    s = { angle: ud?.angle ?? 0, target: 0, open: ud?.openAngle ?? Math.PI / 2 }
    doors.set(id, s)
  }
  s.target = s.target > 0.01 || (s.target === 0 && s.angle > 0.01) ? 0 : s.open
  listeners.forEach((l) => l())
  return s.target > 0
}

export function getDoorAngle(id: string): number | undefined {
  return doors.get(id)?.angle
}
export function setDoorAngle(id: string, angle: number, open = Math.PI / 2) {
  const s = doors.get(id) ?? { angle, target: angle, open }
  s.angle = angle
  s.target = angle
  doors.set(id, s)
}
export function getDoorTarget(id: string): number | undefined {
  return doors.get(id)?.target
}
export function onDoorsChange(fn: () => void) {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}
export function resetDoors() {
  doors.clear()
}

/** Шаг анимации; true — ещё движутся (нужен следующий кадр). */
export function tickDoors(dt: number): boolean {
  let moving = false
  for (const s of doors.values()) {
    const d = s.target - s.angle
    if (Math.abs(d) < 1e-3) { s.angle = s.target; continue }
    s.angle += Math.sign(d) * Math.min(Math.abs(d), dt * 2.4 * (0.35 + Math.abs(d)))
    moving = true
  }
  return moving
}

function findLeaf(scene: THREE.Object3D, id: string) {
  let found: THREE.Object3D | null = null
  scene.traverse((o) => { if (!found && (o.userData.doorLeaf as { id?: string } | undefined)?.id === id) found = o })
  return found as THREE.Object3D | null
}

/** Применяет углы к створкам из plan.js (они пересобираются свободно). */
registerEnforcer("doors", (scene) => {
  scene.traverse((o) => {
    const l = o.userData.doorLeaf as { id: string; dir: number; swing: number; hx: number; hz: number; angle: number; physics?: boolean } | undefined
    if (!l || l.physics) return
    o.visible = !doorRuntime.walk
    const s = doors.get(l.id)
    if (!s) return
    const a = s.angle, dx = l.dir * Math.cos(a), dz = l.swing * Math.sin(a)
    o.position.x = l.hx + dx * 0.01
    o.rotation.y = Math.atan2(-dz, dx)
    o.updateMatrix()
  })
})
