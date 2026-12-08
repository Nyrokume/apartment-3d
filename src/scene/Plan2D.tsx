import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import { interiorPoint, planBounds, pointInPolygon, roomArea, wallFrame } from "@/domain/geometry"
import type { Item, Plan, Vec2 } from "@/domain/types"
import { catalog, materialColor } from "@/data"
import { selectActiveVariant, useProject, useUi } from "@/store"

const ACCENT = "var(--scene-selection)"
const snap = (v: number) => Math.round(v / 0.05) * 0.05
export const fmtArea = (a: number) => `${a.toFixed(1).replace(".", ",")} м²`
const fmtLen = (l: number) => `${l.toFixed(2).replace(".", ",")} м`

function Walls({ plan, doorsOpen }: { plan: Plan; doorsOpen: boolean }) {
  return (
    <g>
      {Object.values(plan.walls).map((w) => {
        const f = wallFrame(w, plan.corners)
        const ops = Object.values(plan.openings).filter((o) => o.wallId === w.id).sort((a, b) => a.offset - b.offset)
        const t = w.thickness / 2
        const P = (s: number, n: number) => `${f.ax + f.ux * s + f.nx * n},${f.ay + f.uy * s + f.ny * n}`
        const solid: [number, number][] = []
        let s = -0.0
        for (const o of ops) {
          if (o.offset > s) solid.push([s, o.offset])
          s = Math.max(s, o.offset + o.width)
        }
        if (s < f.length) solid.push([s, f.length])
        return (
          <g key={w.id}>
            {solid.map(([a, b], i) => (
              <polygon key={i} points={`${P(a, -t)} ${P(b, -t)} ${P(b, t)} ${P(a, t)}`} className="fill-foreground/85" />
            ))}
            {ops.map((o) => {
              const W = o.width
              if (o.kind === "window")
                return (
                  <g key={o.id}>
                    <polygon points={`${P(o.offset, -t)} ${P(o.offset + W, -t)} ${P(o.offset + W, t)} ${P(o.offset, t)}`} className="fill-background stroke-foreground/70" strokeWidth={0.015} />
                    <polyline points={`${P(o.offset, 0)} ${P(o.offset + W, 0)}`} className="stroke-foreground/70" strokeWidth={0.015} />
                  </g>
                )
              if (o.kind === "passage") return null
              const swing = o.swing ?? 1
              const startHinge = (o.hinge ?? "start") === "start"
              const hs = startHinge ? o.offset : o.offset + W
              const dir = startHinge ? 1 : -1
              const a = ((doorsOpen && !o.closed ? (o.openAngle ?? 90) : 0) * Math.PI) / 180
              const arcA = ((o.openAngle ?? 90) * Math.PI) / 180
              const hn = swing * t
              const tip = P(hs + dir * Math.cos(a) * W, hn + swing * Math.sin(a) * W)
              const arcEnd = P(hs + dir * Math.cos(arcA) * W, hn + swing * Math.sin(arcA) * W)
              const sweep = dir * swing * (f.ux * f.ny - f.uy * f.nx) > 0 ? 1 : 0
              return (
                <g key={o.id}>
                  <path d={`M${P(hs + dir * W, hn)} A${W} ${W} 0 0 ${sweep} ${arcEnd}`} fill="none" className="stroke-foreground/40" strokeWidth={0.012} strokeDasharray="0.06 0.035" />
                  <line x1={P(hs, hn).split(",")[0]} y1={P(hs, hn).split(",")[1]} x2={tip.split(",")[0]} y2={tip.split(",")[1]} className="stroke-foreground" strokeWidth={0.04} strokeLinecap="round" />
                </g>
              )
            })}
          </g>
        )
      })}
    </g>
  )
}

function ItemShape({ it, selected }: { it: Item; selected: boolean }) {
  const e = catalog[it.catalogId]
  const slot = e ? Object.keys(e.slots)[0] : undefined
  const color = materialColor(slot ? (it.materials[slot] ?? e.slots[slot].default) : undefined)
  if (it.hidden) return null
  const { w, d } = it.size
  return (
    <g transform={`translate(${it.x} ${it.y}) rotate(${-it.rotation})`} data-item={it.id} className="cursor-grab">
      <title>{e?.name ?? it.catalogId}</title>
      <rect x={-w / 2} y={-d / 2} width={w} height={d} rx={Math.min(0.06, w / 6, d / 6)} fill={color} fillOpacity={0.85} stroke={selected ? ACCENT : "rgba(40,35,30,.55)"} strokeWidth={selected ? 0.04 : 0.012} />
      <line x1={-w / 2 + 0.04} x2={w / 2 - 0.04} y1={d / 2 - 0.03} y2={d / 2 - 0.03} stroke="rgba(40,35,30,.35)" strokeWidth={0.012} />
    </g>
  )
}

