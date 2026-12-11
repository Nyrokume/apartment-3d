import { create } from "zustand"
import type { Id } from "@/domain/types"
import { RENDER_QUALITIES, type RenderQuality } from "@/engine/renderQuality"

const QUALITY_KEY = "apartment-3d:renderQuality"
function initialQuality(): RenderQuality {
  try {
    const v = localStorage.getItem(QUALITY_KEY) as RenderQuality | null
    if (v && RENDER_QUALITIES.includes(v)) return v
  } catch {
    /* нет localStorage — берём по устройству */
  }
  const mobile = typeof matchMedia !== "undefined" && (matchMedia("(pointer: coarse)").matches || matchMedia("(max-width: 767px)").matches)
  return mobile ? "low" : "medium"
}

export type ViewMode = "plan" | "3d" | "walk"
export type SheetTab = "catalog" | "objects" | "props" | "view" | null
export type Selection = { kind: "item"; id: Id } | { kind: "room"; id: Id } | null

export interface ViewSettings {
  wallH: number
  labels: boolean
  ceiling: boolean
  doorsOpen: boolean
}

interface UiState {
  mode: ViewMode
  prevMode: Exclude<ViewMode, "walk">
  selection: Selection
  leftOpen: boolean
  sheet: SheetTab
  anchor: { x: number; y: number } | null
  view: ViewSettings
  /** Свечение ламп ночью и вечером: null — по умолчанию (на телефоне выключено, на компьютере включено). */
  bloom: boolean | null
  /** Качество рендера 3D: на телефоне по умолчанию low, на компьютере medium; хранится в localStorage. */
  renderQuality: RenderQuality
  photoOpen: boolean
  measuring: boolean
  measure: [number, number][]
  cameraNonce: number
  setMode: (m: ViewMode) => void
  select: (s: Selection) => void
  toggleLeft: () => void
  setSheet: (t: SheetTab) => void
  setAnchor: (a: { x: number; y: number } | null) => void
  setView: (p: Partial<ViewSettings>) => void
  setBloom: (on: boolean | null) => void
  setRenderQuality: (q: RenderQuality) => void
  setPhotoOpen: (open: boolean) => void
  toggleMeasure: (on?: boolean) => void
  addMeasurePoint: (p: [number, number]) => void
  resetCamera: () => void
}

export const useUi = create<UiState>((set, get) => ({
  mode: "3d",
  prevMode: "3d",
  selection: null,
  leftOpen: true,
  sheet: null,
  anchor: null,
  view: { wallH: 2.7, labels: true, ceiling: false, doorsOpen: true },
  bloom: null,
  renderQuality: initialQuality(),
  photoOpen: false,
  measuring: false,
  measure: [],
  cameraNonce: 0,
  setMode: (mode) => {
    const cur = get().mode
    set({ mode, anchor: null, prevMode: cur === "walk" ? get().prevMode : cur, measuring: false, measure: [], selection: mode === "walk" ? null : get().selection })
  },
  select: (selection) => set({ selection, anchor: selection?.kind === "item" ? get().anchor : null }),
  toggleLeft: () => set({ leftOpen: !get().leftOpen }),
  setSheet: (sheet) => set({ sheet }),
  setAnchor: (anchor) => {
    const a = get().anchor
    if (a === anchor) return
    if (a && anchor && Math.hypot(a.x - anchor.x, a.y - anchor.y) < 1) return
    set({ anchor })
  },
  setView: (p) => set({ view: { ...get().view, ...p } }),
  setBloom: (bloom) => set({ bloom }),
  setRenderQuality: (renderQuality) => {
    try {
      localStorage.setItem(QUALITY_KEY, renderQuality)
    } catch {
      /* приватный режим — просто не запомним */
    }
    set({ renderQuality })
  },
  setPhotoOpen: (photoOpen) => set({ photoOpen }),
  toggleMeasure: (on) => set({ measuring: on ?? !get().measuring, measure: [], selection: null }),
  addMeasurePoint: (p) => {
    const m = get().measure
    set({ measure: m.length >= 2 ? [p] : [...m, p] })
  },
  resetCamera: () => set({ cameraNonce: get().cameraNonce + 1 }),
}))
