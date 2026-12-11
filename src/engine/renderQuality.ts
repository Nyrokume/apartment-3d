export type RenderQuality = "low" | "medium" | "high"
export const RENDER_QUALITIES: readonly RenderQuality[] = ["low", "medium", "high"]
/** Сколько конвейеров RenderPipeline смонтировано — NightBloom молчит, пока он есть. */
export const pipelineState = { active: 0 }
