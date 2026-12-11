import { describe, expect, it } from "vitest"
import { getDoorAngle, getDoorTarget, setDoorAngle, setDoorScope, tickDoors, toggleDoor } from "./doors"

const swing = () => { for (let i = 0; i < 60; i++) tickDoors(0.05) }

describe("двери: состояние и анимация", () => {
  it("клик во время закрытия снова открывает дверь", () => {
    setDoorScope("T1")
    setDoorAngle("d1", Math.PI / 2)
    expect(toggleDoor("d1")).toBe(false)
    tickDoors(0.1)
    expect(getDoorAngle("d1")!).toBeLessThan(Math.PI / 2)
    expect(toggleDoor("d1")).toBe(true)
    swing()
    expect(getDoorAngle("d1")).toBeCloseTo(Math.PI / 2)
  })
  it("полный ход занимает около полусекунды и без рывков", () => {
    setDoorScope("T2")
    setDoorAngle("d1", 0)
    toggleDoor("d1")
    let t = 0, prev = 0
    while (tickDoors(1 / 60) && t < 3) { t += 1 / 60; expect(getDoorAngle("d1")!).toBeGreaterThanOrEqual(prev); prev = getDoorAngle("d1")! }
    expect(t).toBeGreaterThan(0.4)
    expect(t).toBeLessThan(0.7)
  })
  it("у вариантов состояния раздельные", () => {
    setDoorScope("A")
    setDoorAngle("x", 1)
    setDoorScope("B")
    expect(getDoorAngle("x")).toBeUndefined()
    setDoorScope("A")
    expect(getDoorAngle("x")).toBe(1)
    expect(getDoorTarget("x")).toBe(1)
  })
})
