// Данные планировки: всё редактируется здесь или через экспорт/импорт JSON.
// Система координат плана: x — на восток от внутренней грани западной стены, y — на юг от внутренней грани северной (метры).
// В 3D: x → X, y → Z, высота → Y. Поворот предметов: 0° — лицевой стороной на юг (+y),
// 90° — на восток, 180° — на север, -90° — на запад.
// Проёмы: offset — от начала стены (точка a), hinge 'start'|'end' — петли у начала/конца проёма,
// swing ±1 — сторона открывания относительно нормали стены n = (-uy, ux) (для стены a→b вдоль +x нормаль смотрит на юг).

export const CEILING = 2.7;

export const DEFAULT_PLAN = {
  ceiling: CEILING,
  walls: [
    // --- наружные стены 0,3 м (оси на 0,15 м снаружи внутренних граней) ---
    { id: 'w-north', a: [-0.3, -0.15], b: [6.45, -0.15], t: 0.3, ext: true,
      openings: [{ type: 'entrance', offset: 3.35, width: 1.1, height: 2.1, sill: 0, hinge: 'start', swing: -1, open: 90 }] }, // x 3,05–4,15, петли у западного откоса, наружу
    { id: 'w-west', a: [-0.15, -0.3], b: [-0.15, 7.4], t: 0.3, ext: true, openings: [] },
    { id: 'w-east', a: [6.3, -0.3], b: [6.3, 7.4], t: 0.3, ext: true, openings: [] },
    { id: 'w-south', a: [-0.3, 7.25], b: [6.45, 7.25], t: 0.3, ext: true,
      openings: [
        { type: 'window', offset: 0.4, width: 2.95, height: 2.2, sill: 0.3 },     // остекление лоджии, x 0,1–3,05
        { type: 'window', offset: 3.7, width: 2.6, height: 2.55, sill: 0 }] },    // панорамное окно комнаты, x 3,4–6,0 (простенок x 3,05–3,4)
    // --- перегородки 0,1 м (оси на линиях плана) ---
    { id: 'w-storage-east', a: [2.0, 0], b: [2.0, 2.05], t: 0.1,                    // гардеробная | прихожая, ниже y 1,47 — кухня | прихожая (глухо)
      openings: [{ type: 'door', offset: 0.5, width: 0.95, height: 2.05, sill: 0, hinge: 'end', swing: -1, open: 90 }] }, // y 0,5–1,45, петли у ЮВ угла, в прихожую
    { id: 'w-storage-south', a: [0, 1.47], b: [2.0, 1.47], t: 0.1, openings: [] },
    { id: 'w-kitchen-north', a: [2.0, 2.05], b: [3.2, 2.05], t: 0.1,
      openings: [{ type: 'door', offset: 0.2, width: 0.95, height: 2.05, sill: 0, hinge: 'end', swing: 1, open: 90 }] },   // x 2,2–3,15, петли у перегородки, в кухню
    { id: 'w-living-north', a: [3.2, 2.05], b: [4.4, 2.05], t: 0.1,
      openings: [{ type: 'door', offset: 0.05, width: 0.9, height: 2.05, sill: 0, hinge: 'start', swing: 1, open: 90 }] }, // x 3,25–4,15, петли у перегородки, в комнату
    { id: 'w-kitchen-east', a: [3.2, 2.05], b: [3.2, 7.25], t: 0.1, openings: [] },  // кухня | комната, она же восточная стена лоджии
    { id: 'w-kitchen-loggia', a: [0, 5.9], b: [3.2, 5.9], t: 0.1,
      openings: [
        { type: 'door', offset: 0.2, width: 0.8, height: 2.1, sill: 0, hinge: 'start', swing: 1, open: 90, glass: true },
        { type: 'window', offset: 1.3, width: 1.5, height: 1.4, sill: 0.9 }] },
    { id: 'w-bath-west', a: [4.4, 0], b: [4.4, 2.45], t: 0.1,
      openings: [{ type: 'door', offset: 0.35, width: 0.85, height: 2.05, sill: 0, hinge: 'start', swing: 1, open: 90 }] }, // y 0,35–1,2, петли сверху, в прихожую
    { id: 'w-bath-south', a: [4.4, 2.4], b: [6.3, 2.4], t: 0.1, openings: [] },
  ],
  rooms: [
    { id: 'storage', planArea: 3.04, name: 'Гардеробная', poly: [[0, 0], [2.0, 0], [2.0, 1.47], [0, 1.47]], floor: 'oak_light', wall: 'paint_white' },
    { id: 'hall', planArea: 4.60, name: 'Прихожая', poly: [[2.0, 0], [4.4, 0], [4.4, 2.05], [2.0, 2.05]], exclude: [[2.0, 0, 0.7, 0.3]], floor: 'tile_stone', wall: 'paint_greige' },
    { id: 'bath', planArea: 4.19, name: 'Санузел', poly: [[4.4, 0], [6.15, 0], [6.15, 2.4], [4.4, 2.4]], floor: 'tile_terrazzo', wall: 'tile_white' },
    { id: 'kitchen', planArea: 12.27, name: 'Кухня-столовая', poly: [[0, 1.47], [2.0, 1.47], [2.0, 2.05], [3.15, 2.05], [3.15, 5.9], [0, 5.9]], floor: 'oak_light', wall: 'paint_warm' },
    { id: 'loggia', planArea: 3.69, name: 'Лоджия', poly: [[0, 5.9], [3.15, 5.9], [3.15, 7.1], [0, 7.1]], floor: 'tile_stone', wall: 'paint_white' },
    { id: 'living', planArea: 14.06, name: 'Комната', poly: [[3.25, 2.05], [4.4, 2.05], [4.4, 2.4], [6.15, 2.4], [6.15, 7.1], [3.25, 7.1]], floor: 'herringbone_oak', wall: 'paint_warm' },
  ],
  faces: {},
  extras: [
    { type: 'shaft', x: 2.375, y: 0.15, w: 0.65, d: 0.3, h: 2.7, elev: 0 },          // вентшахта x 2,0–2,7, y 0–0,3
    { type: 'ac_basket', x: 0.0, y: 7.65, w: 0.7, d: 0.5, h: 0.6, elev: 0.95 },      // кондиционер у лоджии
    { type: 'ac_basket', x: 6.2, y: 7.65, w: 0.5, d: 0.5, h: 0.6, elev: 0.95 },      // кондиционер у комнаты
  ],
};

