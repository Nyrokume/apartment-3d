import { beforeEach, describe, expect, it } from "vitest"
import { createDemoProject } from "@/data"
import { createProjectStore } from "./projectStore"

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
