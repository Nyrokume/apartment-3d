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

export interface DoorHit { object: THREE.Object3D; distance: number }

function doorInfoOf(o: THREE.Object3D | null): { id: string; wallId?: string } | null {
  for (let n = o; n; n = n.parent) {
    const d = n.userData?.door as { id?: string; wallId?: string } | undefined
    if (d?.id) return { id: d.id, wallId: d.wallId }
    const l = n.userData?.doorLeaf as { id?: string } | undefined
    if (l?.id) return { id: l.id }
  }
  return null
}
function isItem(o: THREE.Object3D | null): boolean {
  for (let n = o; n; n = n.parent) if (n.userData?.itemId) return true
  return false
}
function wallIdxOf(o: THREE.Object3D | null): number | undefined {
  for (let n = o; n; n = n.parent) if (n.userData?.wallIdx != null) return n.userData.wallIdx as number
  return undefined
}

/**
 * Какая дверь под курсором по списку пересечений луча (по возрастанию расстояния).
 * Сверху стена срезана, и луч сначала попадает в верх стены или перемычку над проёмом, а створка/зона клика — чуть дальше.
 * Такую дверь берём, если она не дальше PICK_SLACK за первым попаданием и всё, что стоит перед ней, — стена того же проёма
 * (или части других дверей). Сквозь чужую стену или мебель дверь не выбирается.
 */
export const PICK_SLACK = 0.6 // максимальная толщина стены 0.3 м + 0.3 м
const SAME_WALL_REACH = 2.5
export function pickDoorFromHits(hits: readonly DoorHit[], wallIds: readonly string[]): string | null {
  const vis = hits.filter((h) => h.object.visible || doorInfoOf(h.object))
  if (!vis.length) return null
  const first = vis[0]
  const direct = doorInfoOf(first.object)
  if (direct) return preferVisibleLeaf(vis, direct, wallIds)
  const di = vis.findIndex((h) => doorInfoOf(h.object))
  if (di < 0) return null
  const door = doorInfoOf(vis[di].object)!
  const wi = door.wallId ? wallIds.indexOf(door.wallId) : -1
  if (wi < 0) return null
  const gap = vis[di].distance - first.distance
  let sameWall = true
  for (let i = 0; i < di; i++) {
    const o = vis[i].object
    if (doorInfoOf(o)) continue
    if (isItem(o)) return null // мебель перед дверью: клик по мебели
    if (wallIdxOf(o) !== wi) sameWall = false
  }
  // рядом за первым попаданием (≤ 0.6 м) — берём дверь, даже если перед ней верх соседней стены;
  // дальше — только если всё перед дверью её собственная стена/перемычка (и не дальше SAME_WALL_REACH)
  if (gap <= PICK_SLACK) return door.id
  return sameWall && gap <= SAME_WALL_REACH ? door.id : null
}

function leafIdOf(o: THREE.Object3D): string | null {
  for (let n: THREE.Object3D | null = o; n; n = n.parent) {
    const l = n.userData?.doorLeaf as { id?: string } | undefined
    if (l?.id) return l.id
  }
  return null
}

/**
 * Луч сбоку может сначала пройти сквозь невидимую зону клика створки X, а видимая створка Y той же стены (открытая, повёрнутая)
 * стоит дальше. Если между ними только куски стен, выбираем видимую Y, по которой пользователь и целится.
 */
function preferVisibleLeaf(vis: readonly DoorHit[], first: { id: string; wallId?: string }, wallIds: readonly string[]): string {
  if (vis[0].object.visible) return first.id // первая — сама видимая створка
  const wi = first.wallId ? wallIds.indexOf(first.wallId) : -1
  if (wi < 0) return first.id
  for (let i = 1; i < vis.length; i++) {
    const o = vis[i].object
    const leaf = o.visible ? leafIdOf(o) : null
    if (leaf) return leaf !== first.id && wallIdxOf(o) === wi ? leaf : first.id
    if (doorInfoOf(o)) continue // другие невидимые зоны клика
    if (wallIdxOf(o) === undefined || isItem(o)) return first.id
  }
  return first.id
}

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
