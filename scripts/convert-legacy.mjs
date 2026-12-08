// Конвертер данных прототипа (apartment-3d/js/data.js, furniture.js) в схему v6.
// Запуск: LEGACY_DIR=/workspace/apartment-3d node scripts/convert-legacy.mjs
// Пишет src/data/{apartment-a,apartment-b,catalog,materials}.json. Прототип не меняется.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { createHash } from "node:crypto"
import { pathToFileURL } from "node:url"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const LEGACY = process.env.LEGACY_DIR ?? "/workspace/apartment-3d"
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data")
mkdirSync(OUT, { recursive: true })

const data = await import(pathToFileURL(join(LEGACY, "js/data.js")).href)
const furnitureSrc = readFileSync(join(LEGACY, "js/furniture.js"), "utf8")
const texturesSrc = readFileSync(join(LEGACY, "js/textures.js"), "utf8")

const r3 = (n) => Math.round(n * 1000) / 1000
const hash = (o) => createHash("sha1").update(JSON.stringify(o)).digest("hex").slice(0, 8)

// ---------- материалы ----------
const materials = {}
// мебель: PALETTE из textures.js
const paletteBlock = texturesSrc.slice(texturesSrc.indexOf("export const PALETTE"), texturesSrc.indexOf("};", texturesSrc.indexOf("export const PALETTE")))
for (const m of paletteBlock.matchAll(/^\s+(\w+): \{ name: '([^']+)', color: '(#[0-9a-f]{6})', rough: ([\d.]+)(?:, tex: '(\w+)')?/gim)) {
  const [, key, name, color, rough, tex] = m
  materials[`fm:${key}`] = tex
    ? { id: `fm:${key}`, name, kind: "procedural", pattern: tex === "wood" ? "planks" : tex, color, color2: color, roughness: +rough }
    : { id: `fm:${key}`, name, kind: "paint", color, roughness: +rough }
}
const fromSpec = (prefix, spec, name) => {
  const id = `${prefix}:${hash(spec)}`
  if (!materials[id]) {
    materials[id] =
      spec.pattern === "paint"
        ? { id, name, kind: "paint", color: spec.color, roughness: 0.92 }
        : { id, name, kind: "procedural", pattern: spec.pattern, color: spec.color, color2: spec.color2 ?? spec.color, roughness: 0.6 }
  }
  return id
}
for (const [k, v] of Object.entries(data.FLOOR_PRESETS)) materials[`fl:${k}`] = { ...(v.spec.pattern === "paint" ? { kind: "paint", color: v.spec.color, roughness: 0.9 } : { kind: "procedural", pattern: v.spec.pattern, color: v.spec.color, color2: v.spec.color2 ?? v.spec.color, roughness: 0.6 }), id: `fl:${k}`, name: v.name }
for (const [k, v] of Object.entries(data.WALL_PRESETS)) materials[`wl:${k}`] = { ...(v.spec.pattern === "paint" ? { kind: "paint", color: v.spec.color, roughness: 0.92 } : { kind: "procedural", pattern: v.spec.pattern, color: v.spec.color, color2: v.spec.color2 ?? v.spec.color, roughness: 0.7 }), id: `wl:${k}`, name: v.name }

function surface(raw, kind) {
  const norm = kind === "floor" ? data.normFloor(raw) : data.normWall(raw)
  const presetKey = typeof raw === "string" ? raw : null
  const materialId = presetKey ? `${kind === "floor" ? "fl" : "wl"}:${presetKey}` : fromSpec(kind === "floor" ? "fl" : "wl", { pattern: norm.pattern, color: norm.color, color2: norm.color2 }, "Своя отделка")
  const s = { materialId, scale: norm.scale ?? 1, rotation: norm.rot ?? 0 }
  if (norm.pattern === "tile") s.tile = norm.tile
  if (kind === "wall") {
    if (norm.skirting?.h > 0) s.skirting = { height: norm.skirting.h, color: norm.skirting.color }
    if (norm.wainscot?.h > 0) s.wainscot = { height: norm.wainscot.h, color: norm.wainscot.color }
  }
  return s
}

// ---------- каталог ----------
const typeGroup = {}
const tg = furnitureSrc.slice(furnitureSrc.indexOf("const TYPE_GROUP"))
for (const m of tg.matchAll(/(\w+): '(\w+)'/g)) typeGroup[m[1]] = m[2]
const CEILING_TYPES = new Set(["ceiling_lamp", "pendant", "pendant_linear"])
const WALL_TYPES = new Set(["art", "mirror", "k_wall", "k_hood", "towel_rail", "radiator", "curtain"])
const catalog = {}
for (const m of furnitureSrc.matchAll(/^ {2}(\w+): \{ cat: '(\w+)', name: '([^']+)'(?:, \w+: (?:true|false))*, w: ([\d.]+), d: ([\d.]+), h: ([\d.]+)(?:, elev: ([\d.]+))?, mats: \{([^}]*)\}, slots: \{([^}]*)\}/gm)) {
  const [, id, cat, name, w, d, h, elev, mats, slots] = m
  const mp = Object.fromEntries([...mats.matchAll(/(\w+): '([^']+)'/g)].map((x) => [x[1], x[2]]))
  const sp = Object.fromEntries([...slots.matchAll(/(\w+): '([^']+)'/g)].map((x) => [x[1], x[2]]))
  catalog[id] = {
    id, name, category: cat, tags: [typeGroup[id] ?? "decor"],
    size: { w: +w, d: +d, h: +h }, elevation: +(elev ?? 0),
    placement: CEILING_TYPES.has(id) ? "ceiling" : WALL_TYPES.has(id) ? "wall" : "floor",
    resizable: { w: true, d: true, h: true },
    slots: Object.fromEntries(Object.entries(sp).map(([slot, label]) => [slot, { label, default: `fm:${mp[slot] ?? "white"}` }])),
    source: { kind: "procedural", builder: id },
  }
}

// ---------- варианты ----------
function convertVariant(id, v) {
  const corners = {}, byKey = new Map()
  const corner = ([x, y]) => {
    const key = `${Math.round(x * 1000)}:${Math.round(y * 1000)}`
    if (!byKey.has(key)) { const cid = `c${byKey.size + 1}`; byKey.set(key, cid); corners[cid] = { id: cid, x: r3(x), y: r3(y) } }
    return byKey.get(key)
  }
  const walls = {}, openings = {}
  for (const w of v.plan.walls) {
    walls[w.id] = { id: w.id, a: corner(w.a), b: corner(w.b), thickness: w.t, exterior: !!w.ext }
    w.openings.forEach((o, i) => {
      const oid = `${w.id}:${i}`
      openings[oid] = { id: oid, wallId: w.id, kind: o.type, offset: o.offset, width: o.width, height: o.height, sill: o.sill,
        ...(o.hinge && { hinge: o.hinge }), ...(o.swing && { swing: o.swing }), ...(o.open != null && { openAngle: o.open }), ...(o.glass && { glazed: true }) }
    })
  }
  const faces = { ...(v.plan.faces ?? {}), ...(v.faces ?? {}) }
  const rooms = {}
  for (const r of v.plan.rooms) {
    const roomFaces = {}
    for (const [key, spec] of Object.entries(faces)) {
      const [wallId, side, roomId] = key.split("|")
      if (roomId === r.id) roomFaces[`${wallId}|${side}`] = surface(spec, "wall")
    }
    rooms[r.id] = {
      id: r.id, name: r.name, polygonMode: "manual", polygon: r.poly, holes: (r.exclude ?? []).map(([x, y, w, h]) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]),
      ...(r.planArea && { drawnArea: r.planArea }), floor: surface(r.floor, "floor"), walls: surface(r.wall, "wall"),
      ceiling: { color: r.ceilingColor ?? "#f4f2ee" }, faces: roomFaces,
    }
  }
  const fixtures = {}
  ;(v.plan.extras ?? []).forEach((e, i) => { fixtures[`f${i + 1}`] = { id: `f${i + 1}`, kind: e.type, x: e.x, y: e.y, w: e.w, d: e.d, h: e.h, elevation: e.elev ?? 0 } })
  const items = {}
  v.items.forEach((it, i) => {
    const c = catalog[it.type]
    if (!c) return
    const iid = `i${i + 1}`
    items[iid] = {
      id: iid, catalogId: it.type, x: it.x, y: it.y, elevation: it.elev ?? c.elevation, rotation: it.rot ?? 0,
      size: { w: it.w ?? c.size.w, d: it.d ?? c.size.d, h: it.h ?? c.size.h },
      materials: Object.fromEntries(Object.entries(it.mats ?? {}).map(([s, k]) => [s, `fm:${k}`])),
    }
  })
  const [wx, wz, yaw] = v.walk ?? [1, 1, 0]
  return { id, name: v.name, plan: { ceilingHeight: v.plan.ceiling, corners, walls, openings, rooms, fixtures }, items, walkStart: { x: wx, y: wz, yaw } }
}

const write = (name, obj) => writeFileSync(join(OUT, name), JSON.stringify(obj, null, 1) + "\n")
for (const [k, v] of Object.entries(data.VARIANTS)) write(`apartment-${k.toLowerCase()}.json`, convertVariant(k, v))
write("catalog.json", catalog)
write("materials.json", materials)
console.log("variants:", Object.keys(data.VARIANTS).join(","), "catalog:", Object.keys(catalog).length, "materials:", Object.keys(materials).length)
