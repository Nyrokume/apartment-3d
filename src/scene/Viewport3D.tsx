import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber"
import { OrbitControls, PerformanceMonitor } from "@react-three/drei"
import type { OrbitControls as OrbitImpl } from "three-stdlib"
import * as THREE from "three"
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js"
import { buildPlanGroups, disposeGroup } from "@/engine/plan.js"
import { buildItem, CATALOG } from "@/engine/furniture.js"
import { toLegacyItem, toLegacyPlan, type LegacyPlan } from "@/engine/adapter"
import { engine, walkInput } from "@/engine/runtime"
import { planBounds } from "@/domain/geometry"
import type { Item } from "@/domain/types"
import { selectActiveVariant, selectLighting, selectLightsOff, selectStyle, useProject, useUi } from "@/store"
import { applyLightingBridged, applyStyleBridged, refreshFixtures } from "@/engine/styleBridge"

const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches
const ACCENT = "#ff5a1f"
const DEG = Math.PI / 180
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
        e.obj.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
        c.delete(id)
      }
    }
    const H = mode === "walk" ? ceiling : view.wallH
    const full = H >= ceiling - 0.01
    const ev = view.light === "evening"
    for (const it of Object.values(items)) {
      let e = c.get(it.id)
      const sameGeom = e && e.item.catalogId === it.catalogId && e.item.size === it.size && e.item.materials === it.materials
      if (!e || !sameGeom) {
        if (e) {
          root.remove(e.obj)
          e.obj.traverse((o) => (o as THREE.Mesh).geometry?.dispose())
        }
        const obj = new THREE.Group()
        const g = buildItem(toLegacyItem(it), ceiling)
        obj.add(g)
        obj.userData.itemId = it.id
        g.traverse((o) => {
          o.userData.itemId = it.id
          if ((o as THREE.Light).isLight) o.userData.base = (o as THREE.Light).intensity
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
      o.traverse((l) => {
        const light = l as THREE.Light
        if (!light.isLight) return
        light.visible = view.lamps && (ev || !coarse)
        light.intensity = (l.userData.base ?? light.intensity) * 5 * (ev ? 2.2 : 1)
      })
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

  useEffect(() => () => cache.current.forEach((e) => e.obj.traverse((o) => (o as THREE.Mesh).geometry?.dispose())), [])
  return <primitive object={root} />
}

/** Свет и окружение как в прототипе: день — солнце и небо, вечер — светильники. */
function Lighting({ center }: { center: THREE.Vector3 }) {
  const { gl, scene } = useThree()
  const light = useUi((s) => s.view.light)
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
    const ev = light === "evening"
    scene.background = new THREE.Color(ev ? "#3a332c" : "#e9e5df")
    scene.environmentIntensity = ev ? 0.05 : 0.35
    gl.toneMapping = THREE.ACESFilmicToneMapping
    gl.toneMappingExposure = ev ? 1.05 : 0.92
    if (sun.current) {
      sun.current.intensity = ev ? 0.12 : 2.6
      sun.current.color.set(ev ? "#8fa2c8" : "#fff0dc")
      sun.current.target.position.copy(center)
      sun.current.target.updateMatrixWorld()
    }
    if (hemi.current) hemi.current.intensity = ev ? 0.12 : 0.85
    ground.current?.color.set(ev ? "#3a3631" : "#e4dfd8")
    grid.visible = !ev
    document.documentElement.dataset.light = light
  }, [light, gl, scene, center, grid])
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

function blocked(lp: LegacyPlan, x: number, z: number, doorsOpen: boolean) {
  const R = 0.22
  for (const w of lp.walls) {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1])
    if (L < 0.02) continue
    const ux = (w.b[0] - w.a[0]) / L, uy = (w.b[1] - w.a[1]) / L, dx = x - w.a[0], dy = z - w.a[1]
    const s = dx * ux + dy * uy, d = Math.abs(-dx * uy + dy * ux)
    if (s < -w.t / 2 - R || s > L + w.t / 2 + R || d > w.t / 2 + R) continue
    const pass = w.openings.some((o) => o.type !== "window" && (o.type === "passage" || (doorsOpen && !o.closed && (o.open ?? 90) > 20)) && s > o.offset + 0.1 && s < o.offset + o.width - 0.1)
    if (!pass) return true
  }
  for (const e of lp.extras) if (e.type === "shaft" && Math.abs(x - e.x) < e.w / 2 + R && Math.abs(z - e.y) < e.d / 2 + R) return true
  return false
}

