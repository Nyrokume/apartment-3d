// Базовая часть качества рендера, не требующая тяжёлых модулей: sRGB, тональная кривая, тип теней, пресет солнца и лимит источников.
// Для low монтируется только она (RenderPipeline с N8AO и композером не грузится); medium/high добавляют конвейер поверх.
import { useEffect } from "react"
import { useThree } from "@react-three/fiber"
import * as THREE from "three"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { sceneSignature } from "@/engine/sceneRev"
import { engineState, installSceneHook, registerEnforcer } from "@/engine/sceneState"
import type { RenderQuality } from "@/engine/renderQuality"

export const PRESET: Record<RenderQuality, { dpr: number; sun: number; ao: false | "half" | "full"; smaa: boolean; bloom: boolean }> = {
  low: { dpr: 1, sun: 1024, ao: false, smaa: false, bloom: false },
  medium: { dpr: 1.5, sun: 2048, ao: "half", smaa: true, bloom: true },
  high: { dpr: 2, sun: 4096, ao: "full", smaa: true, bloom: true },
}

let qualityKey = ""
registerEnforcer("quality", (scene) => {
  const key = sceneSignature(scene) + "|" + engineState.quality
  if (key === qualityKey) return
  qualityKey = key
  const p = PRESET[engineState.quality]
  scene.traverse((o) => {
    const l = o as THREE.DirectionalLight
    if (!l.isDirectionalLight || !l.castShadow) return
    if (l.shadow.mapSize.x !== p.sun) {
      l.shadow.mapSize.set(p.sun, p.sun)
      l.shadow.map?.dispose()
      l.shadow.map = null as never
    }
    l.shadow.radius = engineState.quality === "low" ? 1 : 4
    l.shadow.blurSamples = 12
  })
})

/** Настройка WebGLRenderer и сцены (внешние объекты three; вне компонента, чтобы не нарушать правила хуков React). */
function configureRenderer(gl: THREE.WebGLRenderer, scene: THREE.Scene, quality: RenderQuality, toneMapping: "aces" | "agx", dpr: number) {
  gl.outputColorSpace = THREE.SRGBColorSpace
  gl.toneMapping = toneMapping === "agx" ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping
  gl.shadowMap.enabled = true
  gl.shadowMap.type = quality === "low" ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
  gl.shadowMap.needsUpdate = true
  gl.setPixelRatio(Math.min(typeof devicePixelRatio === "number" ? devicePixelRatio : 1, dpr))
  if (!scene.environment) {
    const pm = new THREE.PMREMGenerator(gl)
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
    pm.dispose()
  }
  scene.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
    if (m) (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true))
  })
}

export function QualityBase({ quality = "medium", exposure = 1, toneMapping = "aces" }: { quality?: RenderQuality; exposure?: number; toneMapping?: "aces" | "agx" }) {
  const { gl, scene, camera, invalidate } = useThree()
  useEffect(() => installSceneHook({ scene, gl, camera }), [scene, gl, camera])
  useEffect(() => {
    engineState.quality = quality
    engineState.exposure = exposure
    configureRenderer(gl, scene, quality, toneMapping, PRESET[quality].dpr)
    invalidate()
  }, [quality, exposure, toneMapping, gl, scene, invalidate])
  return null
}
