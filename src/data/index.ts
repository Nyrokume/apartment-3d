import type { CatalogEntry, Material, Project, Variant } from "@/domain/types"
import { SCHEMA_VERSION } from "@/domain/types"
import { DEMO_REV } from "@/domain/migrateDemo"
import a from "./apartment-a.json"
import b from "./apartment-b.json"
import catalogJson from "./catalog.json"
import materialsJson from "./materials.json"

export const catalog = catalogJson as unknown as Record<string, CatalogEntry>
export const builtinMaterials = materialsJson as unknown as Record<string, Material>

/** Цвет материала для упрощённого вида (каркас): у «paint» и «procedural» есть основной цвет. */
export function materialColor(id: string | undefined): string {
  const m = id ? builtinMaterials[id] : undefined
  return m && "color" in m ? m.color : "#cfc9c0"
}

/** Демо-проект из двух вариантов прототипа (конвертер: scripts/convert-legacy.mjs). */
export function createDemoProject(): Project {
  const variants = { A: a, B: b } as unknown as Record<string, Variant>
  return {
    schemaVersion: SCHEMA_VERSION,
    id: "demo",
    name: "Квартира",
    createdAt: "2026-12-08T00:00:00.000Z",
    updatedAt: "2026-12-08T00:00:00.000Z",
    variantOrder: ["A", "B"],
    variants,
    materials: {},
    assets: {},
    demoRev: DEMO_REV,
  }
}
