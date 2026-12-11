// Мягкое свечение ламп и LED (UnrealBloom). Рендер забирает себе через useFrame(…, 1).
// На телефоне по умолчанию выключено — монтировать только если enabled.
import { useEffect, useMemo } from "react"
import { useFrame, useThree } from "@react-three/fiber"
import * as THREE from "three"
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js"
import { RenderPass } from "three/addons/postprocessing/RenderPass.js"
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js"
import { OutputPass } from "three/addons/postprocessing/OutputPass.js"
import { pipelineState } from "@/engine/renderQuality"

export function NightBloom({ strength = 0.35, radius = 0.3, threshold = 0.92 }: { strength?: number; radius?: number; threshold?: number }) {
  const { gl, scene, camera, size, invalidate } = useThree()
  const composer = useMemo(() => {
    const c = new EffectComposer(gl, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }))
    c.addPass(new RenderPass(scene, camera))
    c.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), strength, radius, threshold))
    c.addPass(new OutputPass())
    return c
  }, [gl, scene, camera, strength, radius, threshold])
  useEffect(() => {
    composer.setPixelRatio(Math.min(gl.getPixelRatio(), 1.5))
    composer.setSize(size.width, size.height)
    invalidate()
  }, [composer, size, gl, invalidate])
  useEffect(() => () => composer.dispose(), [composer])
  // если смонтирован RenderPipeline, свечение делает он — здесь просто обычный кадр
  useFrame(() => (pipelineState.active > 0 ? undefined : composer.render()), pipelineState.active > 0 ? 0 : 1)
  return null
}
