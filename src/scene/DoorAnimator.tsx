// Монтируется внутри <Canvas> всегда (и без физики): двигает створки после toggleDoor и просит кадры, пока идёт анимация.
import { useEffect } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { onDoorsChange, tickDoors } from "@/engine/doors"
import { installSceneHook } from "@/engine/sceneState"

export function DoorAnimator() {
  const { scene, gl, camera, invalidate } = useThree()
  useEffect(() => {
    installSceneHook({ scene, gl, camera })
    return onDoorsChange(() => invalidate())
  }, [scene, gl, camera, invalidate])
  useFrame((_, dt) => {
    if (tickDoors(Math.min(dt, 0.05))) invalidate()
  })
  return null
}
