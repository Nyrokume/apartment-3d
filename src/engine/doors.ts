// Двери без физики: анимированная петля для обычного режима (клик по двери) и общее состояние углов
// для режима прогулки. Состояние не сохраняется в проект.
import type * as THREE from "three"
import { registerEnforcer } from "./sceneState"
import { sceneSignature } from "./sceneRev"

/** angle — текущий угол, target — куда идём, from/t — прогресс текущего качания (0…1). */
interface DoorState { angle: number; target: number; open: number; from: number; t: number }
/** Углы дверей по вариантам: у A и B одинаковые id проёмов, а состояние у каждого своё. */
const scopes = new Map<string, Map<string, DoorState>>()
let scopeId = ""
let doors = new Map<string, DoorState>()
const listeners = new Set<() => void>()
export const doorRuntime = { walk: false }
/** Версия состояния углов: энфорсер дверей обновляет створки только при её изменении. */
let doorsRev = 0
/** Полное качание на 90° занимает столько секунд (короткий ход — пропорционально меньше). */
const SWING_SECONDS = 0.55

/** Переключить набор состояний на другой вариант (углы дверей каждого варианта сохраняются). */
export function setDoorScope(id: string) {
  if (id === scopeId) return
  scopes.set(scopeId, doors)
  scopeId = id
  doors = scopes.get(id) ?? new Map()
  doorsRev++
  listeners.forEach((l) => l())
}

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

function stateOf(id: string, scene?: THREE.Object3D): DoorState {
  let s = doors.get(id)
  if (!s) {
    const leaf = scene ? findLeaf(scene, id) : null
    const ud = leaf?.userData.doorLeaf as { angle: number; openAngle: number } | undefined
    const a = ud?.angle ?? 0
    s = { angle: a, target: a, open: ud?.openAngle ?? Math.PI / 2, from: a, t: 1 }
    doors.set(id, s)
  }
  return s
}

function aim(s: DoorState, target: number) {
  s.from = s.angle
  s.target = target
  s.t = 0
}

/** Переключить дверь (открыть/закрыть) с анимацией. Возвращает новое состояние «открыта». */
export function toggleDoor(id: string, scene?: THREE.Object3D): boolean {
  const s = stateOf(id, scene)
  aim(s, s.target > 0.01 ? 0 : s.open)
  doorsRev++
  listeners.forEach((l) => l())
  return s.target > 0
}

/** Открыть или закрыть все двери сцены (переключатель «Двери открыты»). */
export function setAllDoors(open: boolean, scene: THREE.Object3D) {
  scene.traverse((o) => {
    const l = o.userData.doorLeaf as { id: string; physics?: boolean } | undefined
    if (!l || l.physics) return
    const s = stateOf(l.id, scene)
    const t = open ? s.open : 0
    if (s.target !== t) aim(s, t)
  })
  doorsRev++
  listeners.forEach((l) => l())
}

export function getDoorAngle(id: string): number | undefined {
  return doors.get(id)?.angle
}
export function setDoorAngle(id: string, angle: number, open = Math.PI / 2) {
  const prev = doors.get(id)
  const s = prev ?? { angle, target: angle, open, from: angle, t: 1 }
  if (!prev || Math.abs(prev.angle - angle) > 1e-4) doorsRev++
  s.angle = angle
  s.target = angle
  s.from = angle
  s.t = 1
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
  doorsRev++
  doors.clear()
}

/** Шаг анимации; true — ещё движутся (нужен следующий кадр). */
export function tickDoors(dt: number): boolean {
  let moving = false
  for (const s of doors.values()) {
    if (s.angle === s.target) continue
    const span = Math.abs(s.target - s.from) / (s.open || Math.PI / 2)
    s.t = Math.min(1, s.t + dt / (SWING_SECONDS * Math.max(0.3, span)))
    const k = s.t < 0.5 ? 4 * s.t ** 3 : 1 - (-2 * s.t + 2) ** 3 / 2 // easeInOutCubic: разгон и мягкое торможение
    s.angle = s.t >= 1 ? s.target : s.from + (s.target - s.from) * k
    doorsRev++
    if (s.t < 1) moving = true
  }
  return moving
}

function findLeaf(scene: THREE.Object3D, id: string) {
  let found: THREE.Object3D | null = null
  scene.traverse((o) => { if (!found && (o.userData.doorLeaf as { id?: string } | undefined)?.id === id) found = o })
  return found as THREE.Object3D | null
}

/** Применяет углы к створкам из plan.js (они пересобираются свободно). */
interface LeafData { id: string; dir: number; swing: number; hx: number; hz: number; angle: number; physics?: boolean }
let leafSig = ""
let leaves: { o: THREE.Object3D; l: LeafData }[] = []
let doorsKey = ""
registerEnforcer("doors", (scene) => {
  const sig = sceneSignature(scene)
  if (sig !== leafSig) {
    // створки ищем обходом только при изменении структуры сцены
    leafSig = sig
    leaves = []
    scene.traverse((o) => {
      const l = o.userData.doorLeaf as LeafData | undefined
      if (l && !l.physics) leaves.push({ o, l })
    })
    doorsKey = ""
  }
  const key = String(doorsRev)
  if (key === doorsKey) return
  doorsKey = key
  for (const { o, l } of leaves) {
    const s = doors.get(l.id)
    if (!s) continue
    const a = s.angle, dx = l.dir * Math.cos(a), dz = l.swing * Math.sin(a)
    o.position.x = l.hx + dx * 0.01
    o.rotation.y = Math.atan2(-dz, dx)
    o.updateMatrix()
  }
})