export function Plan2D() {
  const variant = useProject(selectActiveVariant)
  const moveItem = useProject((s) => s.moveItem)
  const beginGesture = useProject((s) => s.beginGesture)
  const endGesture = useProject((s) => s.endGesture)
  const selection = useUi((s) => s.selection)
  const select = useUi((s) => s.select)
  const measuring = useUi((s) => s.measuring)
  const measure = useUi((s) => s.measure)
  const addMeasurePoint = useUi((s) => s.addMeasurePoint)
  const doorsOpen = useUi((s) => s.view.doorsOpen)
  const labels = useUi((s) => s.view.labels)
  const cameraNonce = useUi((s) => s.cameraNonce)
  const plan = variant.plan
  const b = useMemo(() => planBounds(plan), [plan])
  const fit = useMemo(() => ({ x: b.minX - 0.6, y: b.minY - 0.6, w: b.maxX - b.minX + 1.2, h: b.maxY - b.minY + 1.2 }), [b])
  const [vb, setVb] = useState(fit)
  useEffect(() => setVb(fit), [fit, cameraNonce])
  const svg = useRef<SVGSVGElement>(null)
  const ptrs = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef<{ kind: "pan"; sx: number; sy: number; vb: typeof vb } | { kind: "item"; id: string; gx: number; gy: number } | { kind: "pinch"; d: number; vb: typeof vb; c: Vec2 } | null>(null)
  const moved = useRef(false)

  const rooms = useMemo(() => Object.values(plan.rooms).map((r) => ({ r, at: interiorPoint(r), area: roomArea(r) })), [plan.rooms])
  const items = useMemo(() => Object.values(variant.items).sort((a, b) => a.elevation - b.elevation), [variant.items])
  const selId = selection?.kind === "item" ? selection.id : null
  const roomSel = selection?.kind === "room" ? selection.id : null

  const toPlan = (cx: number, cy: number): Vec2 => {
    const el = svg.current!
    const pt = el.createSVGPoint()
    pt.x = cx
    pt.y = cy
    const p = pt.matrixTransform(el.getScreenCTM()!.inverse())
    return [p.x, p.y]
  }
  const zoomAt = (c: Vec2, k: number, base = vb) => {
    const w = Math.max(2, Math.min(60, base.w * k))
    const kk = w / base.w
    setVb({ x: c[0] - (c[0] - base.x) * kk, y: c[1] - (c[1] - base.y) * kk, w, h: base.h * kk })
  }
  useEffect(() => {
    const el = svg.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      zoomAt(toPlan(e.clientX, e.clientY), Math.exp(e.deltaY * 0.0015))
    }
    el.addEventListener("wheel", wheel, { passive: false })
    return () => el.removeEventListener("wheel", wheel)
  })

  const onDown = (e: React.PointerEvent<SVGSVGElement>) => {
    svg.current?.setPointerCapture(e.pointerId)
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    moved.current = false
    if (ptrs.current.size === 2) {
      const [p1, p2] = [...ptrs.current.values()]
      if (drag.current?.kind === "item") endGesture(`move:${drag.current.id}`)
      drag.current = { kind: "pinch", d: Math.hypot(p1.x - p2.x, p1.y - p2.y), vb, c: toPlan((p1.x + p2.x) / 2, (p1.y + p2.y) / 2) }
      return
    }
    const itemEl = (e.target as Element).closest("[data-item]")
    const id = itemEl?.getAttribute("data-item")
    if (id && !measuring) {
      const it = variant.items[id]
      const coarse = e.pointerType !== "mouse"
      const was = selId === id
      select({ kind: "item", id })
      if (it.locked || (coarse && !was)) {
        drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, vb }
        return
      }
      const [px, py] = toPlan(e.clientX, e.clientY)
      drag.current = { kind: "item", id, gx: px - it.x, gy: py - it.y }
      beginGesture(`move:${id}`)
      return
    }
    drag.current = { kind: "pan", sx: e.clientX, sy: e.clientY, vb }
  }
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!ptrs.current.has(e.pointerId)) return
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const d = drag.current
    if (!d) return
    if (d.kind === "pinch") {
      const [p1, p2] = [...ptrs.current.values()]
      const nd = Math.hypot(p1.x - p2.x, p1.y - p2.y)
      zoomAt(d.c, d.d / Math.max(nd, 1), d.vb)
      moved.current = true
      return
    }
    if (d.kind === "pan") {
      const r = svg.current!.getBoundingClientRect()
      const k = Math.max(d.vb.w / r.width, d.vb.h / r.height)
      const dx = e.clientX - d.sx, dy = e.clientY - d.sy
      if (Math.hypot(dx, dy) > 4) moved.current = true
      if (moved.current) setVb({ ...d.vb, x: d.vb.x - dx * k, y: d.vb.y - dy * k })
      return
    }
    const [px, py] = toPlan(e.clientX, e.clientY)
    moved.current = true
    moveItem(d.id, snap(px - d.gx), snap(py - d.gy), `move:${d.id}`)
  }
  const onUp = (e: React.PointerEvent<SVGSVGElement>) => {
    ptrs.current.delete(e.pointerId)
    const d = drag.current
    if (d?.kind === "item") endGesture(`move:${d.id}`)
    if (ptrs.current.size === 0) {
      if (!moved.current && d?.kind === "pan") {
        const p = toPlan(e.clientX, e.clientY)
        if (measuring) addMeasurePoint([snap(p[0]), snap(p[1])])
        else if (!(e.target as Element).closest("[data-item]")) {
          const room = rooms.find(({ r }) => pointInPolygon(p, r.polygon) && !r.holes.some((h) => pointInPolygon(p, h)))
          select(room ? { kind: "room", id: room.r.id } : null)
        }
      }
      drag.current = null
    }
  }

  const setAnchor = useUi((s) => s.setAnchor)
  const selItem = selId ? variant.items[selId] : undefined
  useLayoutEffect(() => {
    const el = svg.current
    if (!el || !selItem) return setAnchor(null)
    const pt = el.createSVGPoint()
    pt.x = selItem.x
    pt.y = selItem.y - Math.max(selItem.size.w, selItem.size.d) / 2
    const p = pt.matrixTransform(el.getScreenCTM()!)
    setAnchor({ x: p.x, y: p.y })
  }, [selItem, vb, setAnchor])

  const [m1, m2] = measure
  return (
    <svg
      ref={svg}
      className="size-full touch-none select-none bg-[#f3f1ec] dark:bg-muted"
      viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="План квартиры"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      style={{ cursor: measuring ? "crosshair" : undefined }}
    >
      {rooms.map(({ r }) => (
        <path
          key={r.id}
          d={[r.polygon, ...r.holes].map((poly) => `M${poly.map((p) => p.join(",")).join("L")}Z`).join("")}
          fillRule="evenodd"
          fill={materialColor(r.floor.materialId)}
          fillOpacity={0.35}
          stroke={roomSel === r.id ? ACCENT : "none"}
          strokeWidth={0.05}
        />
      ))}
      {Object.values(plan.fixtures).map((f) => (
        <rect key={f.id} x={f.x - f.w / 2} y={f.y - f.d / 2} width={f.w} height={f.d} className="fill-foreground/15 stroke-foreground/60" strokeWidth={0.015} />
      ))}
      <g>{items.map((it) => <ItemShape key={it.id} it={it} selected={it.id === selId} />)}</g>
      <Walls plan={plan} doorsOpen={doorsOpen} />
      {labels && (
        <g className="pointer-events-none">
          {rooms.map(({ r, at, area }) => (
            <g key={r.id} transform={`translate(${at[0]} ${at[1]})`}>
              <text textAnchor="middle" y={-0.04} fontSize={0.2} fontWeight={600} className="fill-foreground" paintOrder="stroke" stroke="#f3f1ec" strokeWidth={0.06}>{r.name}</text>
              <text textAnchor="middle" y={0.2} fontSize={0.17} className="fill-muted-foreground tabular-nums" paintOrder="stroke" stroke="#f3f1ec" strokeWidth={0.06}>{fmtArea(area)}</text>
            </g>
          ))}
        </g>
      )}
      {m1 && (
        <g className="pointer-events-none">
          {measure.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={0.06} fill={ACCENT} />)}
          {m2 && (
            <>
              <line x1={m1[0]} y1={m1[1]} x2={m2[0]} y2={m2[1]} stroke={ACCENT} strokeWidth={0.03} />
              <text x={(m1[0] + m2[0]) / 2} y={(m1[1] + m2[1]) / 2 - 0.12} textAnchor="middle" fontSize={0.2} fontWeight={600} fill={ACCENT} paintOrder="stroke" stroke="#fff" strokeWidth={0.07}>{fmtLen(Math.hypot(m2[0] - m1[0], m2[1] - m1[1]))}</text>
            </>
          )}
        </g>
      )}
    </svg>
  )
}
