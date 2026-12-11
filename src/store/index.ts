import { createDemoProject } from "@/data"
import { SCHEMA_VERSION, type Project } from "@/domain/types"
import { normalizeProject } from "@/domain/normalizeProject"
import { createProjectStore } from "./projectStore"

export const STORAGE_KEY = "apartment-3d:project:v6.1"

function initialProject(): Project {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null
    const p = raw ? (JSON.parse(raw) as Project) : null
    if (p?.schemaVersion === SCHEMA_VERSION && p.variants && p.variantOrder?.length) return normalizeProject(p)
  } catch {
    /* повреждённое сохранение — начинаем с демо */
  }
  return createDemoProject()
}

export const useProject = createProjectStore(initialProject())
export { selectActiveVariant, selectCanRedo, selectCanUndo, selectStyle, selectLighting, selectLightsOff } from "./projectStore"
export { useUi } from "./uiStore"
export type { ViewMode, SheetTab, Selection } from "./uiStore"
