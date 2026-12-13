// Безголовая симуляция прогулки на том же Rapier и с теми же параметрами контроллера, что WalkController
// (капсула r = 0.25, полувысота 0.6, autostep 0.22, snap 0.2, страховка insideApartment). Только для тестов и аудита.
import RAPIER from "@dimforge/rapier3d-compat"
import type { Variant } from "@/domain/types"
import { buildPhysicsModel, insideApartment, type PhysicsModel } from "./colliders"

export const SIM = { RADIUS: 0.25, HALF: 0.6, SPEED: 1.5, DT: 1 / 60, JUMP_V: 4.0, G: 9.81 }
let ready: Promise<void> | null = null
export const initRapier = () => (ready ??= RAPIER.init())

export interface Sim {
  model: PhysicsModel
  pos: () => { x: number; y: number; z: number }
  teleport: (x: number, z: number) => void
  /** Один кадр: желаемое горизонтальное смещение за кадр (м) и прыжок. */
  step: (dx: number, dz: number, jump?: boolean) => void
  /** Идти к точке (x, z плана); true — дошли (ближе tol) за maxSteps кадров. */
  walkTo: (x: number, z: number, maxSteps?: number, tol?: number) => boolean
  grounded: () => boolean
  free: () => void
}

/** doorAngle: угол створок (рад) по id проёма, по умолчанию — начальный угол модели (открыты). */
export function makeSim(v: Pick<Variant, "plan" | "items">, opts: { doorAngle?: (id: string, open: number) => number } = {}): Sim {
  const model = buildPhysicsModel(v)
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  const fixed = world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
  const q = (ry: number) => ({ x: 0, y: Math.sin(ry / 2), z: 0, w: Math.cos(ry / 2) })
  for (const b of model.boxes) {
    world.createCollider(RAPIER.ColliderDesc.cuboid(b.half[0], b.half[1], b.half[2]).setTranslation(b.pos[0], b.pos[1], b.pos[2]).setRotation(q(b.rotY)).setFriction(b.kind === "floor" ? 1 : 0.1), fixed)
  }
  for (const d of model.doors) {
    const a = opts.doorAngle ? opts.doorAngle(d.id, d.openAngle) : d.initialAngle
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(d.hinge[0], 0, d.hinge[1]).setRotation(q(d.closedRotY + d.sign * a)))
    // как в PhysicsWorld.Door
    world.createCollider(RAPIER.ColliderDesc.cuboid(d.width / 2 - 0.02, d.height / 2, 0.02).setTranslation(d.width / 2 + 0.01, d.height / 2 + 0.005, 0).setFriction(0.2), body)
  }
  const pb = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, SIM.HALF + SIM.RADIUS + 0.02, 0))
  const col = world.createCollider(RAPIER.ColliderDesc.capsule(SIM.HALF, SIM.RADIUS), pb)
  const c = world.createCharacterController(0.02)
  c.setApplyImpulsesToDynamicBodies(true)
  c.setCharacterMass(70)
  c.enableAutostep(0.22, 0.15, false)
  c.enableSnapToGround(0.2)
  c.setMaxSlopeClimbAngle((50 * Math.PI) / 180)
  c.setSlideEnabled(true)
  let vy = 0, grounded = false
  const spawnY = SIM.HALF + SIM.RADIUS + 0.02
  let home = { x: 0, z: 0 }
  const teleport = (x: number, z: number) => { home = { x, z }; pb.setTranslation({ x, y: spawnY, z }, true); pb.setNextKinematicTranslation({ x, y: spawnY, z }); world.step(); vy = 0 }
  const step = (dx: number, dz: number, jump = false) => {
    if (jump && grounded) vy = SIM.JUMP_V
    vy -= SIM.G * SIM.DT
    const want = { x: dx, y: vy * SIM.DT, z: dz }
    c.computeColliderMovement(col, want, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS)
    const mv = c.computedMovement()
    grounded = c.computedGrounded()
    if (grounded && vy < 0) vy = 0
    if (vy > 0 && mv.y < want.y * 0.5) vy = 0
    const t = pb.translation()
    let nx = t.x + mv.x, ny = t.y + mv.y, nz = t.z + mv.z
    // страховка WalkController (дословно)
    if (ny < -1.5 || !insideApartment(v, nx, nz)) {
      if (ny < -1.5 || !insideApartment(v, t.x, t.z)) { nx = home.x; ny = spawnY; nz = home.z; vy = 0 }
      else { nx = t.x; nz = t.z }
    }
    pb.setNextKinematicTranslation({ x: nx, y: ny, z: nz })
    world.step()
  }
  const walkTo = (x: number, z: number, maxSteps = 900, tol = 0.12) => {
    for (let i = 0; i < maxSteps; i++) {
      const t = pb.translation()
      const ex = x - t.x, ez = z - t.z, l = Math.hypot(ex, ez)
      if (l < tol) return true
      const s = Math.min(l, SIM.SPEED * SIM.DT)
      step((ex / l) * s, (ez / l) * s)
    }
    const t = pb.translation()
    return Math.hypot(x - t.x, z - t.z) < tol
  }
  return { model, pos: () => pb.translation(), teleport, step, walkTo, grounded: () => grounded, free: () => world.free() }
}
