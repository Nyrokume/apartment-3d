// Монтируется внутри <Canvas> всегда (и без физики): двигает створки после toggleDoor и просит кадры, пока идёт анимация.
// Переключатель «Двери открыты» открывает/закрывает все двери варианта тем же путём, что и клик по двери.
import { useEffect, useRef } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import { onDoorsChange, setAllDoors, tickDoors } from "@/engine/doors"
import { installSceneHook } from "@/engine/sceneState"
import { useUi } from "@/store"

export function DoorAnimator() {
  const { scene, gl, camera, invalidate } = useThree()
  const doorsOpen = useUi((s) => s.view.doorsOpen)
  const prevOpen = useRef(doorsOpen)
  useEffect(() => {
    installSceneHook({ scene, gl, camera })
    return onDoorsChange(() => invalidate())
  }, [scene, gl, camera, invalidate])
  useEffect(() => {
    if (prevOpen.current === doorsOpen) return
    prevOpen.current = doorsOpen
    setAllDoors(doorsOpen, scene)
  }, [doorsOpen, scene])
  useFrame((_, dt) => {
    if (tickDoors(Math.min(dt, 0.05))) invalidate()
  })
  return null
}
