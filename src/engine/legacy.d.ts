// Типы для перенесённых модулей прототипа (JS без проверки типов).
declare module "@/engine/plan.js" {
  import type { Group } from "three"
  export function buildPlanGroups(ctx: unknown): Record<string, Group>
  export function disposeGroup(g: Group): void
}
declare module "@/engine/furniture.js" {
  import type { Group } from "three"
  export const CATALOG: Record<string, { cutHide?: boolean; [k: string]: unknown }>
  export function buildItem(item: unknown, ceiling?: number): Group
}
declare module "@/engine/textures.js" {
  export function specSwatchCSS(spec: unknown): string
}
declare module "@/engine/data.js" {
  export function normFloor(s: unknown): Record<string, unknown>
  export function normWall(s: unknown): Record<string, unknown>
}
