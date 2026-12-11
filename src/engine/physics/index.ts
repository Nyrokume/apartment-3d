// Ленивая точка входа физики: const { PhysicsWorld, WalkController } = await import("@/engine/physics")
export { PhysicsWorld } from "./PhysicsWorld"
export { WalkController, getSpawn, EYE_HEIGHT } from "./WalkController"
export { buildPhysicsModel, spawnFor, insideApartment, leafDir } from "./colliders"
export type { BoxCollider, DoorSpec, PhysicsModel } from "./colliders"