// Пресет «Модерн»: светлый дуб, тёплые нейтральные, матовый чёрный.
export const PRESET_MODERN = [
  // Кухня: линейный гарнитур по западной стене: мойка (y≈1,85) → варка (y≈2,8) → холодильник (y≈4,0)
  { type: 'k_sink', x: 0.3, y: 1.85, rot: 90, w: 0.6 },
  { type: 'k_base', x: 0.3, y: 2.325, rot: 90, w: 0.35 },
  { type: 'k_hob', x: 0.3, y: 2.8, rot: 90, w: 0.6 },
  { type: 'k_base', x: 0.3, y: 3.4, rot: 90, w: 0.6 },
  { type: 'k_tall', x: 0.31, y: 4.0, rot: 90 },
  { type: 'k_base', x: 0.3, y: 4.65, rot: 90, w: 0.7 },
  { type: 'k_base', x: 0.3, y: 5.425, rot: 90, w: 0.85 },
  { type: 'k_wall', x: 0.175, y: 1.85, rot: 90, w: 0.6 },
  { type: 'k_hood', x: 0.225, y: 2.8, rot: 90 },
  { type: 'k_wall', x: 0.175, y: 3.4, rot: 90, w: 0.6 },
  { type: 'k_wall', x: 0.175, y: 5.1, rot: 90, w: 1.5 },
  { type: 'dining_table', x: 1.95, y: 4.4, rot: 0 },
  { type: 'chair', x: 1.67, y: 3.75, rot: 0 },
  { type: 'chair', x: 2.23, y: 3.75, rot: 0 },
  { type: 'chair', x: 1.67, y: 5.05, rot: 180 },
  { type: 'chair', x: 2.23, y: 5.05, rot: 180 },
  { type: 'pendant_linear', x: 1.95, y: 4.4, rot: 0 },
  { type: 'plant_small', x: 0.3, y: 5.425, rot: 0, elev: 0.9 },
  { type: 'ceiling_lamp', x: 1.0, y: 1.8, rot: 0 },
  { type: 'ceiling_lamp', x: 1.6, y: 3.0, rot: 0 },
  // Лоджия
  { type: 'shelf_low', x: 2.6, y: 6.1, rot: 0, w: 0.9 },
  { type: 'lounge_chair', x: 1.6, y: 6.6, rot: 10 },
  { type: 'side_table', x: 2.4, y: 6.6, rot: 0 },
  { type: 'plant', x: 2.85, y: 6.9, rot: 0, w: 0.4, d: 0.4, h: 1.2 },
  // Гардеробная
  { type: 'shelf_rack', x: 1.0, y: 0.225, rot: 0, w: 1.9 },
  { type: 'shelf_rack', x: 0.2, y: 0.9, rot: 90, w: 0.9, d: 0.4 },
  { type: 'ceiling_lamp', x: 1.0, y: 0.95, rot: 0 },
  // Прихожая: всё вне секторов дверей (гардеробная, санузел, кухня, комната) и входа
  { type: 'bench', x: 2.2, y: 1.75, rot: 90, w: 0.5, d: 0.3 },
  { type: 'coat_rack', x: 2.075, y: 1.75, rot: 90, w: 0.5 },
  { type: 'mirror', x: 2.375, y: 0.315, rot: 0, w: 0.5, h: 1.2, elev: 0.6 },
  { type: 'wardrobe', x: 4.175, y: 1.6, rot: -90, w: 0.7, d: 0.35 },
  { type: 'rug', x: 3.2, y: 1.2, rot: 0, w: 1.0, d: 0.65, mats: { main: 'fabric_graphite' } },
  { type: 'ceiling_lamp', x: 3.1, y: 0.8, rot: 0 },
  { type: 'ceiling_lamp', x: 3.4, y: 1.7, rot: 0 },
  // Санузел: стиральная машина в СВ углу, раковина и унитаз на восточной стене, ванна вдоль южной
  { type: 'washer', x: 5.875, y: 0.3, rot: -90 },
  { type: 'vanity', x: 5.92, y: 0.88, rot: -90 },
  { type: 'mirror', x: 6.135, y: 0.88, rot: -90, w: 0.6, h: 0.8, elev: 1.1 },
  { type: 'toilet', x: 5.85, y: 1.39, rot: -90 },
  { type: 'bathtub', x: 5.3, y: 1.99, rot: 0 },
  { type: 'towel_rail', x: 5.0, y: 0.03, rot: 0 },
  { type: 'rug', x: 5.0, y: 1.3, rot: 0, w: 0.7, d: 0.45, mats: { main: 'linen' } },
  { type: 'ceiling_lamp', x: 5.2, y: 1.0, rot: 0 },
  // Комната: проход вдоль западной стены, кровать изголовьем к восточной стене,
  // шкаф на востоке, рабочее место и кресло у панорамного окна, ТВ на западной стене
  { type: 'bed', x: 5.1, y: 3.75, rot: -90 },
  { type: 'nightstand', x: 5.9, y: 2.72, rot: -90 },
  { type: 'nightstand', x: 5.9, y: 4.78, rot: -90 },
  { type: 'table_lamp', x: 5.9, y: 2.72, rot: 0, elev: 0.5 },
  { type: 'table_lamp', x: 5.9, y: 4.78, rot: 0, elev: 0.5 },
  { type: 'art', x: 6.13, y: 3.75, rot: -90 },
  { type: 'tv', x: 3.275, y: 3.9, rot: 90, elev: 1.0 },
  { type: 'wardrobe', x: 5.85, y: 5.7, rot: -90, w: 1.4, d: 0.6 },
  { type: 'plant', x: 3.5, y: 4.9, rot: 0, w: 0.4, d: 0.4, h: 1.1 },
  { type: 'desk', x: 3.55, y: 6.3, rot: 90 },
  { type: 'office_chair', x: 4.2, y: 6.3, rot: -90 },
  { type: 'table_lamp', x: 3.55, y: 6.7, rot: 0, elev: 0.75 },
  { type: 'rug', x: 4.95, y: 6.4, rot: 0, w: 1.8, d: 1.4 },
  { type: 'armchair', x: 5.0, y: 6.55, rot: 180 },
  { type: 'side_table', x: 5.75, y: 6.8, rot: 0 },
  { type: 'floor_lamp', x: 4.4, y: 6.9, rot: 0 },
  { type: 'radiator', x: 4.7, y: 7.06, rot: 180, w: 1.0 },
  { type: 'curtain', x: 4.7, y: 7.07, rot: 180, w: 2.6 },
  { type: 'ceiling_lamp', x: 4.6, y: 3.7, rot: 0 },
  { type: 'ceiling_lamp', x: 4.6, y: 6.0, rot: 0 },
];

