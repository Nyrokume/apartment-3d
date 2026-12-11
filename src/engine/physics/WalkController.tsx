// Прогулка от первого лица на кинематическом контроллере Rapier. Только внутри <PhysicsWorld enabled>.
// WASD/стрелки, мышь (pointer lock запрашивает оболочка по кнопке), Shift — бег, Space — прыжок, E — дверь,
// Esc или потеря pointer lock → onExit. На телефоне — джойстик, обзор перетаскиванием и кнопка прыжка.
import { useEffect, useMemo, useRef, useState } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { Html } from "@react-three/drei"
import { CapsuleCollider, RigidBody, useRapier, type RapierRigidBody } from "@react-three/rapier"
import * as THREE from "three"
import type { Variant } from "@/domain/types"
import { spawnFor, insideApartment, leafDir } from "./colliders"
import { physicsBus } from "./bus"
import { walkInput } from "@/engine/runtime"
import { createDemoProject } from "@/data"
import { getDoorAngle, pickDoorId, toggleDoor } from "@/engine/doors"

export const EYE_HEIGHT = 1.65
const RADIUS = 0.25, HALF = 0.6 // капсула 1.7 м, центр 0.85
const JUMP_V = 4.0, G = 9.81
/** Дальность, с которой клавиша E берёт дверь в прицеле, м. */
const DOOR_REACH = 1.6

/** Точка появления по умолчанию — у входной двери варианта (x, y плана, yaw камеры). Принимает вариант или его id (демо A/B). */
export function getSpawn(variant: (Pick<Variant, "plan"> & { items?: Variant["items"] }) | string) {
  if (typeof variant === "string") {
    const v = createDemoProject().variants[variant]
    return v ? spawnFor(v) : { x: 0, y: 0, yaw: Math.PI }
  }
  return spawnFor(variant)
}

const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches

/** Мутации камеры/рендерера вынесены из компонента: это внешняя система (three), а не состояние React. */
function setFov(cam: THREE.PerspectiveCamera, fov: number) {
  cam.fov = fov
  cam.updateProjectionMatrix()
}

