// Мост между сценой и интерфейсом: то, что нельзя положить в стор (рендерер, ввод прогулки).
export const engine: { capture: (() => string) | null } = { capture: null }

/** Ввод прогулки с сенсорного джойстика: x — вбок, y — вперёд (−1…1). */
export const walkInput = { x: 0, y: 0, lookDX: 0, lookDY: 0 }
