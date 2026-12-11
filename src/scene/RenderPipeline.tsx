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
import { N8AOPass } from "n8ao"
import { engineState } from "@/engine/sceneState"
import { PRESET, QualityBase } from "./QualityBase"
import { pipelineState, type RenderQuality } from "@/engine/renderQuality"

export type { RenderQuality } from "@/engine/renderQuality"

function renderChain(chain: { composer: EffectComposer; bloomPass: UnrealBloomPass }, dt: number, bloomOn: boolean, strength: number) {
  chain.bloomPass.enabled = bloomOn
  chain.bloomPass.strength = strength
  chain.composer.render(dt)
}

export function RenderPipeline({ quality = "medium", exposure = 1, toneMapping = "aces", bloom = true }: { quality?: RenderQuality; exposure?: number; toneMapping?: "aces" | "agx"; bloom?: boolean }) {
  const { gl, scene, camera, size, invalidate } = useThree()
  const p = PRESET[quality]

  useEffect(() => {
    pipelineState.active++
    return () => void pipelineState.active--
  }, [])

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
    renderChain(chain, dt, bloom && mode !== "day", mode === "night" ? 0.32 : 0.18)
  }, 1)
  return <QualityBase quality={quality} exposure={exposure} toneMapping={toneMapping} />
}
