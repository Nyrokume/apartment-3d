import { beforeEach, describe, expect, it } from "vitest"
import { createDemoProject } from "@/data"
import { createProjectStore, selectLighting, selectLightsOff, selectStyle } from "./projectStore"
import { normalizeProject } from "@/domain/normalizeProject"
import { __setFixturesForTest } from "@/engine/styleBridge"
import type { Project } from "@/domain/types"

let store = createProjectStore(createDemoProject())
const firstItem = (s: typeof store) => Object.values(s.getState().project.variants.A.items)[0]

beforeEach(() => {
  store = createProjectStore(createDemoProject())
})

describe("история", () => {
  it("отменяет и повторяет перемещение", () => {
    const it0 = firstItem(store)
    store.getState().moveItem(it0.id, 1, 2)
    expect(firstItem(store).x).toBe(1)
    expect(store.getState().undo()).toBe("Перемещение")
    expect(firstItem(store).x).toBe(it0.x)
    store.getState().redo()
    expect(firstItem(store).x).toBe(1)
  })

  it("склеивает перетаскивание в одну запись", () => {
    const { id } = firstItem(store)
    const s = store.getState()
    s.beginGesture(`move:${id}`)
    for (let i = 1; i <= 20; i++) store.getState().moveItem(id, i * 0.05, 0, `move:${id}`)
    store.getState().endGesture(`move:${id}`)
    expect(store.getState().stacks.A.past).toHaveLength(1)
    const x0 = createDemoProject().variants.A.items[id].x
    store.getState().undo()
    expect(firstItem(store).x).toBe(x0)
  })

  it("у каждого варианта своя история", () => {
    const { id } = firstItem(store)
    store.getState().rotateItem(id, 90)
    store.getState().setActiveVariant("B")
    expect(store.getState().undo()).toBeNull()
    store.getState().setActiveVariant("A")
    expect(store.getState().undo()).toBe("Поворот")
  })

  it("новая правка сбрасывает «повторить»", () => {
    const { id } = firstItem(store)
    store.getState().rotateItem(id, 90)
    store.getState().undo()
    store.getState().rotateItem(id, -90)
    expect(store.getState().redo()).toBeNull()
  })

  it("не создаёт записи, если ничего не изменилось", () => {
    const it0 = firstItem(store)
    store.getState().moveItem(it0.id, it0.x, it0.y)
    expect(store.getState().stacks.A?.past ?? []).toHaveLength(0)
  })
})

describe("стиль и освещение", () => {
  it("по умолчанию модерн, день, все светильники включены", () => {
    const s = store.getState()
    expect(selectStyle(s)).toBe("modern")
    expect(selectLighting(s)).toBe("day")
    expect(selectLightsOff(s)).toEqual([])
    expect(s.dirty).toBe(false)
  })

  it("setStyle меняет проект, помечает изменённым и не пишет в историю", () => {
    store.getState().setStyle("hitech")
    expect(store.getState().project.style).toBe("hitech")
    expect(store.getState().dirty).toBe(true)
    expect(store.getState().stacks.A?.past ?? []).toHaveLength(0)
  })

  it("повторный выбор того же стиля ничего не меняет", () => {
    store.getState().setStyle("modern")
    expect(store.getState().dirty).toBe(false)
  })

  it("отмена правки не возвращает прежний стиль", () => {
    const { id } = firstItem(store)
    store.getState().rotateItem(id, 90)
    store.getState().setStyle("hitech")
    store.getState().setLighting("night")
    expect(store.getState().undo()).toBe("Поворот")
    expect(store.getState().project.style).toBe("hitech")
    expect(store.getState().project.lighting).toBe("night")
    store.getState().redo()
    expect(store.getState().project.style).toBe("hitech")
  })

  it("старое сохранение без стиля и освещения получает значения по умолчанию", () => {
    const legacy = { ...createDemoProject(), style: "loft", lighting: 3 } as unknown as Project
    store.getState().load(legacy)
    expect(store.getState().project.style).toBe("modern")
    expect(store.getState().project.lighting).toBe("day")
    expect(store.getState().project.variants.A.lightsOff).toEqual([])
    expect(store.getState().dirty).toBe(false)
  })

  it("сохранённые стиль, освещение и выключенные светильники переживают загрузку", () => {
    const p = createDemoProject()
    const saved = JSON.parse(JSON.stringify({ ...p, style: "hitech", lighting: "evening", variants: { ...p.variants, B: { ...p.variants.B, lightsOff: ["l1", "l1", "l2"] } } })) as Project
    const n = normalizeProject(saved)
    expect(n.style).toBe("hitech")
    expect(n.lighting).toBe("evening")
    expect(n.variants.B.lightsOff).toEqual(["l1", "l2"])
    expect(n.variants.A.lightsOff).toEqual([])
  })

  it("выключенные светильники хранятся у каждого варианта отдельно", () => {
    store.getState().toggleLight("lamp-1")
    expect(store.getState().project.variants.A.lightsOff).toEqual(["lamp-1"])
    store.getState().setActiveVariant("B")
    expect(selectLightsOff(store.getState())).toEqual([])
    store.getState().toggleLight("lamp-2")
    expect(store.getState().project.variants.B.lightsOff).toEqual(["lamp-2"])
    store.getState().setActiveVariant("A")
    store.getState().toggleLight("lamp-1")
    expect(store.getState().project.variants.A.lightsOff).toEqual([])
    expect(store.getState().project.variants.B.lightsOff).toEqual(["lamp-2"])
    expect(store.getState().stacks.A?.past ?? []).toHaveLength(0)
  })

  it("группа и «все» работают по списку светильников варианта", () => {
    __setFixturesForTest("A", [
      { id: "c1", kind: "ceiling", group: "ceiling", label: "Люстра" },
      { id: "c2", kind: "ceiling", group: "ceiling", label: "Споты" },
      { id: "f1", kind: "floor", group: "floor", label: "Торшер" },
    ])
    store.getState().setLightGroup("ceiling", false)
    expect([...(store.getState().project.variants.A.lightsOff ?? [])].sort()).toEqual(["c1", "c2"])
    store.getState().setLightGroup("ceiling", true)
    expect(store.getState().project.variants.A.lightsOff).toEqual([])
    store.getState().setAllLights(false)
    expect([...(store.getState().project.variants.A.lightsOff ?? [])].sort()).toEqual(["c1", "c2", "f1"])
    store.getState().setAllLights(true)
    expect(store.getState().project.variants.A.lightsOff).toEqual([])
  })
})
