// Строит src/data/demo-migration-<rev>.json: разница предметов демо-квартиры между ревизией <старый-ref> и рабочим деревом (шаг rev − 1 → rev).
// Запуск: node scripts/make-demo-migration.mjs <старый-ref>   (новая ревизия — рабочее дерево)
// Миграция нужна, чтобы старые сохранения получили рабочее место и перестановки, не теряя правок пользователя.
import { execFileSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"

const [oldRef] = process.argv.slice(2)
if (!oldRef) throw new Error("usage: make-demo-migration.mjs <old-ref>")
const loadOld = (v) => JSON.parse(execFileSync("git", ["show", oldRef + ":src/data/apartment-" + v + ".json"], { encoding: "utf8" }))
const loadNew = (v) => JSON.parse(readFileSync("src/data/apartment-" + v + ".json", "utf8"))
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)

const out = { rev: 3 }
for (const v of ["a", "b"]) {
  const o = loadOld(v).items
  const n = loadNew(v).items
  const m = { add: {}, remove: {}, change: {} }
  for (const id of Object.keys(n)) if (!o[id]) m.add[id] = n[id]
  for (const id of Object.keys(o)) if (!n[id]) m.remove[id] = o[id]
  for (const id of Object.keys(o)) {
    if (!n[id] || eq(o[id], n[id])) continue
    const was = {}, now = {}
    for (const k of new Set([...Object.keys(o[id]), ...Object.keys(n[id])])) {
      if (!eq(o[id][k], n[id][k])) {
        was[k] = o[id][k] ?? null
        now[k] = n[id][k] ?? null
      }
    }
    m.change[id] = { was, now }
  }
  out[v.toUpperCase()] = m
}
writeFileSync("src/data/demo-migration-" + out.rev + ".json", JSON.stringify(out, null, 1) + "\n")
console.log("A:", Object.keys(out.A.add).length, "+", Object.keys(out.A.remove).length, "-", Object.keys(out.A.change).length, "~;", "B:", Object.keys(out.B.add).length, "+", Object.keys(out.B.remove).length, "-", Object.keys(out.B.change).length, "~")
