import { useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { engine } from "@/engine/runtime"
import { useProject, useUi } from "@/store"

const PRESETS = [
  { id: "hd", label: "Широкий", w: 1920, h: 1080 },
  { id: "sq", label: "Квадрат", w: 1600, h: 1600 },
  { id: "vert", label: "Вертикаль", w: 1080, h: 1350 },
  { id: "4k", label: "4K", w: 3840, h: 2160 },
] as const
type PresetId = (typeof PRESETS)[number]["id"]

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Фото-рендер текущего вида: трассировка пути (лениво грузится), отмена, PNG. */
export function PhotoDialog() {
  const open = useUi((s) => s.photoOpen)
  const setOpen = useUi((s) => s.setPhotoOpen)
  const variantName = useProject((s) => s.project.variants[s.activeVariantId]?.name ?? "")
  const [preset, setPreset] = useState<PresetId>("hd")
  const [progress, setProgress] = useState<number | null>(null)
  const [traced, setTraced] = useState<boolean | null>(null)
  const ac = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!open || !engine.three) return
    let alive = true
    void import("@/engine/photo/renderPhoto").then((m) => alive && engine.three && setTraced(m.canPathTrace(engine.three.gl)))
    return () => void (alive = false)
  }, [open])

  const busy = progress !== null
  const start = async () => {
    const t = engine.three
    if (!t) return toast.error("Откройте 3D-вид")
    const p = PRESETS.find((x) => x.id === preset)!
    const ctrl = new AbortController()
    ac.current = ctrl
    setProgress(0)
    try {
      const { renderPhoto } = await import("@/engine/photo/renderPhoto")
      const res = await renderPhoto(t, { width: p.w, height: p.h, samples: 64, onProgress: setProgress, signal: ctrl.signal })
      download(res.blob, `квартира-${variantName || "вариант"}-${p.w}x${p.h}.png`)
      if (res.pathTraced) toast.success("Фото скачано")
      else toast.warning("Фото скачано без трассировки лучей", { description: "Получился обычный кадр — качество ниже. " + (res.reason ?? "") })
      setOpen(false)
    } catch (e) {
      if ((e as Error).name === "AbortError") toast("Рендер отменён")
      else toast.error("Не получилось отрендерить", { description: (e as Error).message })
    } finally {
      ac.current = null
      setProgress(null)
      t.invalidate()
    }
  }
  const cancel = () => ac.current?.abort()

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? setOpen(true) : busy ? cancel() : setOpen(false))}>
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => busy && e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Фото-рендер</DialogTitle>
          <DialogDescription>
            {traced === false ? "Этот браузер не умеет трассировку — получится обычный снимок текущего вида." : "Текущий вид с честным светом и отражениями. Камеру не трогайте, пока идёт рендер."}
          </DialogDescription>
        </DialogHeader>
        <RadioGroup value={preset} onValueChange={(v) => setPreset(v as PresetId)} disabled={busy} className="grid grid-cols-2 gap-2">
          {PRESETS.map((p) => (
            <Label key={p.id} htmlFor={`ph-${p.id}`} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border p-3 font-normal has-[[data-state=checked]]:border-primary">
              <RadioGroupItem id={`ph-${p.id}`} value={p.id} />
              <span className="flex flex-col">
                <span className="font-medium">{p.label}</span>
                <span className="text-xs tabular-nums text-muted-foreground">{p.w}×{p.h}</span>
              </span>
            </Label>
          ))}
        </RadioGroup>
        {busy && (
          <div className="flex items-center gap-3" role="status" aria-live="polite">
            <Progress value={Math.round(progress * 100)} aria-label="Прогресс рендера" />
            <span className="w-10 shrink-0 text-right text-sm tabular-nums text-muted-foreground">{Math.round(progress * 100)}%</span>
          </div>
        )}
        <DialogFooter>
          {busy ? (
            <Button variant="outline" onClick={cancel}>Отменить</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setOpen(false)}>Закрыть</Button>
              <Button onClick={() => void start()}>Рендерить</Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
