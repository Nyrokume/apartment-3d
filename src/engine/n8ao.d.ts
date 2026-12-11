declare module "n8ao" {
  import type { Camera, Scene } from "three"
  import { Pass } from "three/addons/postprocessing/Pass.js"
  export class N8AOPass extends Pass {
    constructor(scene: Scene, camera: Camera, width?: number, height?: number)
    configuration: { aoRadius: number; distanceFalloff: number; intensity: number; halfRes: boolean; gammaCorrection: boolean; aoSamples: number; denoiseSamples: number; denoiseRadius: number; color: import("three").Color }
    setQualityMode(mode: "Performance" | "Low" | "Medium" | "High" | "Ultra"): void
    setSize(w: number, h: number): void
  }
}
