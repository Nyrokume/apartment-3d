import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber"
import { OrbitControls, PerformanceMonitor } from "@react-three/drei"
import type { OrbitControls as OrbitImpl } from "three-stdlib"
import * as THREE from "three"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { buildPlanGroups, disposeGroup } from "@/engine/plan.js"
import { buildItem, CATALOG, disposeItem } from "@/engine/furniture.js"
import { toLegacyItem, toLegacyPlan, type LegacyPlan } from "@/engine/adapter"
import { engine } from "@/engine/runtime"
import { pickDoorFromHits, setDoorScope, toggleDoor } from "@/engine/doors"
import { planBounds } from "@/domain/geometry"
import type { Item, Variant } from "@/domain/types"
import { selectActiveVariant, selectLighting, selectLightsOff, selectStyle, useProject, useUi } from "@/store"
import { useIsMobile } from "@/hooks/useMedia"
import { StyleLightingBridge } from "./StyleLightingBridge"
import { QualityBase } from "./QualityBase"
import { DoorAnimator } from "./DoorAnimator"

// Rapier (~2 МБ wasm), N8AO и композер грузятся отдельными чанками только когда нужны.
type WalkProps = { variant: Variant; onExit: () => void }
const Walk = lazy(() =>
  import("@/engine/physics").then((m) => ({
    default: ({ variant, onExit }: WalkProps) => (
      <m.PhysicsWorld enabled variant={variant}>
        <m.WalkController enabled variant={variant} spawn={m.getSpawn(variant)} onExit={onExit} />
      </m.PhysicsWorld>
    ),
  })),
)
const Pipeline = lazy(() => import("./RenderPipeline").then((m) => ({ default: m.RenderPipeline })))

const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches
const ACCENT = "#ff5a1f"
const DEG = Math.PI / 180
const QUALITY_DPR = { low: 1, medium: 1.5, high: 2 } as const
const snap = (v: number) => Math.round(v / 0.05) * 0.05

function useLegacyPlan() {
  const plan = useProject((s) => selectActiveVariant(s).plan)
  const materials = useProject((s) => s.project.materials)
  return useMemo(() => toLegacyPlan({ plan } as never, materials), [plan, materials])
}

/** Стены, полы, проёмы и подписи — построители прототипа, пересобираются при изменении плана или вида. */
function PlanLayer({ lp }: { lp: LegacyPlan }) {
  const view = useUi((s) => s.view)
  const mode = useUi((s) => s.mode)
  const sel = useUi((s) => s.selection)
  const selectedRoom = sel?.kind === "room" ? sel.id : null
  const groups = useMemo(
    () => buildPlanGroups({ plan: lp, view: { ...view, mode: mode === "walk" ? "walk" : "3d", dims: false, labels: false }, selectedRoom }),
    [lp, view, mode, selectedRoom],
  )
  useEffect(() => () => Object.values(groups).forEach((g) => disposeGroup(g)), [groups])
  return (
    <>
      {Object.entries(groups).map(([k, g]) => <primitive key={k} object={g} />)}
    </>
  )
}

/** Предметы: процедурная мебель прототипа, кэш по ссылке на предмет (immer сохраняет ссылки неизменённых). */
/** Курсор над холстом (указатель над дверью). */
function setCursor(el: EventTarget | null, cursor: string) {
  const s = (el as HTMLElement | null)?.style
  if (s && s.cursor !== cursor) s.cursor = cursor
}

