import step2 from '@/data/demo-migration-2.json'
import step3 from '@/data/demo-migration-3.json'
import step4 from '@/data/demo-migration-4.json'
import step5 from '@/data/demo-migration-5.json'
import step6 from '@/data/demo-migration-6.json'
import apartmentA from '@/data/apartment-a.json'
import apartmentB from '@/data/apartment-b.json'
import type { Item, Plan, Project } from './types'

/** Ревизия данных демо-квартиры. 1 — до рабочего места, 2 — с рабочим местом, 3 — рабочее место в спальне-гостиной у окна в A и B,
 * 4 — реальные стояки: кухня в нише за стеклянной перегородкой, гостиная, рабочее место на лоджии, французские двери, санузел,
 * 5 — проходимость: дверь кладовой A открывается внутрь кладовой, диван A и журнальный столик B отодвинуты от проходов, торшер B не перекрывает проход,
 * 6 — крупноформатная плитка в санузлах A и B. */
export const DEMO_REV = 6

type Patch = {
  add: Record<string, Item>
  remove: Record<string, Item>
  change: Record<string, { was: Record<string, unknown>; now: Record<string, unknown> }>
  /** План до шага: если сохранённый план совпадает с ним (стены не правили), он заменяется текущим планом демо. */
  planWasHash?: string
}
type Step = { rev: number } & Record<string, Patch | number>

/** Шаги по порядку: каждый переводит сохранение из ревизии rev − 1 в rev. Новый шаг — новый файл (scripts/make-demo-migration.mjs). */
export const DEMO_STEPS: readonly Step[] = [step2 as unknown as Step, step3 as unknown as Step, step4 as unknown as Step, step5 as unknown as Step, step6 as unknown as Step]

const CURRENT_PLANS: Record<string, Plan> = { A: apartmentA.plan as unknown as Plan, B: apartmentB.plan as unknown as Plan }

const canon = (x: unknown): string =>
  Array.isArray(x)
    ? '[' + x.map(canon).join(',') + ']'
    : x && typeof x === 'object'
      ? '{' + Object.keys(x).sort().filter((k) => (x as Record<string, unknown>)[k] !== undefined).map((k) => JSON.stringify(k) + ':' + canon((x as Record<string, unknown>)[k])).join(',') + '}'
      : JSON.stringify(x)
/** Канонический хеш плана (как в scripts/make-demo-migration.mjs). */
export function planHash(p: unknown): string {
  const s = canon(p)
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0
  return h.toString(36) + ':' + s.length
}

const eq = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

function applyStep(p: Project, step: Step): Project {
  const variants = { ...p.variants }
  for (const [vid, v] of Object.entries(p.variants)) {
    const patch = step[vid]
    if (!patch || typeof patch === 'number') continue
    const items: Record<string, Item> = { ...v.items }
    for (const [id, was] of Object.entries(patch.remove)) {
      if (items[id] && eq(items[id], was)) delete items[id]
    }
    for (const [id, ch] of Object.entries(patch.change)) {
      const cur = items[id]
      if (!cur) continue
      const next = { ...cur } as Record<string, unknown>
      for (const [k, now] of Object.entries(ch.now)) {
        if (eq(cur[k as keyof Item], ch.was[k])) {
          if (now == null) delete next[k]
          else next[k] = now
        }
      }
      items[id] = next as unknown as Item
    }
    for (const [id, it] of Object.entries(patch.add)) {
      if (!items[id]) items[id] = it
    }
    const plan = patch.planWasHash && CURRENT_PLANS[vid] && planHash(v.plan) === patch.planWasHash ? structuredClone(CURRENT_PLANS[vid]) : v.plan
    variants[vid] = { ...v, plan, items }
  }
  return { ...p, variants, demoRev: step.rev }
}

/**
 * Старое сохранение демо-квартиры → текущие данные, по шагам 1→2→3, трёхсторонним слиянием по предметам:
 *  - новые предметы добавляются, если их ещё нет;
 *  - убранные предметы удаляются, только если пользователь их не менял;
 *  - у переставленных предметов новое значение поля берётся, только если пользователь это поле не менял.
 * Остальное (стены, комнаты, всё, что добавил или двигал пользователь) не трогается.
 * Только для проекта с id «demo» и ревизией ниже DEMO_REV.
 */
export function migrateDemo(p: Project): Project {
  if (p.id !== 'demo' || (p.demoRev ?? 1) >= DEMO_REV) return p
  let cur = p
  for (const step of DEMO_STEPS) if ((cur.demoRev ?? 1) < step.rev) cur = applyStep(cur, step)
  return cur
}
