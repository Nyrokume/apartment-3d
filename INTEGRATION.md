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
