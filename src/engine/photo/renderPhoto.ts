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
/** Почему фото получилось растровым, а не трассировкой пути. */
export type PhotoFallbackCode = "no-webgl2" | "no-float-buffers" | "pathtracer-failed"
export interface PhotoResult {
  /** PNG-кадр. */
  blob: Blob
  /** true — прогрессивная трассировка пути; false — запасной обычный растровый кадр (качество ниже). */
  pathTraced: boolean
  /** Заполнено только при pathTraced === false: машинный код причины. */
  reasonCode?: PhotoFallbackCode
  /** Заполнено только при pathTraced === false: текст причины (для логов / подсказки в диалоге). */
  reason?: string
  /** Сколько проходов трассировки реально накоплено (0 у растрового кадра). */
  samples: number
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
const toBlob = (c: HTMLCanvasElement) => new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"))

/** Поддерживает ли контекст трассировку (WebGL2 + float-текстуры); для подсказки в диалоге до запуска. */
export function pathTraceSupport(gl: THREE.WebGLRenderer): { ok: true } | { ok: false; code: PhotoFallbackCode; reason: string } {
  const ctx = gl.getContext()
  if (typeof WebGL2RenderingContext === "undefined" || !(ctx instanceof WebGL2RenderingContext)) return { ok: false, code: "no-webgl2", reason: "Нужен WebGL2" }
  if (!ctx.getExtension("EXT_color_buffer_float")) return { ok: false, code: "no-float-buffers", reason: "Видеокарта не поддерживает float-буферы (EXT_color_buffer_float)" }
  return { ok: true }
}
export const canPathTrace = (gl: THREE.WebGLRenderer) => pathTraceSupport(gl).ok

/**
 * Трассировщику нужна environment-карта с пикселями (equirect DataTexture). Сцена же держит PMREM-текстуру
 * (cube-UV из RenderPipeline) — у неё нет image.data, и three-gpu-pathtracer падал в EquirectHdrInfoUniform.updateFrom
 * с «Cannot read properties of undefined (reading '0')». На время трассировки подставляем простое небо-gradient.
 */
function skyEquirect() {
  const w = 128, h = 64, data = new Float32Array(w * h * 4)
  const top = new THREE.Color("#cfe0ff"), mid = new THREE.Color("#f4efe8"), bot = new THREE.Color("#8d857b"), c = new THREE.Color()
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1) // 0 — зенит, 1 — надир
    if (t < 0.5) c.copy(top).lerp(mid, t * 2)
    else c.copy(mid).lerp(bot, (t - 0.5) * 2)
    for (let x = 0; x < w; x++) data.set([c.r, c.g, c.b, 1], (y * w + x) * 4)
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType)
  tex.mapping = THREE.EquirectangularReflectionMapping
  tex.colorSpace = THREE.LinearSRGBColorSpace
  tex.minFilter = tex.magFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

/**
 * WebGLPathTracer.dispose() в three-gpu-pathtracer 0.0.23 обращается к несуществующему this._renderQuad (поле называется _quad)
 * и бросает TypeError — раньше это превращало успешную трассировку в «запасной» растровый кадр. Освобождаем сами и не падаем.
 */
function disposeTracer(pt: InstanceType<typeof import("three-gpu-pathtracer").WebGLPathTracer>) {
  const p = pt as unknown as { _quad?: { dispose(): void; material: THREE.Material }; _renderQuad?: { dispose(): void; material: THREE.Material }; _pathTracer?: { dispose(): void }; _lowResPathTracer?: { dispose(): void } }
  try {
    const q = p._renderQuad ?? p._quad
    q?.dispose()
    q?.material.dispose()
    p._pathTracer?.dispose()
    p._lowResPathTracer?.dispose()
  } catch (e) {
    console.warn("[renderPhoto] dispose трассировщика:", e)
  }
}

/**
 * Снимает текущий вид. Никогда не «молчит» про запасной путь: смотрите `pathTraced` / `reason` в результате.
 * Отмена (AbortSignal) — исключение AbortError. Модель и сцена после вызова прежние (environment подменяется временно).
 */
export async function renderPhoto(rt: PhotoRuntime, opts: PhotoOptions = {}): Promise<PhotoResult> {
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
  const env0 = scene.environment, envI0 = scene.environmentIntensity
  let fallback: { code: PhotoFallbackCode; reason: string } | null = null
  let skyTex: THREE.DataTexture | null = null
  gl.setPixelRatio(1)
  gl.setSize(W, H, false)
  try {
    const sup = pathTraceSupport(gl)
    if (!sup.ok) { fallback = { code: sup.code, reason: sup.reason }; throw new Error(sup.reason) }
    skyTex = skyEquirect()
    scene.environment = skyTex
    scene.environmentIntensity = Math.min(1.2, envI0 * 3) // у трассировки нет ночного/дневного «запаса» растрового IBL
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
      return { blob, pathTraced: true, samples: Math.round(pt.samples) }
    } finally {
      disposeTracer(pt)
    }
  } catch (e) {
    if ((e as DOMException).name === "AbortError") throw e
    if (!fallback) fallback = { code: "pathtracer-failed", reason: e instanceof Error ? e.message : String(e) }
    console.warn("[renderPhoto] трассировка недоступна, растровый кадр:", fallback.reason)
    // запасной путь: обычный растровый кадр в нужном разрешении
    scene.environment = env0
    scene.environmentIntensity = envI0
    gl.render(scene, cam)
    const blob = await toBlob(canvas)
    opts.onProgress?.(1)
    return { blob, pathTraced: false, reasonCode: fallback.code, reason: fallback.reason, samples: 0 }
  } finally {
    scene.environment = env0
    scene.environmentIntensity = envI0
    skyTex?.dispose()
    restore()
    gl.render(scene, cam0)
  }
}
