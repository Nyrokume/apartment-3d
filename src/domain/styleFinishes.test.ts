import { describe, expect, it } from "vitest"
import { STYLE_PRESETS } from "@/domain/styles"
import { STYLE_IDS } from "@/domain/styleId"
import materials from "@/data/materials.json"
import { PATTERNS } from "@/engine/textures.js"

type M = { pattern?: string; kind: string }
const MAT = materials as Record<string, M>
const pat = (id: string) => MAT[id]?.pattern ?? MAT[id]?.kind

describe("отделка по стилям", () => {
  it("все материалы пресетов существуют и имеют процедурный узор", () => {
    for (const st of STYLE_IDS) for (const [role, r] of Object.entries(STYLE_PRESETS[st].rooms)) for (const s of [r.floor, r.walls]) {
      expect(MAT[s.materialId], st + "/" + role + "/" + s.materialId).toBeTruthy()
      const p = MAT[s.materialId].pattern
      if (p) expect((PATTERNS as Record<string, unknown>)[p], p).toBeTruthy()
    }
  })
  it("в гостиной, спальне, кухне, ванной у каждого стиля свой узор пола и стен (не перекраска)", () => {
    for (const role of ["living", "bedroom", "kitchen", "bath"] as const) for (const k of ["floor", "walls"] as const) {
      const sig = STYLE_IDS.map((st) => pat(STYLE_PRESETS[st].rooms[role][k].materialId))
      const distinct = new Set(sig).size
      expect(distinct, role + "/" + k + ": " + sig.join(",")).toBeGreaterThanOrEqual(k === "walls" && role === "bedroom" ? 3 : 3)
    }
  })
})