function ItemsLayer({ items, ceiling }: { items: Record<string, Item>; ceiling: number }) {
  const root = useMemo(() => new THREE.Group(), [])
  const cache = useRef(new Map<string, { item: Item; obj: THREE.Group }>())
  const view = useUi((s) => s.view)
  const mode = useUi((s) => s.mode)
  const selId = useUi((s) => (s.selection?.kind === "item" ? s.selection.id : null))
  const invalidate = useThree((s) => s.invalidate)

  useLayoutEffect(() => {
    const c = cache.current
    for (const [id, e] of c) {
      if (!items[id]) {
        root.remove(e.obj)
        disposeItem(e.obj)
        c.delete(id)
      }
    }
    const H = mode === "walk" ? ceiling : view.wallH
    const full = H >= ceiling - 0.01
    for (const it of Object.values(items)) {
      let e = c.get(it.id)
      const sameGeom = e && e.item.catalogId === it.catalogId && e.item.size === it.size && e.item.materials === it.materials
      if (!e || !sameGeom) {
        if (e) {
          root.remove(e.obj)
          disposeItem(e.obj)
        }
        const obj = new THREE.Group()
        const g = buildItem(toLegacyItem(it), ceiling)
        obj.add(g)
        obj.userData.itemId = it.id
        g.traverse((o) => {
          o.userData.itemId = it.id
          if (coarse) o.castShadow = false
        })
        root.add(obj)
        e = { item: it, obj }
        c.set(it.id, e)
      }
      e.item = it
      const o = e.obj
      o.position.set(it.x, it.elevation, it.y)
      o.rotation.y = it.rotation * DEG
      o.visible = !it.hidden && (full || (it.elevation < H - 0.01 && !CATALOG[it.catalogId]?.cutHide))
      const old = o.getObjectByName("sel") as THREE.LineSegments | undefined
      if (old) {
        o.remove(old)
        old.geometry.dispose()
      }
      if (it.id === selId) {
        const s = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.BoxGeometry(it.size.w + 0.02, it.size.h + 0.02, it.size.d + 0.02)),
          new THREE.LineBasicMaterial({ color: ACCENT, depthTest: false, transparent: true }),
        )
        s.name = "sel"
        s.position.y = it.size.h / 2
        s.renderOrder = 999
        s.raycast = () => {}
        o.add(s)
      }
    }
    invalidate()
  }, [items, ceiling, view, mode, selId, root, invalidate])

  useEffect(() => () => cache.current.forEach((e) => disposeItem(e.obj)), [])
  return <primitive object={root} />
}

/**
 * Постоянные части освещения: небо, солнце, земля, окружение. Интенсивности, фон, экспозицию и светильники
 * по режиму «день / вечер / ночь» выставляет applyLighting (engine/lighting.ts) перед каждым кадром.
 */
function Lighting({ center }: { center: THREE.Vector3 }) {
  const { gl, scene } = useThree()
  const mode = useProject(selectLighting)
  const sun = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const ground = useRef<THREE.MeshStandardMaterial>(null)
  const grid = useMemo(() => new THREE.GridHelper(30, 60, 0xcfc8be, 0xdcd6ce), [])
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl)
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env
    return () => {
      env.dispose()
      pm.dispose()
    }
  }, [gl, scene])
  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping
    if (sun.current) {
      sun.current.target.position.copy(center)
      sun.current.target.updateMatrixWorld()
    }
  }, [gl, center])
  useEffect(() => {
    ground.current?.color.set(mode === "day" ? "#e4dfd8" : mode === "evening" ? "#3a3631" : "#15161a")
  }, [mode])
  return (
    <>
      <hemisphereLight ref={hemi} args={["#fff6ea", "#a89a87", 0.85]} />
      <directionalLight
        ref={sun}
        position={[center.x - 5, 10, center.z + 7]}
        intensity={2.6}
        castShadow={!coarse}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-camera-left={-10}
        shadow-camera-right={10}
        shadow-camera-top={10}
        shadow-camera-bottom={-10}
        shadow-camera-near={0.5}
        shadow-camera-far={45}
      />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[center.x, -0.03, center.z]} receiveShadow raycast={() => {}}>
        <circleGeometry args={[40, 64]} />
        <meshStandardMaterial ref={ground} color="#e4dfd8" roughness={1} />
      </mesh>
      <primitive object={grid} position={[center.x, -0.025, center.z]} raycast={() => {}} />
    </>
  )
}

/** Экранная точка над выбранным предметом — для плавающей панели действий. */
function AnchorTracker({ item }: { item: Item | null }) {
  const { camera, size, gl } = useThree()
  const setAnchor = useUi((s) => s.setAnchor)
  const v = useMemo(() => new THREE.Vector3(), [])
  useFrame(() => {
    if (!item) return setAnchor(null)
    v.set(item.x, item.elevation + item.size.h, item.y).project(camera)
    if (v.z > 1) return setAnchor(null)
    const r = gl.domElement.getBoundingClientRect()
    setAnchor({ x: r.left + ((v.x + 1) / 2) * size.width, y: r.top + ((1 - v.y) / 2) * size.height })
  })
  return null
}

function MeasureLayer() {
  const pts = useUi((s) => s.measure)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => invalidate(), [pts, invalidate])
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: ACCENT, depthTest: false }), [])
  if (!pts.length) return null
  const [a, b] = pts
  const L = b ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0
  return (
    <group renderOrder={995}>
      {pts.map(([x, y], i) => (
        <mesh key={i} material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.04, y]} renderOrder={995} raycast={() => {}}>
          <circleGeometry args={[0.06, 20]} />
        </mesh>
      ))}
      {b && (
        <mesh material={mat} position={[(a[0] + b[0]) / 2, 0.04, (a[1] + b[1]) / 2]} rotation={[0, Math.atan2(-(b[1] - a[1]), b[0] - a[0]), 0]} renderOrder={995} raycast={() => {}}>
          <boxGeometry args={[Math.max(L, 0.001), 0.01, 0.025]} />
        </mesh>
      )}
    </group>
  )
}

