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
  /** Освобождает геометрию и собственные материалы предмета (вызывать при пересборке/удалении). */
  export function disposeItem(obj: import("three").Object3D): void
}
declare module "@/engine/textures.js" {
  export function specSwatchCSS(spec: unknown): string
  export function surfaceMaterial(spec: unknown): import("three").MeshStandardMaterial
  export function paintMaterial(color: string, rough?: number): import("three").MeshStandardMaterial
  export function mat(key: string): import("three").MeshStandardMaterial
  export const PALETTE: Record<string, { name: string; color: string; rough: number; metal?: number; tex?: string }>
  export const PATTERNS: Record<string, unknown>
}
declare module "@/engine/data.js" {
  export function normFloor(s: unknown): Record<string, unknown>
  export function normWall(s: unknown): Record<string, unknown>
}
declare module "@/engine/styleAssets.js" {
  type Build = (p: { w: number; d: number; h: number; elev?: number; ceiling?: number }, M: (slot: string) => unknown, opt?: unknown) => import("three").Group | null
  export const STYLE_BUILDS: Record<string, Record<string, Build>>
  export const NEW_ITEMS: Record<string, { name: string; w: number; d: number; h: number; elev?: number; build: Build }>
  export function installStyleAssets(catalog: Record<string, unknown>): void
}