export const PRESETS = {
  modern: { name: 'Модерн', items: PRESET_MODERN,
    finishes: {
      kitchen: ['oak_light', 'paint_warm'], loggia: ['tile_stone', 'paint_white'], storage: ['oak_light', 'paint_white'],
      hall: ['tile_stone', 'paint_greige'], bath: ['tile_terrazzo', 'tile_white'], living: ['herringbone_oak', 'paint_warm'] },
    // акцентная стена за изголовьем кровати — дубовые рейки
    faces: { 'w-east|1|living': { pattern: 'slats', color: '#c39a68', color2: '#2e2823', scale: 1, rot: 0, skirting: { h: 0 } } } },
  empty: { name: 'Пусто', items: [],
    finishes: {
      kitchen: ['concrete', 'paint_white'], loggia: ['concrete', 'paint_white'], storage: ['concrete', 'paint_white'],
      hall: ['concrete', 'paint_white'], bath: ['concrete', 'paint_white'], living: ['concrete', 'paint_white'] },
    faces: {} },
};

// ---------- отделка ----------
export const FLOOR_PATTERNS = [
  ['planks', 'Доска'], ['herringbone', 'Ёлочка'], ['chevron', 'Шеврон'], ['tile', 'Плитка'],
  ['terrazzo', 'Терраццо'], ['microcement', 'Микроцемент'], ['image', 'Своё изображение'],
];
export const WALL_PATTERNS = [
  ['paint', 'Краска'], ['stripes', 'Обои: полосы'], ['geometric', 'Обои: геометрия'], ['herringbone', 'Обои: ёлочка'],
  ['plaster', 'Штукатурка / микроцемент'], ['linen', 'Обои: лён'], ['brick', 'Кирпич'], ['slats', 'Деревянные рейки'],
  ['panels3d', '3D-панели'], ['tile', 'Плитка'], ['image', 'Своё изображение'],
];
export const TILE_SIZES = [[0.3, 0.3], [0.3, 0.6], [0.6, 0.6], [0.6, 1.2], [1.2, 1.2], [0.1, 0.3]];
export const MODERN_COLORS = ['#f1efea', '#ece4d8', '#d6cdc0', '#bfb3a3', '#9d9183', '#b8c0ad', '#8f9e8a', '#a7b7bd', '#5d6b73', '#b86b4b', '#c39a68', '#4b4c4e', '#2b2b2d'];

