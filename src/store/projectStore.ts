import { create } from "zustand"
import type { Draft } from "immer"
import type { Id, Item, Project, Variant } from "@/domain/types"
import { DEFAULT_STYLE, isStyleId, type StyleId } from "@/domain/styleId"
import { DEFAULT_LIGHTING, isLightingMode, type LightingMode } from "@/domain/lightingMode"
import { normalizeProject } from "@/domain/normalizeProject"
import { cachedFixtures, refreshFixtures } from "@/engine/styleBridge"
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
  /** Стиль, освещение и выключатели — вне истории отмены, но помечают проект изменённым и сохраняются вместе с ним. */
  setStyle: (id: StyleId) => void
  setLighting: (mode: LightingMode) => void
  toggleLight: (id: Id) => void
  setLightGroup: (group: string, on: boolean) => void
  setAllLights: (on: boolean) => void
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
    project: normalizeProject(initial),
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
      const p = normalizeProject(project)
      set({ project: p, activeVariantId: p.variantOrder[0], stacks: {}, dirty: false })
    },

    setStyle(id) {
      const { project } = get()
      if (!isStyleId(id) || (project.style ?? DEFAULT_STYLE) === id) return
      set({ project: { ...project, style: id, updatedAt: new Date().toISOString() }, dirty: true })
    },
    setLighting(mode) {
      const { project } = get()
      if (!isLightingMode(mode) || (project.lighting ?? DEFAULT_LIGHTING) === mode) return
      set({ project: { ...project, lighting: mode, updatedAt: new Date().toISOString() }, dirty: true })
    },
    toggleLight(id) {
      const { activeVariantId } = get()
      const off = get().project.variants[activeVariantId]?.lightsOff ?? []
      setLightsOff(set, get, off.includes(id) ? off.filter((x) => x !== id) : [...off, id])
    },
    setLightGroup(group, on) {
      const { activeVariantId } = get()
      const ids = cachedFixtures(activeVariantId).filter((f) => f.group === group).map((f) => f.id)
      const off = new Set(get().project.variants[activeVariantId]?.lightsOff ?? [])
      for (const id of ids) { if (on) off.delete(id); else off.add(id) }
      setLightsOff(set, get, [...off])
      // список мог ещё не попасть в кэш — повторим, когда он загрузится
      if (!ids.length) void refreshFixtures(activeVariantId).then((list) => {
        const later = list.filter((f) => f.group === group).map((f) => f.id)
        if (!later.length || get().activeVariantId !== activeVariantId) return
        const cur = new Set(get().project.variants[activeVariantId]?.lightsOff ?? [])
        for (const id of later) { if (on) cur.delete(id); else cur.add(id) }
        setLightsOff(set, get, [...cur])
      })
    },
    setAllLights(on) {
      const { activeVariantId } = get()
      if (on) return setLightsOff(set, get, [])
      const ids = cachedFixtures(activeVariantId).map((f) => f.id)
      const off = new Set([...(get().project.variants[activeVariantId]?.lightsOff ?? []), ...ids])
      setLightsOff(set, get, [...off])
      if (!ids.length) void refreshFixtures(activeVariantId).then((list) => {
        if (!list.length || get().activeVariantId !== activeVariantId) return
        const cur = new Set([...(get().project.variants[activeVariantId]?.lightsOff ?? []), ...list.map((f) => f.id)])
        setLightsOff(set, get, [...cur])
      })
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

function setLightsOff(
  set: (p: Partial<ProjectState>) => void,
  get: () => ProjectState,
  next: Id[],
) {
  const { project, activeVariantId } = get()
  const v = project.variants[activeVariantId]
  if (!v) return
  const prev = v.lightsOff ?? []
  if (prev.length === next.length && prev.every((x, i) => x === next[i])) return
  set({
    project: {
      ...project,
      variants: { ...project.variants, [activeVariantId]: { ...v, lightsOff: next } },
      updatedAt: new Date().toISOString(),
    },
    dirty: true,
  })
}

export const selectActiveVariant = (s: ProjectState): Variant => s.project.variants[s.activeVariantId]
export const selectCanUndo = (s: ProjectState) => (s.stacks[s.activeVariantId]?.past.length ?? 0) > 0
export const selectCanRedo = (s: ProjectState) => (s.stacks[s.activeVariantId]?.future.length ?? 0) > 0
export const selectStyle = (s: ProjectState): StyleId => s.project.style ?? DEFAULT_STYLE
export const selectLighting = (s: ProjectState): LightingMode => s.project.lighting ?? DEFAULT_LIGHTING
const NO_LIGHTS: readonly Id[] = []
export const selectLightsOff = (s: ProjectState): readonly Id[] => s.project.variants[s.activeVariantId]?.lightsOff ?? NO_LIGHTS