/** Прогулка: WASD + мышь в PointerLock на десктопе; джойстик и перетаскивание на телефоне. */
function WalkControls({ lp, start }: { lp: LegacyPlan; start: [number, number] }) {
  const { camera, gl } = useThree()
  const doorsOpen = useUi((s) => s.view.doorsOpen)
  const st = useRef({ yaw: Math.PI, pitch: 0, keys: new Set<string>() })
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const saved = { pos: cam.position.clone(), quat: cam.quaternion.clone(), fov: cam.fov }
    cam.position.set(start[0], 1.6, start[1])
    cam.fov = 70
    cam.updateProjectionMatrix()
    st.current.yaw = Math.PI
    st.current.pitch = 0
    const el = gl.domElement
    const kd = (e: KeyboardEvent) => st.current.keys.add(e.code)
    const ku = (e: KeyboardEvent) => st.current.keys.delete(e.code)
    const look = (dx: number, dy: number) => {
      st.current.yaw -= dx * 0.0025
      st.current.pitch = Math.max(-1.3, Math.min(1.3, st.current.pitch - dy * 0.0025))
    }
    const mm = (e: MouseEvent) => document.pointerLockElement === el && look(e.movementX, e.movementY)
    const click = () => !coarse && el.requestPointerLock?.()?.catch?.(() => {})
    let last: { id: number; x: number; y: number } | null = null
    const pd = (e: PointerEvent) => e.pointerType !== "mouse" && (last = { id: e.pointerId, x: e.clientX, y: e.clientY })
    const pm = (e: PointerEvent) => {
      if (!last || last.id !== e.pointerId) return
      look((e.clientX - last.x) * 1.6, (e.clientY - last.y) * 1.6)
      last = { id: e.pointerId, x: e.clientX, y: e.clientY }
    }
    const pu = () => (last = null)
    window.addEventListener("keydown", kd)
    window.addEventListener("keyup", ku)
    document.addEventListener("mousemove", mm)
    el.addEventListener("click", click)
    el.addEventListener("pointerdown", pd)
    el.addEventListener("pointermove", pm)
    window.addEventListener("pointerup", pu)
    return () => {
      window.removeEventListener("keydown", kd)
      window.removeEventListener("keyup", ku)
      document.removeEventListener("mousemove", mm)
      el.removeEventListener("click", click)
      el.removeEventListener("pointerdown", pd)
      el.removeEventListener("pointermove", pm)
      window.removeEventListener("pointerup", pu)
      if (document.pointerLockElement === el) document.exitPointerLock()
      cam.position.copy(saved.pos)
      cam.quaternion.copy(saved.quat)
      cam.fov = saved.fov
      cam.updateProjectionMatrix()
    }
  }, [camera, gl, start])
  useFrame((_, dt) => {
    const s = st.current, K = s.keys
    dt = Math.min(dt, 0.05)
    const f = [-Math.sin(s.yaw), -Math.cos(s.yaw)], r = [Math.cos(s.yaw), -Math.sin(s.yaw)]
    let fw = walkInput.y, sd = walkInput.x
    if (K.has("KeyW") || K.has("ArrowUp")) fw += 1
    if (K.has("KeyS") || K.has("ArrowDown")) fw -= 1
    if (K.has("KeyA") || K.has("ArrowLeft")) sd -= 1
    if (K.has("KeyD") || K.has("ArrowRight")) sd += 1
    const mx = f[0] * fw + r[0] * sd, mz = f[1] * fw + r[1] * sd
    const len = Math.hypot(mx, mz)
    if (len > 0.01) {
      const sp = ((K.has("ShiftLeft") || K.has("ShiftRight") ? 2.8 : 1.4) * dt * Math.min(1, len)) / len
      const nx = camera.position.x + mx * sp, nz = camera.position.z + mz * sp
      if (!blocked(lp, nx, camera.position.z, doorsOpen)) camera.position.x = nx
      if (!blocked(lp, camera.position.x, nz, doorsOpen)) camera.position.z = nz
    }
    camera.position.y = 1.6
    camera.rotation.set(s.pitch, s.yaw, 0, "YXZ")
  })
  return null
}