export const DEF_FLOOR = { pattern: 'planks', color: '#cfa978', color2: '#6b5a48', scale: 1, rot: 0, tile: [0.6, 0.6], image: null };
export const DEF_WALL = { pattern: 'paint', color: '#ece4d8', color2: '#cfc6b8', scale: 1, rot: 0, tile: [0.3, 0.6], image: null,
  skirting: { h: 0.07, color: '#f1efea' }, wainscot: { h: 0, color: '#d6cdc0' } };

export const FLOOR_PRESETS = {
  oak_light: { name: 'Дуб светлый', spec: { pattern: 'planks', color: '#cfa978' } },
  oak: { name: 'Дуб натуральный', spec: { pattern: 'planks', color: '#b98a5c' } },
  walnut: { name: 'Орех', spec: { pattern: 'planks', color: '#6e4b33' } },
  herringbone_oak: { name: 'Ёлочка дуб', spec: { pattern: 'herringbone', color: '#c9a273', color2: '#7a6044' } },
  chevron_oak: { name: 'Шеврон дуб', spec: { pattern: 'chevron', color: '#c49c6c', color2: '#7a6044' } },
  concrete: { name: 'Микроцемент', spec: { pattern: 'microcement', color: '#b4b0aa', color2: '#9a958e' } },
  tile_stone: { name: 'Керамогранит 60×60', spec: { pattern: 'tile', color: '#cfc9c0', color2: '#9d968c', tile: [0.6, 0.6] } },
  tile_large: { name: 'Керамогранит 60×120', spec: { pattern: 'tile', color: '#d9d3ca', color2: '#a49d93', tile: [0.6, 1.2] } },
  tile_terrazzo: { name: 'Терраццо', spec: { pattern: 'terrazzo', color: '#e3ddd4', color2: '#9a9087' } },
  tile_dark: { name: 'Плитка графит', spec: { pattern: 'tile', color: '#4a4a4c', color2: '#2b2b2d', tile: [0.6, 0.6] } },
};
export const WALL_PRESETS = {
  paint_white: { name: 'Белая краска', spec: { pattern: 'paint', color: '#f1efea' } },
  paint_warm: { name: 'Тёплый белый', spec: { pattern: 'paint', color: '#ece4d8' } },
  paint_greige: { name: 'Грейдж', spec: { pattern: 'paint', color: '#d6cdc0' } },
  paint_sage: { name: 'Шалфей', spec: { pattern: 'paint', color: '#b8c0ad' } },
  paint_graphite: { name: 'Графит', spec: { pattern: 'paint', color: '#4b4c4e' } },
  concrete: { name: 'Микроцемент', spec: { pattern: 'plaster', color: '#bdb9b2', color2: '#a6a199' } },
  tile_white: { name: 'Плитка белая 30×60', spec: { pattern: 'tile', color: '#f2f0ec', color2: '#c9c4bc', tile: [0.3, 0.6], skirting: { h: 0 } } },
  slats_oak: { name: 'Рейки дуб', spec: { pattern: 'slats', color: '#c39a68', color2: '#2e2823' } },
  brick_white: { name: 'Кирпич белёный', spec: { pattern: 'brick', color: '#e9e4dc', color2: '#cfc8bd' } },
};
export const ACCENTS = [
  { name: 'Графит', spec: { pattern: 'paint', color: '#4b4c4e' } },
  { name: 'Шалфей', spec: { pattern: 'paint', color: '#9fae97' } },
  { name: 'Терракота', spec: { pattern: 'paint', color: '#b86b4b' } },
  { name: 'Рейки дуб', spec: { pattern: 'slats', color: '#c39a68', color2: '#2e2823' } },
  { name: '3D-панели', spec: { pattern: 'panels3d', color: '#e7e1d7', color2: '#bdb4a6' } },
  { name: 'Геометрия', spec: { pattern: 'geometric', color: '#e9e2d6', color2: '#b86b4b' } },
];

