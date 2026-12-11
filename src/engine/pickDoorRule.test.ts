// Правило 7246614: луч сбоку сначала проходит невидимую зону клика створки X, а дальше видна створка Y соседней двери
// той же стены (открытая, повёрнутая) — выбираем видимую Y. Проверяем на синтетических списках пересечений.
import { describe, expect, it } from "vitest"
import * as THREE from "three"
import { pickDoorFromHits, type DoorHit } from "./doors"

const WALLS = ["w-loggia", "w-other"]

/** Невидимая зона клика проёма (как в plan.js: userData.door). */
function zone(id: string, wall = "w-loggia") {
  const o = new THREE.Mesh()
  o.visible = false
  o.userData = { door: { id, wallId: wall }, wallIdx: WALLS.indexOf(wall) }
  return o
}
/** Видимая створка: группа doorLeaf, меш внутри с userData.door. */
function leaf(id: string, wall = "w-loggia") {
  const g = new THREE.Group()
  g.userData = { doorLeaf: { id }, wallIdx: WALLS.indexOf(wall) }
  const m = new THREE.Mesh()
  m.userData = { door: { id, wallId: wall }, wallIdx: WALLS.indexOf(wall) }
  g.add(m)
  return m
}
function wallPiece(wall = "w-loggia") {
  const m = new THREE.Mesh()
  m.userData = { wallIdx: WALLS.indexOf(wall) }
  return m
}
function item() {
  const m = new THREE.Mesh()
  m.userData = { itemId: "sofa" }
  return m
}
const hits = (...os: THREE.Object3D[]): DoorHit[] => os.map((object, i) => ({ object, distance: 1 + i * 0.1 }))

describe("pickDoorFromHits: видимая створка соседа важнее невидимой зоны клика", () => {
  it("невидимая зона X, за ней видимая створка Y той же стены → Y", () => {
    expect(pickDoorFromHits(hits(zone("X"), leaf("Y")), WALLS)).toBe("Y")
  })
  it("между зоной X и створкой Y только куски той же стены и другие невидимые зоны → Y", () => {
    expect(pickDoorFromHits(hits(zone("X"), wallPiece(), zone("Y"), leaf("Y")), WALLS)).toBe("Y")
  })
  it("первая — сама видимая створка X → X, даже если дальше видна Y", () => {
    expect(pickDoorFromHits(hits(leaf("X"), leaf("Y")), WALLS)).toBe("X")
  })
  it("невидимая зона X, за ней видимая створка той же двери X → X", () => {
    expect(pickDoorFromHits(hits(zone("X"), leaf("X")), WALLS)).toBe("X")
  })
  it("видимая створка Y на другой стене не перехватывает клик → X", () => {
    expect(pickDoorFromHits(hits(zone("X"), leaf("Y", "w-other")), WALLS)).toBe("X")
  })
  it("мебель между зоной X и створкой Y → остаётся X", () => {
    expect(pickDoorFromHits(hits(zone("X"), item(), leaf("Y")), WALLS)).toBe("X")
  })
  it("текущее поведение: кусок чужой стены между зоной X и створкой Y не мешает выбрать Y (правило отсекает только мебель и объекты без стены)", () => {
    expect(pickDoorFromHits(hits(zone("X"), wallPiece("w-other"), leaf("Y")), WALLS)).toBe("Y")
  })
  it("одна невидимая зона X без створки за ней → X", () => {
    expect(pickDoorFromHits(hits(zone("X"), wallPiece()), WALLS)).toBe("X")
  })
})
