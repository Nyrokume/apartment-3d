import { create } from "zustand"
import type { Draft } from "immer"
import type { Id, Item, Project, Variant } from "@/domain/types"
import { pushEntry, record, redoEntry, undoEntry, type Stacks } from "./history"

interface ProjectState {
  project: Project
  activeVariantId: Id
  /** История у каждого варианта своя. */
  stacks: Record<Id, Stacks>
  openGestures: ReadonlySet<string>
  dirty: boolean

  /** Любое изменение документа проходит через apply: оно попадает в историю и помечает проект изменённым. */
  apply: (label: string, recipe: (draft: Draft<Project>) => void, opts?: { gesture?: string }) => void
  beginGesture: (key: string) => void
  endGesture: (key: string) => void
  undo: () => string | null
  redo: () => string | null
  setActiveVariant: (id: Id) => void
  load: (project: Project) => void
  markSaved: () => void

  moveItem: (id: Id, x: number, y: number, gesture?: string) => void
  rotateItem: (id: Id, delta: number) => void
  setItemMaterial: (id: Id, slot: string, materialId: Id) => void
  addItem: (item: Item) => void
  removeItem: (id: Id) => void
}

const emptyStacks = (): Stacks => ({ past: [], future: [] })

export const normalizeAngle = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180

export function createProjectStore(initial: Project) {
  return create<ProjectState>((set, get) => ({
    project: initial,
    activeVariantId: initial.variantOrder[0],
    stacks: {},
    openGestures: new Set(),
    dirty: false,

    apply(label, recipe, opts) {
      const { project, activeVariantId, stacks, openGestures } = get()
      const { next, entry } = record(project, activeVariantId, label, recipe, opts?.gesture)
      if (!entry) return
      const cur = stacks[activeVariantId] ?? emptyStacks()
      set({
        project: { ...next, updatedAt: new Date().toISOString() },
        stacks: { ...stacks, [activeVariantId]: pushEntry(cur, entry, openGestures) },
        dirty: true,
      })
    },

    beginGesture(key) {
      set({ openGestures: new Set(get().openGestures).add(key) })
    },
    endGesture(key) {
      const next = new Set(get().openGestures)
      next.delete(key)
      set({ openGestures: next })
    },

    undo() {
      const { project, activeVariantId, stacks } = get()
      const cur = stacks[activeVariantId] ?? emptyStacks()
      const entry = cur.past[cur.past.length - 1]
      if (!entry) return null
      set({
        project: undoEntry(project, entry),
        stacks: { ...stacks, [activeVariantId]: { past: cur.past.slice(0, -1), future: [...cur.future, entry] } },
        dirty: true,
      })
      return entry.label
    },
    redo() {
      const { project, activeVariantId, stacks } = get()
      const cur = stacks[activeVariantId] ?? emptyStacks()
      const entry = cur.future[cur.future.length - 1]
      if (!entry) return null
      set({
        project: redoEntry(project, entry),
        stacks: { ...stacks, [activeVariantId]: { past: [...cur.past, entry], future: cur.future.slice(0, -1) } },
        dirty: true,
      })
      return entry.label
    },

    setActiveVariant(id) {
      if (get().project.variants[id]) set({ activeVariantId: id })
    },
    load(project) {
      set({ project, activeVariantId: project.variantOrder[0], stacks: {}, dirty: false })
    },
    markSaved() {
      set({ dirty: false })
    },

    moveItem(id, x, y, gesture) {
      get().apply(
        "Перемещение",
        (d) => {
          const it = d.variants[get().activeVariantId].items[id]
          if (!it || it.locked) return
          it.x = Math.round(x * 1000) / 1000
          it.y = Math.round(y * 1000) / 1000
        },
        { gesture },
      )
    },
    rotateItem(id, delta) {
      get().apply("Поворот", (d) => {
        const it = d.variants[get().activeVariantId].items[id]
        if (it && !it.locked) it.rotation = normalizeAngle(it.rotation + delta)
      })
    },
    setItemMaterial(id, slot, materialId) {
      get().apply("Материал", (d) => {
        const it = d.variants[get().activeVariantId].items[id]
        if (it) it.materials[slot] = materialId
      })
    },
    addItem(item) {
      get().apply("Добавление", (d) => {
        d.variants[get().activeVariantId].items[item.id] = item
      })
    },
    removeItem(id) {
      get().apply("Удаление", (d) => {
        delete d.variants[get().activeVariantId].items[id]
      })
    },
  }))
}

export const selectActiveVariant = (s: ProjectState): Variant => s.project.variants[s.activeVariantId]
export const selectCanUndo = (s: ProjectState) => (s.stacks[s.activeVariantId]?.past.length ?? 0) > 0
export const selectCanRedo = (s: ProjectState) => (s.stacks[s.activeVariantId]?.future.length ?? 0) > 0