export function normFloor(s) {
  if (typeof s === 'string' || !s) s = (FLOOR_PRESETS[s] || FLOOR_PRESETS.oak_light).spec;
  return { ...DEF_FLOOR, ...s, tile: [...(s.tile || DEF_FLOOR.tile)] };
}
export function normWall(s) {
  if (typeof s === 'string' || !s) s = (WALL_PRESETS[s] || WALL_PRESETS.paint_white).spec;
  return { ...DEF_WALL, ...s, tile: [...(s.tile || DEF_WALL.tile)],
    skirting: { ...DEF_WALL.skirting, ...(s.skirting || {}) }, wainscot: { ...DEF_WALL.wainscot, ...(s.wainscot || {}) } };
}

// =====================================================================================
// Вариант B — вторая планировка (42,07 м² по плану). Та же система координат:
// x — на восток вдоль «верхней» (СВ на чертеже) стены от внутренней грани левой стены,
// y — на юг вдоль левой стены к фасаду. Чертёж повёрнут ~40°, здесь он выпрямлен.
// Интерпретация: 4,30 — совмещённый санузел, 4,27 — прихожая, 13,67 — кухня-гостиная,
// 16,14 — спальня-гостиная с выходом на лоджию, 3,69 — лоджия.
// Внутренний габарит 6,30 × 6,89 м (левая стена 2500 + 4390 = 6890 мм).
// =====================================================================================
export const PLAN_B = {
  ceiling: CEILING,
  walls: [
    { id: 'w-north', a: [-0.3, -0.15], b: [6.6, -0.15], t: 0.3, ext: true,
      openings: [{ type: 'entrance', offset: 2.3, width: 1.0, height: 2.1, sill: 0, hinge: 'start', swing: -1, open: 90 }] }, // вход x 2,0–3,0, наружу
    { id: 'w-west', a: [-0.15, -0.3], b: [-0.15, 7.19], t: 0.3, ext: true, openings: [] },
    { id: 'w-east', a: [6.45, -0.3], b: [6.45, 7.19], t: 0.3, ext: true, openings: [] },
    { id: 'w-south', a: [-0.3, 7.04], b: [6.6, 7.04], t: 0.3, ext: true,
      openings: [
        { type: 'window', offset: 0.75, width: 2.4, height: 1.75, sill: 0.75 },   // окно кухни-гостиной x 0,45–2,85
        { type: 'window', offset: 3.65, width: 2.9, height: 1.5, sill: 0.9 }] },  // остекление лоджии x 3,35–6,25
    // санузел | прихожая: дверь y 1,6–2,3, петли у южного края, внутрь санузла
    { id: 'w-bath-east', a: [1.805, 0], b: [1.805, 2.5], t: 0.1,
      openings: [{ type: 'door', offset: 1.6, width: 0.7, height: 2.05, sill: 0, hinge: 'end', swing: 1, open: 90 }] },
    // санузел и прихожая | кухня-гостиная: дверь x 2,25–3,1, петли у перегородки, в кухню-гостиную
    { id: 'w-kitchen-north', a: [0, 2.5], b: [3.2, 2.5], t: 0.1,
      openings: [{ type: 'door', offset: 2.25, width: 0.85, height: 2.05, sill: 0, hinge: 'end', swing: 1, open: 90 }] },
    // прихожая | комната (y 1,72–2,5) и кухня-гостиная | комната/лоджия (до фасада): дверь y 1,77–2,49, петли сверху, в комнату
    { id: 'w-partition', a: [3.2, 1.72], b: [3.2, 7.04], t: 0.1,
      openings: [{ type: 'door', offset: 0.05, width: 0.72, height: 2.05, sill: 0, hinge: 'start', swing: -1, open: 90 }] },
    { id: 'w-hall-bay-south', a: [3.15, 1.72], b: [3.93, 1.72], t: 0.1, openings: [] },   // ниша прихожей у шахты
    { id: 'w-hall-bay-east', a: [3.88, 0], b: [3.88, 1.77], t: 0.1, openings: [] },
    // комната | лоджия: стеклянная дверь у левого края + окно
    { id: 'w-loggia', a: [3.2, 5.62], b: [6.45, 5.62], t: 0.1,
      openings: [
        { type: 'door', offset: 0.2, width: 0.8, height: 2.1, sill: 0, hinge: 'start', swing: 1, open: 90, glass: true },
        { type: 'window', offset: 1.2, width: 1.85, height: 1.5, sill: 0.8 }] },
  ],
  rooms: [
    { id: 'bath', name: 'Санузел совм.', planArea: 4.30, poly: [[0, 0], [1.755, 0], [1.755, 2.45], [0, 2.45]], floor: 'tile_terrazzo', wall: 'tile_white' },
    { id: 'hall', name: 'Прихожая', planArea: 4.27, poly: [[1.855, 0], [3.83, 0], [3.83, 1.67], [3.15, 1.67], [3.15, 2.45], [1.855, 2.45]],
      exclude: [[3.33, 0, 0.5, 0.3]], floor: 'tile_stone', wall: 'paint_greige' },
    { id: 'kitchen', name: 'Кухня-гостиная', planArea: 13.67, poly: [[0, 2.55], [3.15, 2.55], [3.15, 6.89], [0, 6.89]], floor: 'oak_light', wall: 'paint_warm' },
    { id: 'living', name: 'Спальня-гостиная', planArea: 16.14, poly: [[3.93, 0], [6.3, 0], [6.3, 5.57], [3.25, 5.57], [3.25, 1.77], [3.93, 1.77]],
      floor: 'herringbone_oak', wall: 'paint_warm', label: [4.75, 3.2] },
    { id: 'loggia', name: 'Лоджия', planArea: 3.69, poly: [[3.25, 5.67], [6.3, 5.67], [6.3, 6.89], [3.25, 6.89]], floor: 'tile_stone', wall: 'paint_white' },
  ],
  faces: {},
  extras: [
    { type: 'shaft', x: 3.58, y: 0.15, w: 0.5, d: 0.3, h: 2.7, elev: 0 },
    { type: 'ac_basket', x: 0.2, y: 7.45, w: 0.7, d: 0.5, h: 0.6, elev: 0.95 },
    { type: 'ac_basket', x: 6.2, y: 7.45, w: 0.5, d: 0.5, h: 0.6, elev: 0.95 },
  ],
};

