/**
 * Логика расстановки и света (A и B): светильники привязаны к реальным предметам и поверхностям,
 * мебель стоит осмысленно, рабочее место освещено сбоку, кухня в порядке «холодильник — мойка — столешница — плита».
 * Правила — данные, а не скриншоты: перестановка, нарушающая логику, ломает тест.
 */
import { describe, expect, it } from "vitest"
import a from "@/data/apartment-a.json"
import b from "@/data/apartment-b.json"
import la from "@/data/lighting-a.json"
import lb from "@/data/lighting-b.json"

type V2 = [number, number]
interface It { id: string; catalogId: string; x: number; y: number; elevation: number; rotation: number; size: { w: number; d: number; h: number }; materials: Record<string, unknown> }
interface Fx { id: string; kind: string; group: string; room: string; position: { x: number; y: number; z: number }; itemId?: string; length?: number }
interface Ap { plan: { ceilingHeight: number; rooms: Record<string, { polygon: V2[] }>; corners: Record<string, { x: number; y: number }>; walls: Record<string, { a: string; b: string; thickness: number }>; openings: Record<string, { id: string; wallId: string; kind: string; offset: number; width: number; hinge?: string; swing?: number; openAngle?: number }> }; items: Record<string, It> }

const VARIANTS = [["A", a as unknown as Ap, la as unknown as Fx[]], ["B", b as unknown as Ap, lb as unknown as Fx[]]] as const
const rad = (d: number) => (d * Math.PI) / 180
const facing = (i: It): V2 => [Math.sin(rad(i.rotation)), Math.cos(rad(i.rotation))]
/** Прямоугольник предмета на плане (для поворотов, кратных 90°; иначе — описанный). */
function rect(i: It, pad = 0) {
  const r = Math.abs(rad(i.rotation)) % Math.PI
  const c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r))
  const hw = (i.size.w * c + i.size.d * s) / 2 + pad, hd = (i.size.w * s + i.size.d * c) / 2 + pad
  return { x0: i.x - hw, x1: i.x + hw, y0: i.y - hd, y1: i.y + hd }
}
type R = ReturnType<typeof rect>
const inRect = (p: V2, q: R) => p[0] >= q.x0 && p[0] <= q.x1 && p[1] >= q.y0 && p[1] <= q.y1
const overlap = (p: R, q: R) => Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0) > 0 && Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0) > 0
const rectDist = (p: V2, q: R) => Math.hypot(Math.max(q.x0 - p[0], 0, p[0] - q.x1), Math.max(q.y0 - p[1], 0, p[1] - q.y1))
const rectGap = (p: R, q: R) => Math.hypot(Math.max(q.x0 - p.x1, 0, p.x0 - q.x1), Math.max(q.y0 - p.y1, 0, p.y0 - q.y1))
function pip([x, y]: V2, poly: readonly V2[]) {
  let ins = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ins = !ins
  }
  return ins
}
function edgeDist([x, y]: V2, poly: readonly V2[]) {
  let m = Infinity
  for (let i = 0; i < poly.length; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length]
    const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)))
    m = Math.min(m, Math.hypot(x - x0 - t * dx, y - y0 - t * dy))
  }
  return m
}
const inRoom = (p: V2, poly: readonly V2[], tol = 0.12) => pip(p, poly) || edgeDist(p, poly) <= tol
const roomOf = (v: Ap, p: V2) => Object.entries(v.plan.rooms).find(([, r]) => pip(p, r.polygon))?.[0]
/** Проём в плане: отрезок по оси стены (offset — от угла a). */
function openingSeg(v: Ap, id: string): [V2, V2] {
  const o = v.plan.openings[id], w = v.plan.walls[o.wallId], A = v.plan.corners[w.a], B = v.plan.corners[w.b]
  const L = Math.hypot(B.x - A.x, B.y - A.y), ux = (B.x - A.x) / L, uy = (B.y - A.y) / L
  return [[A.x + ux * o.offset, A.y + uy * o.offset], [A.x + ux * (o.offset + o.width), A.y + uy * (o.offset + o.width)]]
}
const items = (v: Ap) => Object.values(v.items)
const byCat = (v: Ap, ...c: string[]) => items(v).filter((i) => c.includes(i.catalogId))
const SEATING = ["sofa", "armchair", "lounge_chair"]
const TALL_EXEMPT = new Set(["plant", "curtain", "floor_lamp", "coat_rack", "mirror", "towel_rail", "art", "k_hood", "k_wall", "ws_shelf", "ws_acoustic", "tv"])

