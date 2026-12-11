// Физика квартиры (Rapier, wasm). Модуль грузится лениво: import("@/engine/physics") при входе в прогулку.
// Статические коллайдеры стен/пола/потолка/мебели + страховочный короб, двери — динамические створки на revolute joint.
import { useEffect, useMemo, useRef, type ReactNode } from "react"
import { useFrame } from "@react-three/fiber"
import { CuboidCollider, Physics, RigidBody, useRevoluteJoint, type RapierRigidBody } from "@react-three/rapier"
import * as THREE from "three"
import type { Variant } from "@/domain/types"
import { buildPhysicsModel, type DoorSpec } from "./colliders"
import { doorRuntime, getDoorAngle, getDoorTarget, setDoorAngle } from "@/engine/doors"
import { physicsBus } from "./bus"

const leafMat = new THREE.MeshStandardMaterial({ color: "#d9cfc1", roughness: 0.55 })
const handleMat = new THREE.MeshStandardMaterial({ color: "#1e1e20", roughness: 0.35, metalness: 0.6 })

function Door({ d }: { d: DoorSpec }) {
  const anchor = useRef<RapierRigidBody>(null)
  const leaf = useRef<RapierRigidBody>(null)
  const a0 = getDoorAngle(d.id) ?? d.initialAngle
  const joint = useRevoluteJoint(anchor as never, leaf as never, [[0, 0, 0], [0, 0, 0], [0, 1, 0], d.limits])
  const motorUntil = useRef(0)
  const lastTarget = useRef<number | undefined>(undefined)
  useEffect(() => {
    const j = joint.current
    if (!j) return
    j.configureMotorVelocity(0, 0.6)
  }, [joint])
  useEffect(() => {
    physicsBus.doors.set(d.id, { spec: d, body: () => leaf.current })
    return () => void physicsBus.doors.delete(d.id)
  }, [d])
  useFrame(() => {
    const j = joint.current, b = leaf.current
    if (!j || !b) return
    const q = b.rotation()
    const rotY = new THREE.Euler().setFromQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w), "YXZ").y
    let rel = rotY - d.closedRotY
    rel = Math.atan2(Math.sin(rel), Math.cos(rel))
    const angle = Math.max(0, Math.min(d.openAngle, rel * d.sign))
    const t = getDoorTarget(d.id)
    if (t !== undefined && t !== lastTarget.current && Math.abs(t - angle) > 0.02) {
      lastTarget.current = t
      motorUntil.current = performance.now() + 1600
      j.configureMotorPosition(t * d.sign, 60, 12)
      b.wakeUp()
    }
    if (motorUntil.current && performance.now() > motorUntil.current) {
      motorUntil.current = 0
      j.configureMotorVelocity(0, 0.6)
    }
    setDoorAngle(d.id, angle, d.openAngle)
    lastTarget.current = getDoorTarget(d.id)
  })
  const rot = d.closedRotY + d.sign * a0
  const lw = d.width, lh = d.height
  return (
    <>
      <RigidBody ref={anchor} type="fixed" position={[d.hinge[0], 0, d.hinge[1]]} rotation={[0, d.closedRotY, 0]} colliders={false} />
      <RigidBody ref={leaf} type="dynamic" position={[d.hinge[0], 0, d.hinge[1]]} rotation={[0, rot, 0]} colliders={false} gravityScale={0} angularDamping={3} linearDamping={6} enabledTranslations={[true, false, true]} enabledRotations={[false, true, false]} canSleep>
        <CuboidCollider args={[lw / 2 - 0.02, lh / 2, 0.02]} position={[lw / 2 + 0.01, lh / 2 + 0.005, 0]} density={30} friction={0.2} />
        <mesh position={[lw / 2, lh / 2, 0]} material={leafMat} castShadow receiveShadow userData={{ doorLeaf: { id: d.id, physics: true } }}>
          <boxGeometry args={[lw, lh, 0.04]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[lw - 0.12, 1.0, s * 0.045]} material={handleMat} userData={{ doorLeaf: { id: d.id, physics: true } }}>
            <boxGeometry args={[0.13, 0.02, 0.02]} />
          </mesh>
        ))}
      </RigidBody>
    </>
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
