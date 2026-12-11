# Стили, рабочее место, ночной режим — подключение (для Front.end.master)

Ветка `feat/styles-workspace-night`. Стор, шапка, панели и Viewport3D не тронуты.

## Экспорт

| Файл | Что |
|---|---|
| `src/domain/styleId.ts` | `StyleId`, `STYLE_IDS`, `DEFAULT_STYLE` (контракт FEM, без изменений) |
| `src/domain/lightingMode.ts` | `LightingMode`, `DEFAULT_LIGHTING` (контракт FEM) |
| `src/domain/styles.ts` | `STYLE_PRESETS: Record<StyleId, StylePreset>` (отделка по комнатам, подмены материалов мебели, варианты моделей, `light.kelvin/ledKelvin/intensity`), `kelvinToHex` |
| `src/domain/lighting.ts` | `LightFixture`, `FixtureKind`, `getFixtures(variantId)`, `LIGHT_GROUP_LABEL`, `fixtureIdsInGroup`, `MAX_SHADOW_LIGHTS` |
| `src/engine/styles.ts` | `applyStyle(runtime, id: StyleId)` |
| `src/engine/lighting.ts` | `applyLighting(runtime, { mode, off })`, реэкспорт `getFixtures`, `LIGHT_GROUP_LABEL`, `fixtureIdsInGroup` |
| `src/scene/StyleLightingBridge.tsx` | Готовый компонент внутри `<Canvas>`: вызывает обе функции и монтирует bloom ночью |
| `src/scene/NightBloom.tsx` | UnrealBloom (EffectComposer), забирает рендер через `useFrame(…, 1)` |

`runtime = { scene, gl, camera, variantId, invalidate?, mobile? }`. Обе функции синхронные (возвращают `void`, `await` безопасен), идемпотентные, сцену не пересоздают:
- при первом вызове на `scene.onBeforeRender` ставится хук, который перед каждым кадром применяет текущий стиль и свет к новым и пересобранным объектам (PlanLayer / ItemsLayer пересобираются свободно);
- стиль меняет материалы мешей (исходники в `userData.__orig`) и видимость вариантов моделей (`userData.styleVariant`); правки пользователя (не «стоковая» отделка) не перекрашиваются;
- свет: светильники-предметы (люстры, лампы, торшер, монитор) управляются через их собственные источники; бра и LED-ленты — группа `__fixtures`, строится один раз на вариант (`RectAreaLight` для лент).
- Рендер **не зависит** от `view.light` / `view.lamps`: хук переписывает интенсивность ламп, солнце, небо, фон, экспозицию и сетку по аргументам `applyLighting`.
- Если `invalidate` не передан, после вызова сделайте `invalidate()` сами (frameloop="demand").

## Ожидаемый стор (ваш)

```ts
style: StyleId                 // DEFAULT_STYLE
setStyle(id: StyleId): void
lighting: LightingMode         // DEFAULT_LIGHTING
setLighting(m: LightingMode): void
lightsOff: ReadonlySet<string> // или string[] → new Set(...) мемоизированно; ключ — id светильника, свой набор на вариант
toggleLight(id: string): void
setGroup(variantId: string, group: string, on: boolean): void // через fixtureIdsInGroup
```

## Подключение во Viewport3D

```tsx
<StyleLightingBridge style={style} lighting={lighting} off={lightsOff} variantId={activeVariantId} bloom={!coarse && bloomOn} />
```
или вручную в `Scene`:
```ts
useEffect(() => { applyStyle({ scene, gl, camera, variantId, invalidate }, style) }, [style, variantId])
useEffect(() => { applyLighting({ scene, gl, camera, variantId, invalidate }, { mode: lighting, off }) }, [lighting, off, variantId])
```
Bloom на телефоне по умолчанию выключен. Тени — максимум 2 светильника на вариант, только десктоп, карта 512.

## Панель «Свет»

