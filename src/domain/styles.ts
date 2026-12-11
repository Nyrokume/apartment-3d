// Пресеты стилей «Модерн» и «Хай-тек»: отделка по ролям помещений, подмены материалов мебели, варианты моделей и цвет света.
import type { StyleId } from './styleId'

/** Роль помещения = id комнаты в данных A и B. */
export type RoomRole = 'bedroom' | 'kitchen' | 'hall' | 'bath' | 'storage' | 'loggia' | 'living'
export const ROOM_ROLES: readonly RoomRole[] = ['bedroom', 'kitchen', 'hall', 'bath', 'storage', 'loggia', 'living']

export interface StyleSurface {
  /** id из materials.json (fl:… или wl:…). */
  materialId: string
  tile?: readonly [number, number]
  /** Переопределение PBR-параметров поверхности (глянец, металл). */
  roughness?: number
  metalness?: number
}

export interface StylePreset {
  id: StyleId
  label: string
  description: string
  rooms: Record<RoomRole, { floor: StyleSurface; walls: StyleSurface }>
  ceiling: { color: string }
  /** Цвет плинтуса, если стиль его меняет. */
  skirting?: string
  furniture: {
    /** Подмена материалов мебели: fm:исходный → fm:стиль. Применяется ко всем слотам всех предметов. */
    materials: Record<string, string>
    /** Вариант модели по типу каталога (у предметов «Рабочего места» есть modern и hitech). */
    variants: Record<string, StyleId>
  }
  light: {
    /** Цветовая температура основных светильников, K. */
    kelvin: number
    /** Цветовая температура LED-лент, K. */
    ledKelvin: number
    /** Множитель яркости светильников. */
    intensity: number
    /** Цвет солнца днём. */
    sun: string
  }
}

const WS = ['ws_desk', 'ws_chair', 'ws_monitor', 'ws_pc', 'ws_lamp', 'ws_shelf', 'ws_keyboard']
const variants = (id: StyleId) => Object.fromEntries(WS.map((k) => [k, id])) as Record<string, StyleId>

export const STYLE_PRESETS: Record<StyleId, StylePreset> = {
  modern: {
    id: 'modern',
    label: 'Модерн',
    description: 'Тёплый дуб, молочные и бежевые стены, мягкие формы, латунь, свет 2700 K',
    rooms: {
      bedroom: { floor: { materialId: 'fl:herringbone_oak' }, walls: { materialId: 'wl:paint_warm' } },
      kitchen: { floor: { materialId: 'fl:tile_stone' }, walls: { materialId: 'wl:paint_warm' } },
      living: { floor: { materialId: 'fl:oak_light' }, walls: { materialId: 'wl:paint_warm' } },
      hall: { floor: { materialId: 'fl:tile_stone', tile: [0.6, 0.6] }, walls: { materialId: 'wl:paint_greige' } },
      bath: { floor: { materialId: 'fl:tile_terrazzo' }, walls: { materialId: 'wl:tile_white', tile: [0.3, 0.6] } },
      storage: { floor: { materialId: 'fl:oak_light' }, walls: { materialId: 'wl:paint_white' } },
      loggia: { floor: { materialId: 'fl:tile_stone', tile: [0.6, 0.6] }, walls: { materialId: 'wl:paint_white' } },
    },
    ceiling: { color: '#f4f2ee' },
    furniture: {
      materials: { 'fm:chrome': 'fm:brass', 'fm:fabric_graphite': 'fm:fabric_beige', 'fm:graphite': 'fm:walnut' },
      variants: variants('modern'),
    },
    light: { kelvin: 2700, ledKelvin: 2700, intensity: 1, sun: '#fff0dc' },
  },
  hitech: {
    id: 'hitech',
    label: 'Хай-тек',
    description: 'Глянцевый белый и графит, хром, стекло, микроцемент, чёрный металл, LED-линии, свет 4000 K',
    rooms: {
      bedroom: { floor: { materialId: 'fl:concrete' }, walls: { materialId: 'wl:gloss_white', roughness: 0.22 } },
      kitchen: { floor: { materialId: 'fl:concrete' }, walls: { materialId: 'wl:gloss_white', roughness: 0.22 } },
      living: { floor: { materialId: 'fl:concrete' }, walls: { materialId: 'wl:gloss_white', roughness: 0.22 } },
      hall: { floor: { materialId: 'fl:tile_dark', tile: [0.6, 0.6] }, walls: { materialId: 'wl:concrete' } },
      bath: { floor: { materialId: 'fl:tile_dark', tile: [0.6, 0.6] }, walls: { materialId: 'wl:concrete', roughness: 0.3 } },
      storage: { floor: { materialId: 'fl:concrete' }, walls: { materialId: 'wl:gloss_white' } },
      loggia: { floor: { materialId: 'fl:tile_dark', tile: [0.6, 0.6] }, walls: { materialId: 'wl:paint_graphite' } },
    },
    ceiling: { color: '#f7f8fa' },
    skirting: '#222326',
    furniture: {
      materials: {
        'fm:oak_light': 'fm:gloss_white',
        'fm:oak': 'fm:black_metal',
        'fm:walnut': 'fm:graphite',
        'fm:cashmere': 'fm:gloss_white',
        'fm:fabric_beige': 'fm:fabric_grey',
        'fm:fabric_sage': 'fm:fabric_graphite',
        'fm:linen': 'fm:white',
        'fm:brass': 'fm:chrome',
        'fm:terracotta': 'fm:graphite',
        'fm:cognac': 'fm:black',
        'fm:black': 'fm:black_metal',
        'fm:ceramic': 'fm:gloss_white',
      },
      variants: variants('hitech'),
    },
    light: { kelvin: 4000, ledKelvin: 4000, intensity: 1.1, sun: '#ffffff' },
  },
}

/** Приближение цвета абсолютно чёрного тела (1000–12000 K) в hex. */
export function kelvinToHex(k: number): string {
  const t = Math.max(1000, Math.min(12000, k)) / 100
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592)
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492)
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307
  const h = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')
  return '#' + h(r) + h(g) + h(b)
}
