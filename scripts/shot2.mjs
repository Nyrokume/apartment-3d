import { createRequire } from "node:module"
const require = createRequire("/workspace/apartment-3d-tools/package.json")
const { chromium } = require("playwright")
const base = process.env.URL ?? "http://localhost:4392/apartment-3d/"
const out = "/workspace/apartment-3d-platform/screens/"
const pre = process.env.PREFIX ?? "demo"
const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] })
const errors = []
async function run(name, opts, steps) {
  const ctx = await b.newContext(opts)
  const p = await ctx.newPage()
  p.on("console", (m) => m.type() === "error" && errors.push(`${name}: ${m.text()}`))
  p.on("pageerror", (e) => errors.push(`${name} pageerror: ${e.message}`))
  const r = await p.goto(base, { waitUntil: "networkidle" })
  console.log(name, "status", r.status())
  await p.waitForTimeout(6000)
  await steps(p)
  await ctx.close()
}
await run("desktop", { viewport: { width: 1440, height: 900 } }, async (p) => {
  await p.getByRole("tab", { name: "B", exact: true }).click()
  await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}${pre}-desktop-3d-B.png` })
  await p.getByRole("radio", { name: "План" }).click()
  await p.waitForTimeout(800)
  await p.screenshot({ path: `${out}${pre}-desktop-plan-B.png` })
  await p.getByRole("tab", { name: "A", exact: true }).click()
  await p.waitForTimeout(800)
  await p.screenshot({ path: `${out}${pre}-desktop-plan-A.png` })
  await p.getByRole("radio", { name: "3D" }).click()
  await p.waitForTimeout(2500)
  await p.screenshot({ path: `${out}${pre}-desktop-3d-A.png` })
})
await run("phone", { viewport: { width: 393, height: 851 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, async (p) => {
  await p.screenshot({ path: `${out}${pre}-phone-3d.png` })
  await p.getByRole("button", { name: "Вид" }).click()
  await p.waitForTimeout(1200)
  await p.screenshot({ path: `${out}${pre}-phone-view.png` })
})
console.log("ERRORS", errors.length ? errors : "none")
await b.close()
