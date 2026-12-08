import { applyPatches, enablePatches, produceWithPatches, type Draft, type Patch } from "immer"

enablePatches()

export interface HistoryEntry {
  label: string
  /** К какой группе относится запись: у каждого варианта планировки свои стеки. */
  scope: string
  patches: Patch[]
  inverse: Patch[]
  coalesceKey?: string
  at: number
}

export interface Stacks {
  past: HistoryEntry[]
  future: HistoryEntry[]
}

export const HISTORY_LIMIT = 200
export const COALESCE_MS = 1000

/** Применяет рецепт и возвращает новое состояние плюс запись для истории (или null, если ничего не изменилось). */
export function record<S>(
  state: S,
  scope: string,
  label: string,
  recipe: (draft: Draft<S>) => void,
  coalesceKey?: string,
): { next: S; entry: HistoryEntry | null } {
  const [next, patches, inverse] = produceWithPatches(state, recipe)
  if (patches.length === 0) return { next: state, entry: null }
  return { next, entry: { label, scope, patches, inverse, coalesceKey, at: Date.now() } }
}

/** Вливает запись в предыдущую, если это продолжение того же жеста. */
export function pushEntry(stacks: Stacks, entry: HistoryEntry, openGestures: ReadonlySet<string>): Stacks {
  const last = stacks.past[stacks.past.length - 1]
  const key = entry.coalesceKey
  const merge =
    last && key && last.coalesceKey === key && (openGestures.has(key) || entry.at - last.at < COALESCE_MS)
  const past = merge
    ? [
        ...stacks.past.slice(0, -1),
        { ...last, patches: [...last.patches, ...entry.patches], inverse: [...entry.inverse, ...last.inverse], at: entry.at },
      ]
    : [...stacks.past, entry].slice(-HISTORY_LIMIT)
  return { past, future: [] }
}

export function undoEntry<S>(state: S, entry: HistoryEntry): S {
  return applyPatches(state as object, entry.inverse) as S
}

export function redoEntry<S>(state: S, entry: HistoryEntry): S {
  return applyPatches(state as object, entry.patches) as S
}
