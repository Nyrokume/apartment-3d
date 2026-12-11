// Готовый мост для Viewport3D: монтируется внутри <Canvas> и вызывает applyStyle / applyLighting.
// Состояние приходит пропсами — стор и шапка остаются за оболочкой (Front.end.master).
import { useEffect } from "react"
import { useThree } from "@react-three/fiber"
import type { StyleId } from "@/domain/styleId"
import type { LightingMode } from "@/domain/lightingMode"
import { applyStyle } from "@/engine/styles"
import { applyLighting } from "@/engine/lighting"
import { NightBloom } from "./NightBloom"

const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches
const EMPTY: ReadonlySet<string> = new Set()

export function StyleLightingBridge({ style, lighting, off = EMPTY, variantId, bloom = !coarse }: { style: StyleId; lighting: LightingMode; off?: ReadonlySet<string>; variantId: string; bloom?: boolean }) {
  const { scene, gl, camera, invalidate } = useThree()
  useEffect(() => {
    applyStyle({ scene, gl, camera, variantId, invalidate }, style)
  }, [scene, gl, camera, variantId, invalidate, style])
  useEffect(() => {
    applyLighting({ scene, gl, camera, variantId, invalidate }, { mode: lighting, off })
  }, [scene, gl, camera, variantId, invalidate, lighting, off])
  return bloom && lighting !== "day" ? <NightBloom strength={lighting === "night" ? 0.35 : 0.2} /> : null
}
