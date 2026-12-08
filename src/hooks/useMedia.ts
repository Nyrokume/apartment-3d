import { useSyncExternalStore } from "react"

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query)
      m.addEventListener("change", cb)
      return () => m.removeEventListener("change", cb)
    },
    () => matchMedia(query).matches,
    () => false,
  )
}

/** Телефонная раскладка: нижняя вкладочная панель и шторка. */
export const useIsMobile = () => useMedia("(max-width: 767px)")