describe.each(VARIANTS)("логика расстановки — вариант %s", (_n, v, fx) => {
  const H = v.plan.ceilingHeight
  it("каждый светильник в своей комнате и привязан к реальному предмету", () => {
    const bad: string[] = []
    for (const f of fx) {
      const p: V2 = [f.position.x, f.position.y]
      if (!inRoom(p, v.plan.rooms[f.room]?.polygon ?? [])) bad.push(f.id + " вне комнаты " + f.room)
      if (f.position.z <= 0 || f.position.z > H) bad.push(f.id + " высота вне пол..потолок")
      if (f.itemId) {
        const i = v.items[f.itemId]
        if (!i) { bad.push(f.id + " → нет предмета " + f.itemId); continue }
        if (Math.hypot(i.x - p[0], i.y - p[1]) > 0.06) bad.push(f.id + " смещён от своего предмета")
      }
    }
    if (bad.length) console.log("BAD", _n, bad.join(" | "))
    expect(bad).toEqual([])
  })
  it("потолочные и подвесные — под потолком, по центру зоны, не над шкафом", () => {
    const bad: string[] = []
    const tall = items(v).filter((i) => i.elevation < 0.1 && i.size.h >= 1.8 && !TALL_EXEMPT.has(i.catalogId))
    for (const f of fx.filter((f) => f.kind === "chandelier")) {
      const p: V2 = [f.position.x, f.position.y]
      const it = f.itemId ? v.items[f.itemId] : undefined
      if (it?.catalogId === "pendant_linear") {
        const t = byCat(v, "dining_table").find((t) => inRect(p, rect(t)))
        if (!t || Math.hypot(t.x - p[0], t.y - p[1]) > 0.1) bad.push(f.id + " подвес не по центру стола")
      } else if (f.position.z < H - 0.2) bad.push(f.id + " потолочный не на потолке")
      for (const t of tall) if (inRect(p, rect(t, 0.05))) bad.push(f.id + " над " + t.id + " (" + t.catalogId + ")")
    }
    if (bad.length) console.log("BAD", _n, bad.join(" | "))
    expect(bad).toEqual([])
  })
  it("бра — на стене 1.5–1.8 м (у зеркала до 2.0), у кровати/дивана в жилых, не над дверью или шкафом", () => {
    const bad: string[] = []
    for (const f of fx.filter((f) => f.kind === "sconce")) {
      const p: V2 = [f.position.x, f.position.y], poly = v.plan.rooms[f.room].polygon
      const mirror = byCat(v, "mirror").some((m) => rectDist(p, rect(m, 0.1)) < 0.2)
      if (edgeDist(p, poly) > 0.15 && !mirror) bad.push(f.id + " не на стене")
      const [lo, hi] = mirror ? [1.5, 2.0] : [1.5, 1.8]
      if (f.position.z < lo || f.position.z > hi) bad.push(f.id + " на высоте " + f.position.z)
      if (f.room === "bedroom" && !byCat(v, "bed", ...SEATING).some((i) => rectDist(p, rect(i)) < 0.5)) bad.push(f.id + " не у кровати/дивана")
      for (const o of Object.values(v.plan.openings).filter((o) => o.kind !== "window")) {
        const [s, e] = openingSeg(v, o.id)
        if (edgeDist(p, [s, e]) < 0.35) bad.push(f.id + " над/у проёма " + o.id)
      }
      for (const t of items(v).filter((i) => i.catalogId === "wardrobe" || i.catalogId === "k_tall")) if (rectDist(p, rect(t)) < 0.1) bad.push(f.id + " над шкафом")
    }
    if (bad.length) console.log("BAD", _n, bad.join(" | "))
    expect(bad).toEqual([])
  })
  it("торшер у дивана/кресла, настольная лампа — на столе/тумбе, монитор светит на стул", () => {
    const bad: string[] = []
    for (const l of byCat(v, "floor_lamp")) if (l.elevation > 0 || !byCat(v, ...SEATING).some((s) => rectGap(rect(l), rect(s)) < 0.7)) bad.push(l.id + " торшер не у мягкой мебели")
    for (const l of byCat(v, "table_lamp", "ws_lamp")) {
      const base = items(v).find((s) => ["nightstand", "side_table", "ws_desk", "desk", "shelf_low"].includes(s.catalogId) && inRect([l.x, l.y], rect(s)))
      if (!base || Math.abs(base.elevation + base.size.h - l.elevation) > 0.03) bad.push(l.id + " не стоит на поверхности")
    }
    const mon = v.items["ws-monitor"], ch = v.items["ws-chair"], desk = v.items["ws-desk"]
    const [fx0, fy0] = facing(mon)
    if ((ch.x - mon.x) * fx0 + (ch.y - mon.y) * fy0 < 0.4) bad.push("монитор не смотрит на стул")
    const [cx, cy] = facing(ch)
    if ((mon.x - ch.x) * cx + (mon.y - ch.y) * cy < 0.4) bad.push("стул не смотрит на монитор")
    if (!inRect([mon.x, mon.y], rect(desk, 0.02))) bad.push("монитор не на столе")
    if (bad.length) console.log("BAD", _n, bad.join(" | "))
    expect(bad).toEqual([])
  })
  it("рабочее место: свет сбоку или из-за монитора, не из-за спины и не в глаза", () => {
    const bad: string[] = []
    const ch = v.items["ws-chair"], [fx0, fy0] = facing(ch)
    const room = roomOf(v, [ch.x, ch.y])
    for (const f of fx.filter((f) => f.room === room && (f.kind === "chandelier" || f.kind === "sconce"))) {
      const dx = f.position.x - ch.x, dy = f.position.y - ch.y
      if (Math.hypot(dx, dy) < 1.6 && dx * fx0 + dy * fy0 < -0.3) bad.push(f.id + " за спиной пользователя — блик на экране")
    }
    const lamp = v.items["ws-lamp"], lx = lamp.x - ch.x, ly = lamp.y - ch.y
    if (Math.abs(lx * fy0 - ly * fx0) < 0.3) bad.push("настольная лампа не сбоку")
    const led = fx.find((f) => f.id.endsWith("ws-desk-led"))
    if (!led || led.position.z > v.items["ws-desk"].size.h) bad.push("нет подсветки под столешницей")
    if (bad.length) console.log("BAD", _n, bad.join(" | "))
    expect(bad).toEqual([])
  })
  it("кухня: подсветка под навесными над столешницей, порядок холодильник/мойка/плита с зазорами", () => {
    const bad: string[] = []
    const led = fx.filter((f) => f.room === "kitchen" && f.kind === "led")
    if (!led.some((f) => byCat(v, "k_wall").some((w) => inRect([f.position.x, f.position.y], rect(w, 0.2)) && f.position.z < w.elevation && f.position.z > 0.9))) bad.push("нет подсветки рабочей зоны под навесными")
    const [sink] = byCat(v, "k_sink"), [hob] = byCat(v, "k_hob"), [tall] = byCat(v, "k_tall")
    if (rectGap(rect(sink), rect(hob)) < 0.4) bad.push("мойка вплотную к плите")
    if (tall && rectGap(rect(hob), rect(tall)) < 0.3) bad.push("плита вплотную к холодильнику")
    if (bad.length) console.log("BAD", _n, bad.join(" | "))
    expect(bad).toEqual([])
  })
  it("мебель с мебелью: стулья у стола, тумбы у изголовья, ТВ к дивану/кровати, ковёр под зоной", () => {
    const bad: string[] = []
    for (const c of byCat(v, "chair")) {
      const t = byCat(v, "dining_table").find((t) => rectGap(rect(c), rect(t)) < 0.2)
      const [fx0, fy0] = facing(c)
      if (!t || (t.x - c.x) * fx0 + (t.y - c.y) * fy0 <= 0) bad.push(c.id + " стул не у стола")
    }
    for (const n of byCat(v, "nightstand")) {
      const bed = byCat(v, "bed").find((bd) => rectGap(rect(n), rect(bd)) < 0.15)
      if (!bed) { bad.push(n.id + " тумба не у кровати"); continue }
      const [fx0, fy0] = facing(bed), head: V2 = [bed.x - (fx0 * bed.size.d) / 2, bed.y - (fy0 * bed.size.d) / 2]
      if (Math.abs((n.x - head[0]) * fx0 + (n.y - head[1]) * fy0) > 0.6) bad.push(n.id + " тумба не у изголовья")
    }
    for (const tv of byCat(v, "tv")) {
      const [fx0, fy0] = facing(tv)
      const ok = byCat(v, "bed", "sofa").some((s) => { const d = (s.x - tv.x) * fx0 + (s.y - tv.y) * fy0; return d > 1.2 && d < 4.5 })
      if (!ok) bad.push(tv.id + " ТВ не смотрит на диван/кровать")
    }
    for (const r of byCat(v, "rug")) {
      const room = roomOf(v, [r.x, r.y])
      if (room === "hall" || room === "bath") continue
      if (!items(v).some((i) => ["bed", "sofa", "armchair", "lounge_chair", "coffee_table", "dining_table", "ws_chair"].includes(i.catalogId) && overlap(rect(r), rect(i)))) bad.push(r.id + " ковёр не под зоной")
    }
    if (bad.length) console.log("BAD", _n, bad.join(" | "))
    expect(bad).toEqual([])
  })
  it("ничего не висит в воздухе и не уходит в стены; высокое не закрывает окна и двери", () => {
    const bad: string[] = []
    const polys = Object.values(v.plan.rooms).map((r) => r.polygon)
    for (const i of items(v)) {
      const q = rect(i)
      for (const c of [[q.x0, q.y0], [q.x1, q.y0], [q.x0, q.y1], [q.x1, q.y1]] as V2[]) if (!polys.some((p) => inRoom(c, p, 0.06))) { bad.push(i.id + " " + i.catalogId + " уходит в стену"); break }
      if (i.elevation + i.size.h > v.plan.ceilingHeight + 0.01) bad.push(i.id + " выше потолка")
    }
    const tall = items(v).filter((i) => i.elevation < 0.1 && i.size.h >= 1.2 && !TALL_EXEMPT.has(i.catalogId))
    for (const o of Object.values(v.plan.openings)) {
      const [s, e] = openingSeg(v, o.id), w = v.plan.walls[o.wallId].thickness
      // перед проёмом: вдоль стены ±0.03, поперёк — толщина/2 + 0.6 (проход/распашка)
      const along = Math.abs(e[0] - s[0]) > Math.abs(e[1] - s[1]), n = w / 2 + 0.6
      const r: R = along
        ? { x0: Math.min(s[0], e[0]) - 0.03, x1: Math.max(s[0], e[0]) + 0.03, y0: s[1] - n, y1: s[1] + n }
        : { x0: s[0] - n, x1: s[0] + n, y0: Math.min(s[1], e[1]) - 0.03, y1: Math.max(s[1], e[1]) + 0.03 }
      for (const t of tall) if ((o.kind !== "window" || t.size.h >= 1.6) && overlap(rect(t), r)) bad.push(t.id + " " + t.catalogId + " закрывает " + o.id)
    }
    for (const rd of byCat(v, "radiator")) for (const t of tall) if (rectGap(rect(rd), rect(t)) < 0.1) bad.push(t.id + " закрывает радиатор")
    if (bad.length) console.log("BAD", _n, bad.join(" | "))
    expect(bad).toEqual([])
  })
  it("распашка дверей свободна: в секторе открывания нет мебели (французские двери на лоджию — обе створки)", () => {
    const bad: string[] = []
    const FLAT = new Set(["rug", "ceiling_lamp", "pendant", "pendant_linear", "art", "mirror", "coat_rack", "towel_rail", "tv", "ws_shelf", "ws_acoustic", "k_wall", "k_hood", "curtain"])
    for (const o of Object.values(v.plan.openings).filter((o) => o.kind === "door" || o.kind === "entrance")) {
      const w = v.plan.walls[o.wallId], A = v.plan.corners[w.a], B = v.plan.corners[w.b]
      const L = Math.hypot(B.x - A.x, B.y - A.y), ux = (B.x - A.x) / L, uy = (B.y - A.y) / L
      const start = (o.hinge ?? "start") === "start", sw = (o.swing ?? 1) >= 0 ? 1 : -1
      const s = start ? o.offset : o.offset + o.width, dir = start ? 1 : -1
      const hx = A.x + ux * s, hy = A.y + uy * s, cd: V2 = [ux * dir, uy * dir], sn: V2 = [-uy * sw, ux * sw]
      const open = rad(o.openAngle ?? 90)
      const inSector = (p: V2) => {
        const dx = p[0] - hx, dy = p[1] - hy, a = dx * cd[0] + dy * cd[1], b = dx * sn[0] + dy * sn[1]
        if (b <= w.thickness / 2 + 0.01 || Math.hypot(a, b) >= o.width - 0.01) return false
        const th = Math.atan2(b, a)
        return th >= 0 && th <= open + 1e-6
      }
      for (const i of items(v)) {
        if (FLAT.has(i.catalogId) || i.elevation > 2.0) continue
        const q = rect(i)
        let hit = false
        for (let gx = 0; gx <= 6 && !hit; gx++) for (let gy = 0; gy <= 6 && !hit; gy++) hit = inSector([q.x0 + ((q.x1 - q.x0) * gx) / 6, q.y0 + ((q.y1 - q.y0) * gy) / 6])
        if (hit) bad.push(i.id + " " + i.catalogId + " в распашке " + o.id)
      }
    }
    if (bad.length) console.log("BAD", _n, bad.join(" | "))
    expect(bad).toEqual([])
  })
  it("зоны: кухня в нише за перегородкой, гостиная отдельно, рабочее место на лоджии, в спальне нет стола", () => {
    const bad: string[] = []
    const at = (i: It) => roomOf(v, [i.x, i.y])
    for (const i of byCat(v, "k_sink", "k_hob", "k_tall", "k_base")) if (at(i) !== "kitchen") bad.push(i.id + " кухня не в нише")
    for (const i of byCat(v, "sofa", "tv")) if (at(i) !== "living") bad.push(i.id + " не в гостиной")
    for (const i of items(v).filter((i) => i.catalogId.startsWith("ws_"))) if (at(i) !== "loggia") bad.push(i.id + " рабочее место не на лоджии")
    if (byCat(v, "desk", "ws_desk", "tv").some((i) => at(i) === "bedroom")) bad.push("в спальне стол/ТВ")
    if (!Object.values(v.plan.walls).some((w) => (w as { id?: string }).id === "w-kitchen-glass")) bad.push("нет перегородки кухни")
    const fr = Object.values(v.plan.openings).filter((o) => o.kind === "door" && (o.wallId === "w-loggia" || o.wallId === "w-kitchen-loggia"))
    if (fr.length !== 2) bad.push("на лоджию не двустворчатые двери: " + fr.length)
    const wash = byCat(v, "washer")[0], cnt = byCat(v, "bath_counter")[0]
    if (!wash || !cnt || !inRect([wash.x, wash.y], rect(cnt))) bad.push("стиралка не под общей столешницей")
    if (bad.length) console.log("BAD", _n, bad.join(" | "))
    expect(bad).toEqual([])
  })
  it("стили: у предметов нет жёстко заданных цветов, ломающих modern/hitech", () => {
    const bad = items(v).filter((i) => Object.values(i.materials ?? {}).some((m) => typeof m === "string" && m.startsWith("#"))).map((i) => i.id)
    if (bad.length) console.log("BAD", _n, bad.join(" | "))
    expect(bad).toEqual([])
  })
})
