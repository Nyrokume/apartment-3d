// Модель светильников для ночного режима. Позиция: x — восток, y — юг (как в плане), z — высота от пола, м.
import a from '@/data/lighting-a.json'
import b from '@/data/lighting-b.json'
export type { LightingMode } from './lightingMode'

export type FixtureKind = 'chandelier' | 'sconce' | 'floor' | 'led' | 'desk' | 'monitor'
export const FIXTURE_KINDS: readonly FixtureKind[] = ['chandelier', 'sconce', 'floor', 'led', 'desk', 'monitor']

export interface LightFixture {
  id: string
  kind: FixtureKind
  group: string
  label: string
  /** id комнаты варианта. */
  room: string
  position: { x: number; y: number; z: number }
  /** Базовый цвет; для всех видов, кроме monitor, сцена берёт цветовую температуру стиля. */
  color: string
  /** Сила света ночью, кд (для LED — яркость RectAreaLight). Вечером ×0.6. */
  intensity: number
  /** Если светильник — предмет мебели (люстра, торшер, лампа, монитор), его id. Свет живёт в модели предмета и едет вместе с ним. */
  itemId?: string
  /** LED-лента: длина, м; направление в плане, ° (0 — вдоль x, 90 — вдоль y); куда светит. */
  length?: number
  rotation?: number
  facing?: 'down' | 'up'
  /** Отбрасывает тени (не больше 2 на вариант, только десктоп). */
  castShadow?: boolean
}

export const LIGHT_GROUP_LABEL: Record<string, string> = {
  main: 'Основной свет',
  accent: 'Бра, торшеры, ночники',
  led: 'LED-подсветка',
  work: 'Рабочее место',
}

const DATA: Record<string, LightFixture[]> = { A: a as LightFixture[], B: b as LightFixture[] }

/** Светильники варианта (A или B). Для неизвестного варианта — пустой список. */
export function getFixtures(variantId: string): LightFixture[] {
  return DATA[variantId] ?? []
}

/** Id светильников группы — для «выключить группу» в UI. */
export function fixtureIdsInGroup(variantId: string, group: string): string[] {
  return getFixtures(variantId).filter((f) => f.group === group).map((f) => f.id)
}

export const MAX_SHADOW_LIGHTS = 2