`getFixtures(variantId)` → `{ id, kind, group, label, room, position{x,y,z}, color, intensity, itemId?, length?, rotation?, facing?, castShadow? }`. Группы: `main` «Основной свет», `accent` «Бра, торшеры, ночники», `led` «LED-подсветка», `work` «Рабочее место». Можно группировать и по `room`.

## Каталог «Рабочее место»

В `catalog.json` 7 типов с `category: "workspace"`: ws_desk (140×70), ws_chair, ws_monitor (Модерн 27″, Хай-тек 34″ ultrawide), ws_pc, ws_lamp, ws_shelf, ws_keyboard. **Нужно от вас:** добавить `'workspace'` в `CatalogCategory` (`domain/types.ts`) и кнопку «Рабочее место» в `CatalogPanel`. Пока они видны во «Все».

## Данные

- A: рабочее место в «Кухне-столовой» у панорамного окна, стол у перегородки x=3.25 (центр 3.60; 6.30), сидя лицом на запад — окно слева. В комнате A стол 140×70 со стулом не проходит: проход к лоджии был бы около 0.46 м, свет падал бы справа. Старый стол комнаты A убран. Кресло и столик из зоны отдыха кухни убраны, торшер и растение переставлены. Стул i69 убран, i68 перенесён к торцу стола.
- B: рабочее место в «Спальне-гостиной» у западной стены (центр стола 0.35; 6.12), окно слева. Кровать укорочена до 2.0 м и сдвинута к y=4.45, южная тумба с ночником заменена бра.
- Новые материалы: fm:gloss_white, fm:black_metal, fm:glass_smoked, wl:gloss_white.

## Ключ сохранения

Документ изменился: предметы ws-* и перестановки в A/B. Чтобы старые сохранения не прятали рабочее место, поднимите `STORAGE_KEY` (`store/index.ts`, сейчас `v6.1`) или добавьте миграцию.


---

# Физика, прогулка, рендер, фото — подключение (ветка feat/physics-render-library)

Всё тяжёлое грузится лениво: Rapier (~2.3 МБ, wasm внутри) и three-gpu-pathtracer подключаются только через `import()`.
Ни `@/engine/physics`, ни `@/engine/photo/renderPhoto` нельзя импортировать статически.

## Компоненты и функции

| Что | Откуда | Пропсы / сигнатура |
|---|---|---|
| `PhysicsWorld` | `@/engine/physics` (lazy) | `{ enabled: boolean; variant: Variant; children }` — Rapier `<Physics>`: стены с проёмами, пол, потолок, предметы, внешний невидимый барьер; двери на шарнирах (revolute joint, лимиты по распашке). Пересобирается при изменении плана/мебели. |
| `WalkController` | `@/engine/physics` (lazy) | `{ enabled; variant; spawn?: {x, y, yaw?}; onExit?: () => void; touchControls?: boolean }` — капсула, глаза 1.65 м, WASD/стрелки, мышь, Shift — бег, Space — прыжок (без двойного, потолок гасит), E/клик — дверь перед собой. Esc или потеря pointer lock → `onExit`. На тач-устройствах — джойстик, обзор пальцем, кнопка «Прыжок». |
| `getSpawn(variantOrId)` | `@/engine/physics` | `{x, y, yaw}` — 0.8 м внутрь от входной двери. |
| `DoorAnimator` | `@/scene/DoorAnimator` | без пропсов. Ставить в сцену всегда: анимирует двери в режиме орбиты без физики. |
| `pickDoorId(obj)`, `toggleDoor(id, scene)` | `@/engine/doors` | клик по двери в орбите: `onClick={(e) => { const id = pickDoorId(e.object); if (id) { e.stopPropagation(); toggleDoor(id, scene) } }}`. Состояние дверей не сохраняется (`resetDoors()` при смене варианта по желанию). |
| `RenderPipeline` | `@/scene/RenderPipeline` | `{ quality: "low" \| "medium" \| "high" }` — sRGB, ACES/AgX + экспозиция, PMREM RoomEnvironment, мягкие тени солнца, N8AO, SMAA, bloom вечером/ночью. Пока он смонтирован, `NightBloom`/bloom в `StyleLightingBridge` не рендерятся (`pipelineState.active`), двойного bloom нет. Рекомендую грузить через `lazy()`: n8ao + composer ≈ +270 кБ к чанку Viewport3D. |
| `renderPhoto(runtime, opts)` | `@/engine/photo/renderPhoto` (lazy) | `({scene, gl, camera}, { width, height, samples, onProgress?(0..1), signal?: AbortSignal }) => Promise<Blob>` (PNG). Path tracing, модель не меняет, размер/pixelRatio/кадр восстанавливает. Без нужных возможностей WebGL2 (float-текстуры) — быстрый растровый fallback того же кадра. `canPathTrace(gl)` — проверить заранее. |

