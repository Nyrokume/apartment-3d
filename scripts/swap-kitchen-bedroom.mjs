// Меняет местами кухню и спальню в вариантах A и B (запрос владельца 08.12.2026).
// Стены, проёмы, санузел, шахта и остальные помещения не трогаются; меняются назначение, имя,
// отделка и мебель двух комнат. Кухонный фронт ставится к стене новой кухни, ближайшей к мокрой зоне.
// Запуск после convert-legacy.mjs: node scripts/swap-kitchen-bedroom.mjs
import { readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const DATA = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data")
const catalog = JSON.parse(readFileSync(join(DATA, "catalog.json"), "utf8"))

const pip = ([x, y], poly) => {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

// [type, x, y, rot, overrides]
const LAYOUT = {
  A: {
    // левая комната (бывшая кухня-столовая) → спальня
    bedroom: [
      ["wardrobe", 0.75, 1.82, 0, { w: 1.4, d: 0.6 }],
      ["bed", 1.05, 3.7, 90],
      ["nightstand", 0.2, 2.65, 90], ["nightstand", 0.2, 4.75, 90],
      ["table_lamp", 0.2, 2.65, 0, { elev: 0.5 }], ["table_lamp", 0.2, 4.75, 0, { elev: 0.5 }],
      ["art", 0.015, 3.7, 90, { elev: 1.25 }],
      ["rug", 1.5, 3.7, 90, { w: 1.8, d: 1.4 }],
      ["desk", 2.85, 5.0, -90], ["office_chair", 2.2, 5.0, 90], ["table_lamp", 2.95, 5.45, 0, { elev: 0.75 }],
      ["curtain", 2.05, 5.86, 180, { w: 1.6 }],
      ["plant", 0.3, 5.55, 0, { w: 0.4, d: 0.4, h: 1.1 }],
      ["ceiling_lamp", 1.5, 3.7, 0], ["ceiling_lamp", 2.4, 5.0, 0],
    ],
    // правая комната (бывшая «Комната») → кухня-столовая; фронт вдоль стены санузла (y = 2,45)
    kitchen: [
      ["k_sink", 4.75, 2.75, 0, { w: 0.6 }],
      ["k_base", 5.3, 2.75, 0, { w: 0.5 }],
      ["k_hob", 5.85, 2.75, 0, { w: 0.6 }],
      ["k_wall", 4.75, 2.625, 0, { w: 0.6 }], ["k_wall", 5.3, 2.625, 0, { w: 0.5 }],
      ["k_hood", 5.85, 2.675, 0],
      ["k_tall", 5.84, 3.35, -90],
      ["dining_table", 4.7, 4.6, 0],
      ["chair", 4.42, 3.92, 0], ["chair", 4.98, 3.92, 0], ["chair", 4.42, 5.28, 180], ["chair", 4.98, 5.28, 180],
      ["pendant_linear", 4.7, 4.6, 0],
      ["rug", 4.95, 6.4, 0, { w: 1.8, d: 1.4 }],
      ["armchair", 5.0, 6.55, 180], ["side_table", 5.75, 6.8, 0], ["floor_lamp", 4.4, 6.9, 0],
      ["radiator", 4.7, 7.06, 180, { w: 1.0 }], ["curtain", 4.7, 7.07, 180, { w: 2.6 }],
      ["plant", 3.5, 6.85, 0, { w: 0.4, d: 0.4, h: 1.1 }],
      ["ceiling_lamp", 4.8, 3.4, 0], ["ceiling_lamp", 4.6, 6.0, 0],
    ],
    accent: ["w-west", -1],
  },
  B: {
    // левая комната (бывшая кухня-гостиная) → спальня-гостиная
    bedroom: [
      ["wardrobe", 0.75, 2.85, 0, { w: 1.4, d: 0.6 }],
      ["bed", 1.05, 4.6, 90],
      ["nightstand", 0.2, 3.55, 90], ["nightstand", 0.2, 5.65, 90],
      ["table_lamp", 0.2, 3.55, 0, { elev: 0.5 }], ["table_lamp", 0.2, 5.65, 0, { elev: 0.5 }],
      ["art", 0.015, 4.6, 90, { elev: 1.25 }],
      ["rug", 1.5, 4.6, 90, { w: 1.8, d: 1.4 }],
      ["tv_unit", 2.94, 4.4, -90, { w: 1.2 }], ["tv", 3.125, 4.4, -90, { elev: 1.0 }],
      ["desk", 2.85, 6.0, -90], ["office_chair", 2.2, 6.0, 90],
      ["radiator", 1.45, 6.85, 180, { w: 1.0 }], ["curtain", 1.45, 6.86, 180, { w: 2.0 }],
      ["plant", 0.3, 6.55, 0, { w: 0.4, d: 0.4, h: 1.1 }],
      ["ceiling_lamp", 1.4, 4.6, 0], ["ceiling_lamp", 2.3, 6.0, 0],
    ],
    // правая комната (бывшая спальня-гостиная) → кухня-гостиная; фронт вдоль перегородки x = 3,25:
    // это стена новой кухни, ближайшая к санузлу и к шахте; мойка — у северного конца, ближе всего к ним
    kitchen: [
      ["k_sink", 3.55, 2.85, 90, { w: 0.6 }],
      ["k_base", 3.55, 3.45, 90, { w: 0.6 }],
      ["k_base", 3.55, 4.0, 90, { w: 0.5 }],
      ["k_hob", 3.55, 4.55, 90, { w: 0.6 }],
      ["k_tall", 3.56, 5.15, 90],
      ["k_wall", 3.425, 2.85, 90, { w: 0.6 }], ["k_wall", 3.425, 3.45, 90, { w: 0.6 }], ["k_wall", 3.425, 4.0, 90, { w: 0.5 }],
      ["k_hood", 3.475, 4.55, 90],
      ["dining_table", 5.4, 3.6, 90],
      ["chair", 4.75, 3.32, 90], ["chair", 4.75, 3.88, 90], ["chair", 6.05, 3.32, -90], ["chair", 6.05, 3.88, -90],
      ["pendant_linear", 5.4, 3.6, 90],
      ["sofa", 5.1, 0.45, 0],
      ["coffee_table", 5.1, 1.3, 0],
      ["rug", 5.1, 1.1, 0, { w: 1.8, d: 1.2 }],
      ["floor_lamp", 6.1, 1.4, 0],
      ["radiator", 5.3, 5.53, 180, { w: 1.2 }], ["curtain", 5.3, 5.54, 180, { w: 1.9 }],
      ["plant", 6.0, 5.2, 0, { w: 0.4, d: 0.4, h: 1.1 }],
      ["ceiling_lamp", 5.1, 1.0, 0], ["ceiling_lamp", 4.6, 2.6, 0],
    ],
    accent: ["w-west", -1],
  },
}

for (const v of ["A", "B"]) {
  const file = join(DATA, `apartment-${v.toLowerCase()}.json`)
  const doc = JSON.parse(readFileSync(file, "utf8"))
  const rooms = doc.plan.rooms
  if (!rooms.kitchen || !rooms.living) { console.log(v, "уже обработан"); continue }
  const left = rooms.kitchen // бывшая кухня (слева)
  const right = rooms.living // бывшая спальня/комната (справа)
  // убрать мебель двух комнат
  for (const [id, it] of Object.entries(doc.items)) if (pip([it.x, it.y], left.polygon) || pip([it.x, it.y], right.polygon)) delete doc.items[id]
  const bedroom = { ...left, id: "bedroom", name: right.name, floor: right.floor, walls: right.walls, ceiling: right.ceiling, faces: {} }
  const kitchen = { ...right, id: "kitchen", name: left.name, floor: left.floor, walls: left.walls, ceiling: left.ceiling, faces: {} }
  const accent = Object.values(right.faces)[0]
  if (accent) bedroom.faces[`${LAYOUT[v].accent[0]}|${LAYOUT[v].accent[1]}`] = accent
  delete rooms.kitchen; delete rooms.living
  // сохранить порядок помещений: на месте прежних
  const ordered = {}
  for (const [id, r] of Object.entries({ ...rooms, __b: bedroom, __k: kitchen })) {
    if (id === "__b") ordered.bedroom = bedroom
    else if (id === "__k") ordered.kitchen = kitchen
    else ordered[id] = r
  }
  doc.plan.rooms = ordered
  let n = Math.max(...Object.keys(doc.items).map((k) => +k.slice(1))) + 1
  for (const [room, list] of [[bedroom, LAYOUT[v].bedroom], [kitchen, LAYOUT[v].kitchen]]) {
    for (const [type, x, y, rot, o = {}] of list) {
      const c = catalog[type]
      if (!c) throw new Error(`нет в каталоге: ${type}`)
      if (!pip([x, y], room.polygon)) throw new Error(`${v}: ${type} (${x}, ${y}) вне комнаты ${room.name}`)
      const id = `i${n++}`
      doc.items[id] = { id, catalogId: type, x, y, elevation: o.elev ?? c.elevation, rotation: rot, size: { w: o.w ?? c.size.w, d: o.d ?? c.size.d, h: o.h ?? c.size.h }, materials: {} }
    }
  }
  writeFileSync(file, JSON.stringify(doc, null, 1) + "\n")
  console.log(v, "спальня:", bedroom.name, "| кухня:", kitchen.name, "| предметов:", Object.keys(doc.items).length)
}
