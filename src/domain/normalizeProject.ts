import type { Project, Variant } from './types'
import { DEFAULT_STYLE, isStyleId } from './styleId'
import { DEFAULT_LIGHTING, isLightingMode } from './lightingMode'
import { migrateDemo } from './migrateDemo'

/**
 * Приводит проект из localStorage или файла к текущей модели: стиль и освещение — на уровне проекта,
 * выключенные светильники — у каждого варианта. Старые сохранения без этих полей получают значения по умолчанию.
 * Возвращает тот же объект, если исправлять нечего.
 */
export function normalizeProject(input: Project): Project {
  const p = migrateDemo(input)
  let changed = false
  const style = isStyleId(p.style) ? p.style : DEFAULT_STYLE
  const lighting = isLightingMode(p.lighting) ? p.lighting : DEFAULT_LIGHTING
  if (style !== p.style || lighting !== p.lighting) changed = true
  const variants: Record<string, Variant> = {}
  for (const [id, v] of Object.entries(p.variants)) {
    const raw = v.lightsOff as unknown
    const ok = Array.isArray(raw) && raw.every((x) => typeof x === 'string')
    const lightsOff = ok ? [...new Set(raw as string[])] : []
    if (!ok || lightsOff.length !== (raw as string[]).length) {
      variants[id] = { ...v, lightsOff }
      changed = true
    } else variants[id] = v
  }
  return changed ? { ...p, style, lighting, variants } : p
}
