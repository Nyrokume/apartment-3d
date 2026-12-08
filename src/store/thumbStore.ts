import { create } from "zustand"

/** Превью каталога и образцы отделки: заполняются из ленивого 3D-чанка (engine/thumbs). */
export const useThumbs = create<{ thumbs: Record<string, string>; swatches: Record<string, string> }>(() => ({ thumbs: {}, swatches: {} }))