function Scene() {
  const variant = useProject(selectActiveVariant)
  const moveItem = useProject((s) => s.moveItem)
  const beginGesture = useProject((s) => s.beginGesture)
  const endGesture = useProject((s) => s.endGesture)
  const selection = useUi((s) => s.selection)
  const select = useUi((s) => s.select)
  const mode = useUi((s) => s.mode)
  const measuring = useUi((s) => s.measuring)
  const addMeasurePoint = useUi((s) => s.addMeasurePoint)
  const cameraNonce = useUi((s) => s.cameraNonce)
  const { invalidate, gl, scene, camera } = useThree()
  const controls = useRef<OrbitImpl>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const grab = useRef<[number, number]>([0, 0])
  const down0 = useRef<{ x: number; y: number } | null>(null)
  const lp = useLegacyPlan()
  const b = useMemo(() => planBounds(variant.plan), [variant.plan])
  const center = useMemo(() => new THREE.Vector3((b.minX + b.maxX) / 2, 0, (b.minY + b.maxY) / 2), [b])
  const selectedItem = selection?.kind === "item" ? (variant.items[selection.id] ?? null) : null
  const variantId = useProject((s) => s.activeVariantId)
  const setMode = useUi((s) => s.setMode)
  const renderQuality = useUi((s) => s.renderQuality)
  const bloomPref = useUi((s) => s.bloom)
  const mobile = useIsMobile()
  const exitWalk = useMemo(() => () => setMode(useUi.getState().prevMode), [setMode])

  useEffect(() => {
    setDoorScope(variantId)
    invalidate()
  }, [variantId, invalidate])

  // Прогулка на десктопе: щелчок по сцене захватывает мышь (кнопка «Прогулка» делает это сама, если сцена уже есть).
  useEffect(() => {
    if (mode !== "walk" || coarse) return
    const el = gl.domElement
    const lock = () => {
      if (document.pointerLockElement !== el) void el.requestPointerLock()?.catch?.(() => {})
    }
    el.addEventListener("click", lock)
    return () => {
      el.removeEventListener("click", lock)
      if (document.pointerLockElement === el) document.exitPointerLock()
    }
  }, [mode, gl])

  useEffect(() => useProject.subscribe(() => invalidate()), [invalidate])
  useEffect(() => useUi.subscribe(() => invalidate()), [invalidate])

  useEffect(() => {
    engine.capture = () => {
      gl.render(scene, camera)
      return gl.domElement.toDataURL("image/png")
    }
    engine.three = { scene, gl, camera, invalidate, controls: () => controls.current }
    return () => {
      engine.capture = null
      engine.three = null
    }
  }, [gl, scene, camera, invalidate])

  useEffect(() => {
    if (mode === "walk") return
    camera.position.set(center.x + 3.4, 14, center.z + 8.6)
    controls.current?.target.set(center.x, 0.4, center.z + 0.2)
    controls.current?.update()
    invalidate()
  }, [cameraNonce, center, camera, mode, invalidate])

  const pick = (e: ThreeEvent<PointerEvent>) => {
    const o = e.object
    let n: THREE.Object3D | null = o
    while (n && !n.userData.itemId && !n.userData.door && !n.userData.roomId) n = n.parent
    return n?.userData ?? {}
  }

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    if (mode === "walk") return
    e.stopPropagation()
    down0.current = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY }
    if (measuring) return
    const ud = pick(e)
    if (ud.itemId) {
      const it = variant.items[ud.itemId]
      if (!it || it.locked) return select({ kind: "item", id: ud.itemId })
      const was = selection?.kind === "item" && selection.id === it.id
      select({ kind: "item", id: it.id })
      if (coarse && !was) return
      const hit = e.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
      if (!hit) return
      grab.current = [hit.x - it.x, hit.z - it.y]
      setDragId(it.id)
      beginGesture(`move:${it.id}`)
    }
  }
  const wallIds = useMemo(() => Object.keys(variant.plan.walls), [variant.plan])
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (mode === "walk" || measuring || dragId) return
    setCursor(e.nativeEvent.target, pickDoorFromHits(e.intersections, wallIds) ? "pointer" : "")
  }
  const onOut = (e: ThreeEvent<PointerEvent>) => setCursor(e.nativeEvent.target, "")
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (mode === "walk") return
    e.stopPropagation()
    const d = down0.current
    if (d && Math.hypot(e.nativeEvent.clientX - d.x, e.nativeEvent.clientY - d.y) > 6) return
    if (measuring) {
      const hit = e.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3())
      if (hit) addMeasurePoint([snap(hit.x), snap(hit.z)])
      return
    }
    const doorId = pickDoorFromHits(e.intersections, wallIds)
    if (doorId) {
      toggleDoor(doorId, scene)
      return
    }
    const ud = pick(e as unknown as ThreeEvent<PointerEvent>)
    if (ud.roomId) return select({ kind: "room", id: ud.roomId })
    if (!ud.itemId) select(null)
  }
  useEffect(() => {
    if (!dragId) return
    const up = () => {
      endGesture(`move:${dragId}`)
      setDragId(null)
    }
    window.addEventListener("pointerup", up)
    return () => window.removeEventListener("pointerup", up)
  }, [dragId, endGesture])

  return (
    <>
      <Lighting center={center} />
      <group onPointerDown={onDown} onPointerMove={onMove} onPointerOut={onOut} onClick={onClick} onPointerMissed={() => mode !== "walk" && !measuring && select(null)}>
        <PlanLayer lp={lp} />
        <ItemsLayer items={variant.items} ceiling={variant.plan.ceilingHeight} />
      </group>
      {dragId && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[center.x, 0, center.z]}
          onPointerMove={(e) => {
            e.stopPropagation()
            moveItem(dragId, snap(e.point.x - grab.current[0]), snap(e.point.z - grab.current[1]), `move:${dragId}`)
          }}
        >
          <planeGeometry args={[80, 80]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      )}
      <MeasureLayer />
      <AnchorTracker item={mode === "walk" ? null : selectedItem} />
      <DoorAnimator />
      {renderQuality === "low" ? (
        <QualityBase quality="low" />
      ) : (
        <Suspense fallback={<QualityBase quality={renderQuality} />}>
          <Pipeline quality={renderQuality} bloom={bloomPref ?? !(mobile || coarse)} />
        </Suspense>
      )}
      {mode === "walk" ? (
        <Suspense fallback={null}>
          <Walk variant={variant} onExit={exitWalk} />
        </Suspense>
      ) : (
        <OrbitControls ref={controls as never} makeDefault enabled={!dragId} enableDamping maxPolarAngle={1.5} minDistance={1.5} maxDistance={35} target={[center.x, 0.4, center.z + 0.2]} />
      )}
    </>
  )
}