export const PRESET_MODERN_B = [
  // Кухня-гостиная 13,67: линейный гарнитур по западной стене, обеденная зона, диван у перегородки
  { type: 'k_tall', x: 0.31, y: 2.87, rot: 90 },
  { type: 'k_base', x: 0.3, y: 3.47, rot: 90, w: 0.6 },
  { type: 'k_hob', x: 0.3, y: 4.07, rot: 90, w: 0.6 },
  { type: 'k_base', x: 0.3, y: 4.62, rot: 90, w: 0.5 },
  { type: 'k_sink', x: 0.3, y: 5.22, rot: 90, w: 0.7 },
  { type: 'k_base', x: 0.3, y: 5.82, rot: 90, w: 0.5 },
  { type: 'k_wall', x: 0.175, y: 3.47, rot: 90, w: 0.6 },
  { type: 'k_hood', x: 0.225, y: 4.07, rot: 90 },
  { type: 'k_wall', x: 0.175, y: 4.97, rot: 90, w: 1.2 },
  { type: 'plant_small', x: 0.3, y: 5.9, rot: 0, elev: 0.9 },
  { type: 'dining_table', x: 1.6, y: 4.6, rot: 0 },
  { type: 'chair', x: 1.35, y: 3.92, rot: 0 },
  { type: 'chair', x: 1.85, y: 3.92, rot: 0 },
  { type: 'chair', x: 1.35, y: 5.28, rot: 180 },
  { type: 'chair', x: 1.85, y: 5.28, rot: 180 },
  { type: 'pendant_linear', x: 1.6, y: 4.6, rot: 0 },
  { type: 'sofa', x: 2.7, y: 5.1, rot: -90, mats: { main: 'fabric_sage' } },
  { type: 'side_table', x: 2.85, y: 6.45, rot: 0 },
  { type: 'radiator', x: 1.65, y: 6.85, rot: 180, w: 1.2 },
  { type: 'curtain', x: 1.65, y: 6.87, rot: 180, w: 2.5 },
  { type: 'ceiling_lamp', x: 1.6, y: 3.2, rot: 0 },
  { type: 'ceiling_lamp', x: 2.3, y: 6.0, rot: 0 },
  // Совмещённый санузел 4,30
  { type: 'bathtub', x: 0.875, y: 0.36, rot: 0 },
  { type: 'toilet', x: 0.3, y: 1.15, rot: 90 },
  { type: 'vanity', x: 0.23, y: 1.75, rot: 90 },
  { type: 'mirror', x: 0.015, y: 1.75, rot: 90, w: 0.5, h: 0.8, elev: 1.0 },
  { type: 'washer', x: 0.75, y: 2.17, rot: 180 },
  { type: 'towel_rail', x: 1.73, y: 0.95, rot: -90, elev: 0.9 },
  { type: 'ceiling_lamp', x: 0.9, y: 1.2, rot: 0 },
  // Прихожая 4,27: шкаф в нише у шахты, банкетка, вешалка, зеркало
  { type: 'wardrobe', x: 3.555, y: 0.95, rot: -90, w: 1.3, d: 0.55 },
  { type: 'bench', x: 2.03, y: 0.9, rot: 90, w: 0.7, d: 0.35 },
  { type: 'coat_rack', x: 1.885, y: 0.9, rot: 90, w: 0.6 },
  { type: 'mirror', x: 3.135, y: 2.05, rot: -90, w: 0.5, h: 1.2, elev: 0.5 },
  { type: 'rug', x: 2.5, y: 1.2, rot: 0, w: 1.2, d: 0.8 },
  { type: 'ceiling_lamp', x: 2.5, y: 0.8, rot: 0 },
  { type: 'ceiling_lamp', x: 2.5, y: 2.0, rot: 0 },
  // Спальня-гостиная 16,14: кровать в нише у северной стены, шкаф, ТВ, диван, рабочее место у окна
  { type: 'bed', x: 5.12, y: 1.05, rot: 0 },
  { type: 'nightstand', x: 4.12, y: 0.2, rot: 0, w: 0.36 },
  { type: 'nightstand', x: 6.11, y: 0.2, rot: 0, w: 0.36 },
  { type: 'table_lamp', x: 4.12, y: 0.2, rot: 0, elev: 0.5 },
  { type: 'table_lamp', x: 6.11, y: 0.2, rot: 0, elev: 0.5 },
  { type: 'art', x: 5.12, y: 0.015, rot: 0, elev: 1.25 },
  { type: 'wardrobe', x: 6.0, y: 2.9, rot: -90, w: 1.4, d: 0.6 },
  { type: 'tv_unit', x: 6.09, y: 4.3, rot: -90, w: 1.2 },
  { type: 'tv', x: 6.275, y: 4.3, rot: -90, elev: 1.0 },
  { type: 'sofa', x: 3.7, y: 4.2, rot: 90 },
  { type: 'coffee_table', x: 4.75, y: 4.2, rot: 0 },
  { type: 'rug', x: 4.75, y: 4.2, rot: 90, w: 1.8, d: 1.4 },
  { type: 'floor_lamp', x: 3.5, y: 2.9, rot: 0 },
  { type: 'desk', x: 5.5, y: 5.27, rot: 180 },
  { type: 'office_chair', x: 5.5, y: 4.6, rot: 0 },
  { type: 'table_lamp', x: 5.95, y: 5.3, rot: 0, elev: 0.75 },
  { type: 'radiator', x: 5.3, y: 5.53, rot: 180, w: 1.2 },
  { type: 'curtain', x: 5.3, y: 5.54, rot: 180, w: 1.9 },
  { type: 'ceiling_lamp', x: 5.1, y: 1.0, rot: 0 },
  { type: 'ceiling_lamp', x: 4.6, y: 4.0, rot: 0 },
  // Лоджия 3,69
  { type: 'lounge_chair', x: 5.1, y: 6.3, rot: 200 },
  { type: 'side_table', x: 5.95, y: 6.4, rot: 0 },
  { type: 'plant', x: 6.0, y: 5.95, rot: 0, w: 0.4, d: 0.4, h: 1.2 },
  { type: 'plant_small', x: 4.6, y: 6.7, rot: 0 },
];

export const VARIANTS = {
  A: { id: 'A', name: 'Вариант A', note: 'гардеробная, отдельный санузел, кухня-столовая и комната',
    plan: DEFAULT_PLAN, items: PRESET_MODERN, faces: PRESETS.modern.faces, walk: [3.6, 0.9, Math.PI] },
  B: { id: 'B', name: 'Вариант B', note: 'совмещённый санузел, кухня-гостиная 13,67 и спальня-гостиная 16,14',
    plan: PLAN_B, items: PRESET_MODERN_B,
    faces: { 'w-north|1|living': { pattern: 'slats', color: '#c39a68', color2: '#2e2823', scale: 1, rot: 0, skirting: { h: 0 } } },
    walk: [2.5, 0.7, Math.PI] },
};
