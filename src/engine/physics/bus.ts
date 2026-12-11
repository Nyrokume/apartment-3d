import type { RapierRigidBody } from "@react-three/rapier"
import type { DoorSpec, PhysicsModel } from "./colliders"

/** Связь мира физики и контроллера прогулки (без React-контекста, чтобы не зависеть от порядка монтирования). */
export const physicsBus = {
  model: null as PhysicsModel | null,
  doors: new Map<string, { spec: DoorSpec; body: () => RapierRigidBody | null }>(),
}