/** Стиль, время суток и выключенные светильники активного варианта → сцена (engine/styles.ts, engine/lighting.ts). */
function StyleAndLighting() {
  const style = useProject(selectStyle)
  const lighting = useProject(selectLighting)
  const lightsOff = useProject(selectLightsOff)
  const variantId = useProject((s) => s.activeVariantId)
  const bloomPref = useUi((s) => s.bloom)
  const mobile = useIsMobile()
  const off = useMemo(() => new Set(lightsOff), [lightsOff])
  return <StyleLightingBridge style={style} lighting={lighting} off={off} variantId={variantId} bloom={bloomPref ?? !(mobile || coarse)} />
}

export function Viewport3D({ onReady }: { onReady?: () => void }) {
  const quality = useUi((s) => s.renderQuality)
  const [declined, setDeclined] = useState(false)
  const mode = useUi((s) => s.mode)
  // Тот же потолок, что ставит RenderPipeline, чтобы ресайз холста не спорил с ним; при просадке FPS — 1.
  const dpr = declined ? 1 : QUALITY_DPR[quality]
  return (
    <Canvas
      frameloop={mode === "walk" ? "always" : "demand"}
      dpr={[1, dpr]}
      shadows={coarse ? false : { type: THREE.PCFSoftShadowMap }}
      camera={{ position: [9, 14, 12], fov: 42, near: 0.05, far: 200 }}
      gl={{ antialias: true, powerPreference: "high-performance", preserveDrawingBuffer: true }}
      onCreated={() => onReady?.()}
      aria-label="3D-вид квартиры"
      className="touch-none"
    >
      <PerformanceMonitor onDecline={() => setDeclined(true)} onIncline={() => setDeclined(false)} />
      <Scene />
      <StyleAndLighting />
    </Canvas>
  )
}
