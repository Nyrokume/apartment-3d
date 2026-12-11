// Модель данных проекта. Единицы — метры, углы — градусы.
// Система координат плана совпадает с прототипом: x — на восток, y — на юг;
// в 3D x → X, y → Z, высота → Y. Поворот предмета 0° — лицом на юг (+y).
// Все коллекции — Record<Id, T>: патчи истории адресуют сущности по id, а не по индексу.

import type { StyleId } from './styleId'
import type { LightingMode } from './lightingMode'

export type Id = string
export type Vec2 = readonly [x: number, y: number]

export const SCHEMA_VERSION = 6 as const

export interface Project {
  schemaVersion: typeof SCHEMA_VERSION
  id: Id
  name: string
  createdAt: string // ISO
  updatedAt: string
  variantOrder: Id[]
  variants: Record<Id, Variant>
  /** Пользовательские материалы; встроенные живут в каталоге материалов приложения. */
  materials: Record<Id, Material>
  /** Метаданные загруженных файлов; сами байты — в IndexedDB (assets), не в JSON. */
  assets: Record<Id, AssetRef>
  /** Стиль интерьера. Нет поля (старые сохранения) — «modern». */
  style?: StyleId
  /** Время суток. Нет поля — «day». */
  lighting?: LightingMode
  /** Ревизия данных демо-квартиры (см. migrateDemo). Нет поля — 1. */
  demoRev?: number
}

/** Вариант — полная альтернатива: своя геометрия, расстановка и отделка (прежние «A | B»). */
export interface Variant {
  id: Id
  name: string
  plan: Plan
  items: Record<Id, Item>
  /** Начальная точка прогулки: x, y, угол взгляда. */
  walkStart?: { x: number; y: number; yaw: number }
  /** Id выключенных светильников этого варианта. Пусто или нет поля — все включены. */
  lightsOff?: Id[]
}

export interface Plan {
  ceilingHeight: number
  corners: Record<Id, Corner>
  walls: Record<Id, Wall>
  openings: Record<Id, Opening>
  rooms: Record<Id, Room>
  /** Неснимаемые элементы вне стен: вентшахта, кондиционер. */
  fixtures: Record<Id, Fixture>
}

export interface Corner {
  id: Id
  x: number
  y: number
}

export interface Wall {
  id: Id
  a: Id // Corner.id
  b: Id
  thickness: number
  exterior: boolean
  /** Если не задано — Plan.ceilingHeight. */
  height?: number
}

export type OpeningKind = 'door' | 'entrance' | 'window' | 'passage'

export interface Opening {
  id: Id
  wallId: Id
  kind: OpeningKind
  /** От начала стены (угол a) до начала проёма. */
  offset: number
  width: number
  height: number
  sill: number
  hinge?: 'start' | 'end'
  /** Сторона открывания относительно нормали n = (-uy, ux). */
  swing?: 1 | -1
  openAngle?: number
  closed?: boolean
  glazed?: boolean
}

export interface Room {
  id: Id
  name: string
  /** Внутренний контур. 'auto' — вычисляется из графа стен, 'manual' — задан вручную (импорт из прототипа). */
  polygonMode: 'auto' | 'manual'
  polygon: Vec2[]
  holes: Vec2[][]
  /** Площадь по чертежу, если известна (для сверки с моделью). */
  drawnArea?: number
  floor: Surface
  walls: Surface
  ceiling: { color: string }
  /** Отделка отдельной стороны стены: ключ `${wallId}|${side}`, side = 1 | -1 от нормали стены. */
  faces: Record<string, Surface>
}

export interface Surface {
  materialId: Id
  /** Цвет поверх материала (краска, тонировка). */
  tint?: string
  /** Размер элемента (плитка, панель), м. */
  tile?: readonly [number, number]
  scale: number
  rotation: number
  skirting?: { height: number; color: string }
  wainscot?: { height: number; color: string }
}

export interface Fixture {
  id: Id
  kind: 'shaft' | 'ac_basket'
  x: number
  y: number
  w: number
  d: number
  h: number
  elevation: number
}

export type SlotId = string

export interface Item {
  id: Id
  catalogId: Id
  x: number
  y: number
  elevation: number
  rotation: number
  size: { w: number; d: number; h: number }
  materials: Record<SlotId, Id>
  hidden?: boolean
  locked?: boolean
}

// ---------- каталог ----------

export type CatalogCategory = 'living' | 'kitchen' | 'hall' | 'bath' | 'decor' | 'workspace'
export type Placement = 'floor' | 'wall' | 'ceiling'

export interface CatalogEntry {
  id: Id
  name: string
  category: CatalogCategory
  tags: string[]
  /** Размеры по умолчанию. */
  size: { w: number; d: number; h: number }
  elevation: number
  placement: Placement
  /** Какие оси можно менять в свойствах. */
  resizable: { w: boolean; d: boolean; h: boolean }
  slots: Record<SlotId, { label: string; default: Id }>
  source:
    | { kind: 'procedural'; builder: string }
    | { kind: 'gltf'; uri: string; scale?: number }
  thumb?: string
}

// ---------- материалы ----------

export type Material =
  | { id: Id; name: string; kind: 'paint'; color: string; roughness: number }
  | {
      id: Id
      name: string
      kind: 'procedural'
      pattern: string
      color: string
      color2: string
      roughness: number
    }
  | {
      id: Id
      name: string
      kind: 'pbr'
      /** Карты лежат в KTX2; tileSize — реальный размер одного повтора в метрах. */
      maps: { albedo: Id; normal?: Id; orm?: Id }
      tileSize: readonly [number, number]
    }
  | { id: Id; name: string; kind: 'image'; assetId: Id; tileSize: readonly [number, number] }

export interface AssetRef {
  id: Id
  mime: string
  bytes: number
  name: string
}