function Scene() {
  const variant = useProject(selectActiveVariant)
  const moveItem = useProject((s) => s.moveItem)
  const beginGesture = useProject((s) => s.beginGesture)
  const endGesture = useProject((s) => s.endGesture)
  const apply = useProject((s) => s.apply)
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
  const walkStart = useMemo<[number, number]>(() => {
    const entr = Object.values(variant.plan.rooms).find((r) => /прих|холл|корид/i.test(r.name)) ?? Object.values(variant.plan.rooms)[0]
    const xs = entr.polygon.map((p) => p[0]), ys = entr.polygon.map((p) => p[1])
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
  }, [variant.plan])

  useEffect(() => useProject.subscribe(() => invalidate()), [invalidate])
  useEffect(() => useUi.subscribe(() => invalidate()), [invalidate])

  useEffect(() => {
    engine.capture = () => {
      gl.render(scene, camera)
      return gl.domElement.toDataURL("image/png")
    }
    return () => void (engine.capture = null)
  }, [gl, scene, camera])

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
    const ud = pick(e as unknown as ThreeEvent<PointerEvent>)
    if (ud.door) {
      const w = lp.walls.find((x) => x.id === ud.door.wallId)
      const op = w?.openings[ud.door.idx]
      if (op) apply(op.closed ? "Дверь открыта" : "Дверь закрыта", (p) => {
        const o = p.variants[useProject.getState().activeVariantId].plan.openings[op.id]
        o.closed = !o.closed
      })
      return
    }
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
      <group onPointerDown={onDown} onClick={onClick} onPointerMissed={() => mode !== "walk" && !measuring && select(null)}>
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
      {mode === "walk" ? (
        <WalkControls lp={lp} start={walkStart} />
      ) : (
        <OrbitControls ref={controls as never} makeDefault enabled={!dragId} enableDamping maxPolarAngle={1.5} minDistance={1.5} maxDistance={35} target={[center.x, 0.4, center.z + 0.2]} />
      )}
    </>
  )
}

/**
 * Стиль и освещение из проекта → сцена. Модули 3D-Dev подключаются через мост (пока их нет — ничего не делает).
 * TODO(интеграция): после слияния ветки 3D-Dev заменить мост прямыми импортами applyStyle / applyLighting.
 */
function StyleAndLightingSync() {
  const { gl, scene, camera, invalidate } = useThree()
  const style = useProject(selectStyle)
  const lighting = useProject(selectLighting)
  const lightsOff = useProject(selectLightsOff)
  const variantId = useProject((s) => s.activeVariantId)
  const variant = useProject(selectActiveVariant)
  const runtime = useMemo(() => ({ scene, gl, camera, variantId }), [scene, gl, camera, variantId])
  const offKey = lightsOff.join("\u0000")

  useEffect(() => {
    let alive = true
    void applyStyleBridged(runtime, style).then((applied) => alive && applied && invalidate()).catch(() => {})
    return () => {
      alive = false
    }
    // variant: пересборка стен и мебели создаёт новые материалы — стиль накладываем заново
  }, [runtime, style, variant, invalidate])

  useEffect(() => {
    let alive = true
    const off = new Set(offKey ? offKey.split("\u0000") : [])
    void applyLightingBridged(runtime, { mode: lighting, off }).then((applied) => alive && applied && invalidate()).catch(() => {})
    return () => {
      alive = false
    }
  }, [runtime, lighting, offKey, variant, invalidate])

  // список светильников для панели «Свет» и для setLightGroup / setAllLights
  useEffect(() => {
    void refreshFixtures(variantId)
  }, [variantId, variant.items])

  return null
}

export function Viewport3D({ onReady }: { onReady?: () => void }) {
  const [dpr, setDpr] = useState(coarse ? 1.5 : 2)
  const mode = useUi((s) => s.mode)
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
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(coarse ? 1.5 : 2)} />
      <Scene />
      <StyleAndLightingSync />
    </Canvas>
  )
}
