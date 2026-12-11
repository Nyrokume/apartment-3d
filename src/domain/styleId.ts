/** Стиль интерьера: «Модерн» или «Хай-тек». Пресеты и применение — в модулях 3D (domain/styles.ts, engine/styles.ts). */
export type StyleId = 'modern' | 'hitech'

export const STYLE_IDS: readonly StyleId[] = ['modern', 'hitech']

export const DEFAULT_STYLE: StyleId = 'modern'

export const STYLE_LABELS: Record<StyleId, string> = { modern: 'Модерн', hitech: 'Хай-тек' }

export function isStyleId(v: unknown): v is StyleId {
  return typeof v === 'string' && (STYLE_IDS as readonly string[]).includes(v)
}
