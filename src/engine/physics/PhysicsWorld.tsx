// Физика квартиры (Rapier, wasm). Модуль грузится лениво: import("@/engine/physics") при входе в прогулку.
// Статические коллайдеры стен/пола/потолка/мебели + страховочный короб, двери — кинематические створки (угол из engine/doors.ts).
import { useEffect, useMemo, useRef, type ReactNode } from "react"
import { useFrame } from "@react-three/fiber"
import { CuboidCollider, Physics, RigidBody, type RapierRigidBody } from "@react-three/rapier"
import * as THREE from "three"
import type { Variant } from "@/domain/types"
import { buildPhysicsModel, type DoorSpec } from "./colliders"
import { doorRuntime, getDoorAngle } from "@/engine/doors"
import { useUi } from "@/store"
import { physicsBus } from "./bus"

/**
 * Створка в физике — кинематическое тело: его поворот каждый кадр берётся из общего состояния дверей (engine/doors.ts),
 * тем же углом, которым двигается видимая створка. Динамическая створка на шарнире с замками осей вела себя непредсказуемо
 * (ось поворота не совпадала с мировой Y: створки застывали или улетали), а на экране оставалась вторая, безстилевая копия.
 */
function Door({ d }: { d: DoorSpec }) {
  const body = useRef<RapierRigidBody>(null)
  const last = useRef<number>(NaN)
  const rot = useMemo(() => new THREE.Quaternion(), [])
  const axis = useMemo(() => new THREE.Vector3(0, 1, 0), [])
  const a0 = getDoorAngle(d.id) ?? (useUi.getState().view.doorsOpen ? d.initialAngle : 0)
  useEffect(() => {
    physicsBus.doors.set(d.id, { spec: d, body: () => body.current })
    return () => void physicsBus.doors.delete(d.id)
  }, [d])
  useFrame(() => {
    const b = body.current
    if (!b) return
    const a = getDoorAngle(d.id) ?? a0
    if (a === last.current) return
    last.current = a
    rot.setFromAxisAngle(axis, d.closedRotY + d.sign * a)
    b.setNextKinematicRotation(rot)
  })
  const lw = d.width, lh = d.height
  return (
    <RigidBody ref={body} type="kinematicPosition" position={[d.hinge[0], 0, d.hinge[1]]} rotation={[0, d.closedRotY + d.sign * a0, 0]} colliders={false}>
      <CuboidCollider args={[lw / 2 - 0.02, lh / 2, 0.02]} position={[lw / 2 + 0.01, lh / 2 + 0.005, 0]} friction={0.2} />
    </RigidBody>
  )
}

/** Обёртка сцены. enabled=false — просто дети (без wasm-мира). variant — активный вариант (модель проекта). */
export function PhysicsWorld({ enabled, variant, children, debug = false }: { enabled: boolean; variant: Pick<Variant, "plan" | "items">; children?: ReactNode; debug?: boolean }) {
  const model = useMemo(() => buildPhysicsModel(variant), [variant])
  // статические коллайдеры зависят от стен и мебели: ключ пересобирает их при изменении
  const staticKey = useMemo(() => model.boxes.map((b) => b.id + b.pos.map((v) => v.toFixed(2)).join()).join("|").length + ":" + model.boxes.length, [model])
  useEffect(() => {
    doorRuntime.walk = enabled
    physicsBus.model = enabled ? model : null
    return () => {
      doorRuntime.walk = false
      physicsBus.model = null
    }
  }, [enabled, model])
  if (!enabled) return <>{children}</>
  return (
    <Physics gravity={[0, -9.81, 0]} timeStep="vary" debug={debug}>
      <RigidBody key={staticKey} type="fixed" colliders={false}>
        {model.boxes.map((b) => (
          <CuboidCollider key={b.id} args={b.half} position={b.pos} rotation={[0, b.rotY, 0]} friction={b.kind === "floor" ? 1 : 0.1} />
        ))}
      </RigidBody>
      {model.doors.map((d) => <Door key={d.id + d.hinge.join()} d={d} />)}
      {children}
    </Physics>
  )
}