export function WalkController({ enabled, variant, spawn, onExit, touchControls = coarse }: { enabled: boolean; variant: Pick<Variant, "plan" | "items">; spawn?: { x: number; y: number; yaw?: number }; onExit?: () => void; touchControls?: boolean }) {
  const { camera, gl, scene } = useThree()
  const { world, rapier } = useRapier()
  const body = useRef<RapierRigidBody>(null)
  const sp = useMemo(() => spawn ?? getSpawn(variant), [spawn, variant])
  const exitRef = useRef(onExit)
  useEffect(() => void (exitRef.current = onExit), [onExit])
  const st = useRef({ yaw: sp.yaw ?? Math.PI, pitch: 0, vy: 0, grounded: false, keys: new Set<string>(), jump: false, wasLocked: false })
  // Контроллер создаётся и освобождается в одном эффекте: при StrictMode/повторном монтировании useMemo отдавал уже освобождённый объект.
  const prevDoor = useRef(new Map<string, number>())
  const ctrlRef = useRef<ReturnType<typeof world.createCharacterController> | null>(null)
  useEffect(() => {
    const make = () => {
      const c = world.createCharacterController(0.02)
      c.setApplyImpulsesToDynamicBodies(true)
      c.setCharacterMass(70)
      c.enableAutostep(0.22, 0.15, false)
      c.enableSnapToGround(0.2)
      c.setMaxSlopeClimbAngle((50 * Math.PI) / 180)
      c.setSlideEnabled(true)
      return c
    }
    const c = make()
    ctrlRef.current = c
    return () => {
      ctrlRef.current = null
      world.removeCharacterController(c)
    }
  }, [world])

  useEffect(() => {
    if (!enabled) return
    const cam = camera as THREE.PerspectiveCamera
    const saved = { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov }
    setFov(cam, 70)
    st.current.yaw = sp.yaw ?? Math.PI
    st.current.pitch = 0
    const el = gl.domElement
    const look = (dx: number, dy: number) => {
      st.current.yaw -= dx * 0.0025
      st.current.pitch = Math.max(-1.35, Math.min(1.35, st.current.pitch - dy * 0.0025))
    }
    const kd = (e: KeyboardEvent) => {
      st.current.keys.add(e.code)
      if (e.code === "Space") { st.current.jump = true; e.preventDefault() }
      if (e.code === "KeyE") toggleDoorInFront()
      if (e.code === "Escape") exitRef.current?.()
    }
    const ku = (e: KeyboardEvent) => st.current.keys.delete(e.code)
    const mm = (e: MouseEvent) => document.pointerLockElement === el && look(e.movementX, e.movementY)
    const plc = () => {
      if (document.pointerLockElement === el) st.current.wasLocked = true
      else if (st.current.wasLocked) exitRef.current?.()
    }
    const click = () => { if (document.pointerLockElement === el) toggleDoorInFront() }
    let last: { id: number; x: number; y: number } | null = null
    const pd = (e: PointerEvent) => { if (e.pointerType !== "mouse") last = { id: e.pointerId, x: e.clientX, y: e.clientY } }
    const pm = (e: PointerEvent) => {
      if (!last || last.id !== e.pointerId) return
      look((e.clientX - last.x) * 1.6, (e.clientY - last.y) * 1.6)
      last = { id: e.pointerId, x: e.clientX, y: e.clientY }
    }
    const pu = () => (last = null)
    const ray = new THREE.Raycaster(undefined, undefined, 0, DOOR_REACH)
    function toggleDoorInFront() {
      ray.setFromCamera(new THREE.Vector2(0, 0), cam)
      for (const h of ray.intersectObjects(scene.children, true)) {
        const id = pickDoorId(h.object)
        if (id) { toggleDoor(id, scene); return }
        if ((h.object as THREE.Mesh).isMesh && h.object.visible) return
      }
    }
    window.addEventListener("keydown", kd)
    window.addEventListener("keyup", ku)
    document.addEventListener("mousemove", mm)
    document.addEventListener("pointerlockchange", plc)
    el.addEventListener("click", click)
    el.addEventListener("pointerdown", pd)
    el.addEventListener("pointermove", pm)
    window.addEventListener("pointerup", pu)
    return () => {
      window.removeEventListener("keydown", kd)
      window.removeEventListener("keyup", ku)
      document.removeEventListener("mousemove", mm)
      document.removeEventListener("pointerlockchange", plc)
      el.removeEventListener("click", click)
      el.removeEventListener("pointerdown", pd)
      el.removeEventListener("pointermove", pm)
      window.removeEventListener("pointerup", pu)
      if (document.pointerLockElement === el) document.exitPointerLock()
      cam.position.copy(saved.pos)
      cam.quaternion.copy(saved.quat)
      cam.fov = saved.fov
      cam.updateProjectionMatrix()
    }
  }, [enabled, camera, gl, scene, sp])

  useFrame((_, dtRaw) => {
    const b = body.current
    if (!enabled || !b) return
    const dt = Math.min(dtRaw, 0.05)
    const s = st.current, K = s.keys
    const col = b.collider(0)
    if (!col) return
    let fw = walkInput.y, sd = walkInput.x
    if (K.has("KeyW") || K.has("ArrowUp")) fw += 1
    if (K.has("KeyS") || K.has("ArrowDown")) fw -= 1
    if (K.has("KeyA") || K.has("ArrowLeft")) sd -= 1
    if (K.has("KeyD") || K.has("ArrowRight")) sd += 1
    const f = [-Math.sin(s.yaw), -Math.cos(s.yaw)], r = [Math.cos(s.yaw), -Math.sin(s.yaw)]
    let mx = f[0] * fw + r[0] * sd, mz = f[1] * fw + r[1] * sd
    const len = Math.hypot(mx, mz)
    const speed = K.has("ShiftLeft") || K.has("ShiftRight") ? 3.2 : 1.5
    if (len > 1) { mx /= len; mz /= len }
    if (s.jump && s.grounded) s.vy = JUMP_V
    s.jump = false
    s.vy -= G * dt
    const want = { x: mx * speed * dt, y: s.vy * dt, z: mz * speed * dt }
    // Качающаяся створка не проходит сквозь игрока, а мягко отодвигает его (иначе капсула застревает в закрывшейся двери).
    const pos = b.translation()
    for (const { spec: dd } of physicsBus.doors.values()) {
      const a = getDoorAngle(dd.id) ?? dd.initialAngle
      const moved = prevDoor.current.get(dd.id) !== a
      prevDoor.current.set(dd.id, a)
      if (!moved) continue
      const [lx, ly] = leafDir(dd, a)
      const rx = pos.x - dd.hinge[0], ry = pos.z - dd.hinge[1]
      const u = Math.max(0, Math.min(dd.width, rx * lx + ry * ly))
      const vx = rx - lx * u, vy = ry - ly * u, dist = Math.hypot(vx, vy), need = RADIUS + 0.05 - dist
      if (need <= 0) continue
      const nx = dist > 1e-4 ? vx / dist : dd.swingNormal[0], ny = dist > 1e-4 ? vy / dist : dd.swingNormal[1]
      want.x += nx * need
      want.z += ny * need
    }
    const ctrl = ctrlRef.current
    if (!ctrl) return
    ctrl.computeColliderMovement(col, want, rapier.QueryFilterFlags.EXCLUDE_SENSORS)
    const mv = ctrl.computedMovement()
    s.grounded = ctrl.computedGrounded()
    if (s.grounded && s.vy < 0) s.vy = 0
    if (s.vy > 0 && mv.y < want.y * 0.5) s.vy = 0 // потолок
    const t = b.translation()
    let nx = t.x + mv.x, ny = t.y + mv.y, nz = t.z + mv.z
    // страховка: вне квартиры или провалился — назад на точку появления
    if (ny < -1.5 || !insideApartment(variant, nx, nz)) {
      if (ny < -1.5 || !insideApartment(variant, t.x, t.z)) { nx = sp.x; ny = HALF + RADIUS + 0.02; nz = sp.y; s.vy = 0 }
      else { nx = t.x; nz = t.z }
    }
    b.setNextKinematicTranslation({ x: nx, y: ny, z: nz })
    camera.position.set(nx, ny - (HALF + RADIUS) + EYE_HEIGHT, nz)
    camera.rotation.set(s.pitch, s.yaw, 0, "YXZ")
  })

  if (!enabled) return null
  return (
    <>
      <RigidBody ref={body} type="kinematicPosition" colliders={false} position={[sp.x, HALF + RADIUS + 0.02, sp.y]} enabledRotations={[false, false, false]}>
        <CapsuleCollider args={[HALF, RADIUS]} />
      </RigidBody>
      {touchControls && <TouchControls onJump={() => (st.current.jump = true)} />}
    </>
  )
}

