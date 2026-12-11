// Фото-рендер: прогрессивная трассировка пути (three-gpu-pathtracer) текущего вида в Blob PNG.
// Модуль грузится лениво: const { renderPhoto } = await import("@/engine/photo/renderPhoto").
// Сцена и модель проекта не меняются; размер холста и камера восстанавливаются. Отмена — AbortSignal.
import * as THREE from "three"

export interface PhotoRuntime { scene: THREE.Scene; gl: THREE.WebGLRenderer; camera: THREE.Camera }
export interface PhotoOptions {
  width?: number
  height?: number
  /** Число проходов трассировки (качество). */
  samples?: number
  onProgress?: (p: number) => void
  signal?: AbortSignal
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"))

/** Поддерживает ли контекст трассировку (WebGL2 + float-текстуры). */
export function canPathTrace(gl: THREE.WebGLRenderer) {
  const ctx = gl.getContext()
  return typeof WebGL2RenderingContext !== "undefined" && ctx instanceof WebGL2RenderingContext && !!ctx.getExtension("EXT_color_buffer_float")
}

export async function renderPhoto(rt: PhotoRuntime, opts: PhotoOptions = {}): Promise<Blob> {
  const { gl, scene } = rt
  const cam0 = rt.camera as THREE.PerspectiveCamera
  const W = opts.width ?? 1600, H = opts.height ?? 1000, N = Math.max(1, opts.samples ?? 64)
  const abort = () => { if (opts.signal?.aborted) throw new DOMException("Отменено", "AbortError") }
  abort()
  const saved = { size: gl.getSize(new THREE.Vector2()), dpr: gl.getPixelRatio(), auto: gl.autoClear }
  const cam = cam0.clone()
  if (cam.isPerspectiveCamera) { cam.aspect = W / H; cam.updateProjectionMatrix() }
  const canvas = gl.domElement
  const restore = () => {
    gl.setPixelRatio(saved.dpr)
    gl.setSize(saved.size.x, saved.size.y, false)
    gl.autoClear = saved.auto
  }
  gl.setPixelRatio(1)
  gl.setSize(W, H, false)
  try {
    if (!canPathTrace(gl)) throw new Error("no-pathtrace")
    const { WebGLPathTracer } = await import("three-gpu-pathtracer")
    abort()
    const pt = new WebGLPathTracer(gl)
    pt.tiles.set(2, 2)
    pt.renderToCanvas = true
    pt.minSamples = 0
    pt.renderDelay = 0
    pt.fadeDuration = 0
    pt.bounces = 4
    pt.filterGlossyFactor = 0.5
    pt.setScene(scene, cam)
    try {
      while (pt.samples < N) {
        abort()
        pt.renderSample()
        opts.onProgress?.(Math.min(1, pt.samples / N))
        await frame()
      }
      const blob = await toBlob(canvas)
      opts.onProgress?.(1)
      return blob
    } finally {
      pt.dispose()
    }
  } catch (e) {
    if ((e as DOMException).name === "AbortError") throw e
    // запасной путь: обычный растровый кадр в нужном разрешении
    gl.render(scene, cam)
    const blob = await toBlob(canvas)
    opts.onProgress?.(1)
    return blob
  } finally {
    restore()
    gl.render(scene, cam0)
  }
}