Качество: `low` — dpr 1, тень 1024, без AO/SMAA/bloom, на светильник один источник в комнате (остальные гасятся, яркость оставшихся ×1.7), RectAreaLight выключены. `medium` — dpr 1.5, 2048, AO половинного разрешения, SMAA, bloom. `high` — dpr 2, 4096, AO полный.

## Стор (ваш uiStore)

- `walk` = `mode === "walk"` (уже есть). В режиме walk не монтировать старый `WalkControls` и OrbitControls; `frameloop="always"`.
- `renderQuality: "low" | "medium" | "high"`, по умолчанию `coarse ? "low" : "medium"`; можно сохранять в localStorage. Тип — `RenderQuality` из `@/engine/renderQuality`.
- (опционально) `exposure: number` → `engineState.exposure` (множитель экспозиции, 1 = как сейчас).

```tsx
const Physics = lazy(() => import("@/engine/physics").then((m) => ({ default: ({ variant, onExit }: P) => (
  <m.PhysicsWorld enabled variant={variant}><m.WalkController enabled variant={variant} spawn={m.getSpawn(variant)} onExit={onExit} /></m.PhysicsWorld>) })))
const Pipeline = lazy(() => import("./RenderPipeline").then((m) => ({ default: m.RenderPipeline })))
// в Scene:
<DoorAnimator />
<Suspense fallback={null}><Pipeline quality={renderQuality} /></Suspense>
{mode === "walk" ? <Suspense fallback={null}><Physics variant={variant} onExit={() => setMode(prevMode)} /></Suspense> : <OrbitControls … />}
```
Pointer lock запрашивайте сами в обработчике кнопки «Прогулка» (`canvas.requestPointerLock()`), контроллер только слушает `pointerlockchange`.

## «Фото-рендер»

```ts
const ac = new AbortController()
const { renderPhoto } = await import("@/engine/photo/renderPhoto")
const blob = await renderPhoto({ scene, gl, camera } /* из useThree(); снаружи Canvas — сохраните их, как engine.capture */, { width: 1920, height: 1080, samples: 64, onProgress: setProgress, signal: ac.signal })
download(blob, "kvartira.png")  // «Отмена» → ac.abort(), промис отклоняется AbortError
```
Во время рендера покажите прогресс и заблокируйте управление; после — ничего восстанавливать не нужно.

## Обязательно

- **ItemsLayer**: при удалении/пересборке предмета вызывать `disposeItem(obj)` из `@/engine/furniture.js` вместо dispose только геометрии — иначе текут клонированные материалы экранов, ламп и плафонов.
- **Миграция демо**: `DEMO_REV = 3` (в `migrateDemo.ts` поменял только константу), `src/data/demo-migration.json` пересобран `scripts/make-demo-migration.mjs` от 80154e0. Сохранения rev 1 получат только патч 2→3.
- **Рабочее место** теперь в спальне-гостиной у окна в обоих вариантах. A: стол у восточной стены (окно справа) — у западной стены распашка двери на лоджию; B: стол у западной стены, окно слева.
- **Проверка логики расстановки**: `src/domain/layoutLogic.test.ts` — при перестановке мебели/светильников тест скажет, что именно нарушено.
