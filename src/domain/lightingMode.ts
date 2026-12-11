/** Время суток для освещения сцены. */
export type LightingMode = 'day' | 'evening' | 'night'

export const LIGHTING_MODES: readonly LightingMode[] = ['day', 'evening', 'night']

export const DEFAULT_LIGHTING: LightingMode = 'day'

export const LIGHTING_LABELS: Record<LightingMode, string> = { day: 'День', evening: 'Вечер', night: 'Ночь' }

export function isLightingMode(v: unknown): v is LightingMode {
  return typeof v === 'string' && (LIGHTING_MODES as readonly string[]).includes(v)
}