/** Джойстик и кнопка прыжка (DOM поверх канваса). Пишут в общий walkInput. */
function TouchControls({ onJump }: { onJump: () => void }) {
  const [knob, setKnob] = useState<[number, number]>([0, 0])
  const origin = useRef<{ id: number; x: number; y: number } | null>(null)
  const R = 48
  return (
    <Html fullscreen calculatePosition={(_o, _c, s) => [s.width / 2, s.height / 2]} style={{ pointerEvents: "none" }} zIndexRange={[20, 0]}>
      <div
        style={{ position: "absolute", left: 24, bottom: 96, width: 120, height: 120, borderRadius: 60, background: "rgba(0,0,0,.25)", pointerEvents: "auto", touchAction: "none" }}
        onPointerDown={(e) => { origin.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; (e.target as HTMLElement).setPointerCapture(e.pointerId) }}
        onPointerMove={(e) => {
          const o = origin.current
          if (!o || o.id !== e.pointerId) return
          let dx = e.clientX - o.x, dy = e.clientY - o.y
          const l = Math.hypot(dx, dy)
          if (l > R) { dx = (dx / l) * R; dy = (dy / l) * R }
          setKnob([dx, dy])
          walkInput.x = dx / R
          walkInput.y = -dy / R
        }}
        onPointerUp={() => { origin.current = null; setKnob([0, 0]); walkInput.x = 0; walkInput.y = 0 }}
      >
        <div style={{ position: "absolute", left: 60 - 22 + knob[0], top: 60 - 22 + knob[1], width: 44, height: 44, borderRadius: 22, background: "rgba(255,255,255,.85)" }} />
      </div>
      <button
        aria-label="Прыжок"
        style={{ position: "absolute", right: 24, bottom: 110, width: 72, height: 72, borderRadius: 36, border: 0, background: "rgba(255,255,255,.85)", font: "600 14px system-ui", pointerEvents: "auto", touchAction: "none" }}
        onPointerDown={(e) => { e.stopPropagation(); onJump() }}
      >
        Прыжок
      </button>
    </Html>
  )
}
