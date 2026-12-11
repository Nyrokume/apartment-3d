// «Нормальный» рендер: sRGB, ACES/AgX с экспозицией, мягкие тени солнца, AO (N8AO), SMAA, мягкое свечение вечером/ночью.
// Пресеты: low — телефон (без AO и постобработки, 1 тень солнца 1024, мало точечных источников), medium, high.
// Свечение (bloom) живёт здесь: пока конвейер смонтирован, NightBloom отключается сам — двойного bloom не будет.
import { useEffect, useMemo } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js"
import { RenderPass } from "three/addons/postprocessing/RenderPass.js"
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js"
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js"
import { OutputPass } from "three/addons/postprocessing/OutputPass.js"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { N8AOPass } from "n8ao"
import { engineState, installSceneHook, registerEnforcer } from "@/engine/sceneState"
import { pipelineState, type RenderQuality } from "@/engine/renderQuality"

export type { RenderQuality } from "@/engine/renderQuality"

const PRESET: Record<RenderQuality, { dpr: number; sun: number; ao: false | "half" | "full"; smaa: boolean; bloom: boolean }> = {
  low: { dpr: 1, sun: 1024, ao: false, smaa: false, bloom: false },
  medium: { dpr: 1.5, sun: 2048, ao: "half", smaa: true, bloom: true },
  high: { dpr: 2, sun: 4096, ao: "full", smaa: true, bloom: true },
}

registerEnforcer("quality", (scene) => {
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

export function RenderPipeline({ quality = "medium", exposure = 1, toneMapping = "aces", bloom = true }: { quality?: RenderQuality; exposure?: number; toneMapping?: "aces" | "agx"; bloom?: boolean }) {
  const { gl, scene, camera, size, invalidate } = useThree()
  const p = PRESET[quality]

  useEffect(() => {
    installSceneHook({ scene, gl, camera })
    pipelineState.active++
    return () => void pipelineState.active--
  }, [scene, gl, camera])

  useEffect(() => {
    engineState.quality = quality
    engineState.exposure = exposure
    gl.outputColorSpace = THREE.SRGBColorSpace
    gl.toneMapping = toneMapping === "agx" ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping
    gl.shadowMap.enabled = true
    gl.shadowMap.type = quality === "low" ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
    gl.shadowMap.needsUpdate = true
    gl.setPixelRatio(Math.min(typeof devicePixelRatio === "number" ? devicePixelRatio : 1, p.dpr))
    if (!scene.environment) {
      const pm = new THREE.PMREMGenerator(gl)
      scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
      pm.dispose()
    }
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined
      if (m) (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true))
    })
    invalidate()
  }, [quality, exposure, toneMapping, gl, scene, p.dpr, invalidate])

  const chain = useMemo(() => {
    if (!p.ao && !p.smaa && !p.bloom) return null
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 0 })
    const composer = new EffectComposer(gl, target)
    composer.addPass(new RenderPass(scene, camera))
    let ao: InstanceType<typeof N8AOPass> | null = null
    if (p.ao) {
      ao = new N8AOPass(scene, camera, 1, 1)
      ao.configuration.aoRadius = 0.6
      ao.configuration.distanceFalloff = 0.6
      ao.configuration.intensity = 2.2
      ao.configuration.halfRes = p.ao === "half"
      ao.configuration.gammaCorrection = false
      ao.setQualityMode(p.ao === "half" ? "Medium" : "High")
      composer.addPass(ao)
    }
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.35, 0.9)
    bloomPass.enabled = false
    if (p.bloom) composer.addPass(bloomPass)
    composer.addPass(new OutputPass())
    if (p.smaa) composer.addPass(new SMAAPass(1, 1))
    return { composer, bloomPass, ao }
  }, [gl, scene, camera, p.ao, p.smaa, p.bloom])

  useEffect(() => {
    if (!chain) return
    chain.composer.setPixelRatio(gl.getPixelRatio())
    chain.composer.setSize(size.width, size.height)
    invalidate()
  }, [chain, size, gl, invalidate])
  useEffect(() => () => chain?.composer.dispose(), [chain])

  useFrame((_, dt) => {
    if (!chain) return gl.render(scene, camera)
    const mode = engineState.mode
    chain.bloomPass.enabled = bloom && mode !== "day"
    chain.bloomPass.strength = mode === "night" ? 0.32 : 0.18
    chain.composer.render(dt)
  }, 1)
  return null
}
