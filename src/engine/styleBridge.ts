/**
 * Мост к модулям стилей и освещения, которые делает 3D-Dev (ветка feat/styles-workspace-night):
 *   src/engine/styles.ts   — applyStyle(runtime, id: StyleId), идемпотентно
 *   src/engine/lighting.ts — applyLighting(runtime, { mode, off }), getFixtures(variantId), LIGHT_GROUP_LABEL
 * Пока этих файлов нет в main, они подключаются через import.meta.glob: отсутствующий файл — пустой объект,
 * и все вызовы становятся no-op, а список светильников — пустым. Сборка ветки от этого не зависит.
 *
 * TODO(интеграция): когда ветка 3D-Dev вольётся в main, заменить мост прямыми импортами
 *   import { applyStyle } from './styles'
 *   import { applyLighting, getFixtures, LIGHT_GROUP_LABEL } from './lighting'
 * и удалить этот файл.
 */
import type { StyleId } from '@/domain/styleId'
import type { LightingMode } from '@/domain/lightingMode'
import type { Id } from '@/domain/types'

/**
 * Что передаём в applyStyle / applyLighting первым аргументом.
 * TODO(интеграция): сверить с типом runtime у 3D-Dev. Сейчас это сцена, рендерер, камера и id активного варианта.
 */
export interface StyleRuntime {
  scene: unknown
  gl: unknown
  camera: unknown
  variantId: Id
}

export interface LightFixture {
  id: Id
  kind: string
  group: string
  label: string
}

type Mod = Record<string, unknown>

// Явные пути: если файла нет, в объекте просто нет ключа.
const styleMods = import.meta.glob<Mod>(['./styles.ts', '../domain/styles.ts'])
const lightMods = import.meta.glob<Mod>(['./lighting.ts', './lights.ts', '../domain/lighting.ts', '../domain/lights.ts', './styles.ts'])

let stylesP: Promise<Mod[]> | null = null
let lightsP: Promise<Mod[]> | null = null

const loadAll = (mods: Record<string, () => Promise<Mod>>) =>
  Promise.all(Object.values(mods).map((load) => load().catch(() => ({}) as Mod)))

const styles = () => (stylesP ??= loadAll(styleMods))
const lights = () => (lightsP ??= loadAll(lightMods))

function pick<T>(mods: Mod[], name: string): T | undefined {
  for (const m of mods) if (typeof m[name] === 'function' || (m[name] && typeof m[name] === 'object')) return m[name] as T
  return undefined
}

/** Применяет стиль. false — модуля ещё нет (no-op). */
export async function applyStyleBridged(runtime: StyleRuntime, id: StyleId): Promise<boolean> {
  const fn = pick<(r: StyleRuntime, id: StyleId) => unknown>(await styles(), 'applyStyle')
  if (!fn) return false
  await fn(runtime, id)
  return true
}

export async function applyLightingBridged(runtime: StyleRuntime, opts: { mode: LightingMode; off: Set<Id> }): Promise<boolean> {
  const fn = pick<(r: StyleRuntime, o: { mode: LightingMode; off: Set<Id> }) => unknown>([...(await lights()), ...(await styles())], 'applyLighting')
  if (!fn) return false
  await fn(runtime, opts)
  return true
}

export async function getFixturesBridged(variantId: Id): Promise<LightFixture[]> {
  const fn = pick<(v: Id) => unknown>([...(await lights()), ...(await styles())], 'getFixtures')
  if (!fn) return []
  try {
    const list = await fn(variantId)
    if (!Array.isArray(list)) return []
    return list
      .filter((f): f is Record<string, unknown> => !!f && typeof f === 'object' && typeof (f as { id?: unknown }).id === 'string')
      .map((f) => ({
        id: f.id as string,
        kind: typeof f.kind === 'string' ? f.kind : '',
        group: typeof f.group === 'string' ? f.group : '',
        label: typeof f.label === 'string' && f.label ? f.label : (f.id as string),
      }))
  } catch {
    return []
  }
}

export async function getLightGroupLabels(): Promise<Record<string, string>> {
  const labels = pick<Record<string, string>>([...(await lights()), ...(await styles())], 'LIGHT_GROUP_LABEL')
  return labels && typeof labels === 'object' ? labels : {}
}

/** Есть ли модуль светильников (для пустого состояния панели). */
export async function hasFixturesSource(): Promise<boolean> {
  return !!pick([...(await lights()), ...(await styles())], 'getFixtures')
}

// Кэш светильников по варианту: хранилищу нужен синхронный список, чтобы setLightGroup(group, on) и setAllLights(on)
// знали, какие id относятся к группе или ко всему варианту.
const fixtureCache = new Map<Id, LightFixture[]>()
const listeners = new Set<() => void>()
let fixtureVersion = 0

export const getFixtureVersion = () => fixtureVersion

export function subscribeFixtures(cb: () => void) {
  listeners.add(cb)
  return () => void listeners.delete(cb)
}

/** Загружает список светильников варианта в кэш (no-op без модуля 3D-Dev). */
export async function refreshFixtures(variantId: Id): Promise<LightFixture[]> {
  const list = await getFixturesBridged(variantId)
  const prev = fixtureCache.get(variantId)
  if (!prev || JSON.stringify(prev) !== JSON.stringify(list)) {
    fixtureCache.set(variantId, list)
    fixtureVersion++
    listeners.forEach((cb) => cb())
  }
  return list
}

export function cachedFixtures(variantId: Id): LightFixture[] {
  return fixtureCache.get(variantId) ?? []
}

/** Только для тестов. */
export function __setFixturesForTest(variantId: Id, list: LightFixture[]) {
  fixtureCache.set(variantId, list)
}
