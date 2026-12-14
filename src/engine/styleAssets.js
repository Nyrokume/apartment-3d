// Библиотека моделей по стилям: у основных предметов свои формы для «Хай-тек», «Джапанди» и «Органик»
// (модель «Модерн» — исходная из furniture.js), плюс новые предметы каталога.
// Процедурная low-poly геометрия: повторяющиеся детали (рейки, решётки, рифление) сливаются в один меш.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat, smat } from './textures.js';

const PI = Math.PI;
const rbox = (w, h, d, r) => (r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))) : new THREE.BoxGeometry(w, h, d));
function add(g, geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; }
/** Бокс с низом на y. */
function B(g, m, w, h, d, x = 0, y = 0, z = 0, r = 0) { return add(g, rbox(w, h, d, r), m, x, y + h / 2, z); }
/** Цилиндр с низом на y. */
function C(g, m, rt, rb, h, x = 0, y = 0, z = 0, seg = 20) { return add(g, new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y + h / 2, z); }
/** Тело вращения по профилю [[r, y], …] (y от 0). */
function L(g, m, pts, x = 0, y = 0, z = 0, seg = 24) { return add(g, new THREE.LatheGeometry(pts.map(([r, yy]) => new THREE.Vector2(r, yy)), seg), m, x, y, z); }
/** Слить набор боксов [w,h,d,x,y,z] (низ на y) в один меш. */
function MB(g, m, list) {
  const geos = list.map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z));
  return add(g, mergeGeometries(geos), m);
}
/** Слить вертикальные цилиндры [r, h, x, y, z]. */
function MC(g, m, list, seg = 8) {
  const geos = list.map(([r, h, x, y, z]) => new THREE.CylinderGeometry(r, r, h, seg).translate(x, y + h / 2, z));
  return add(g, mergeGeometries(geos), m);
}
/** Трубка по точкам. */
function T(g, m, pts, r, seg = 24) { return add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 6), m); }
/** Плоская фигура «арка/таблетка» с выдавливанием по Z: ширина w, высота h, скругление верха (arch) или обоих торцов (pill). */
function arch(g, m, w, h, depth, y, z, pill = false) {
  const r = w / 2, s = new THREE.Shape();
  const bot = pill ? r : 0;
  s.moveTo(-r, bot); s.lineTo(-r, h - r); s.absarc(0, h - r, r, PI, 0, true); s.lineTo(r, bot);
  if (pill) s.absarc(0, r, r, 0, PI, true); else s.lineTo(-r, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 12 });
  return add(g, geo, m, 0, y, z - depth / 2);
}
/** Овальная плита (эллипс) толщиной t, низ на y. */
function oval(g, m, w, d, t, y = 0, x = 0, z = 0, seg = 40) { const o = C(g, m, w / 2, w / 2, t, x, y, z, seg); o.scale.z = d / w; return o; }
/** Галька: сплюснутое тело вращения. */
function pebble(g, m, w, d, h, y = 0, x = 0, z = 0) {
  const o = L(g, m, [[0, 0], [0.42, 0.02], [0.5, 0.25], [0.48, 0.75], [0.36, 0.95], [0, 1]], x, y, z, 28);
  o.scale.set(w, h, d); return o;
}
/** Дуга-тор в плоскости XZ за предметом: спинка изогнутого дивана/кресла. */
function backArc(g, m, w, d, tube, y, h) {
  const R = 1, geo = new THREE.TorusGeometry(R, tube, 8, 28, PI);
  const o = add(g, geo, m, 0, y, d / 2 - tube); o.rotation.x = -PI / 2; o.scale.set((w / 2 - tube) / R, (d - 2 * tube) / R, h / (2 * tube)); return o;
}
const legs4 = (g, m, w, d, h, inset, r, y = 0) => MC(g, m, [-1, 1].flatMap((sx) => [-1, 1].map((sz) => [r, h, sx * (w / 2 - inset), y, sz * (d / 2 - inset)])), 10);
const glass = () => smat('glass');
const bulb = () => smat('lampOn');

/** Постель: матрас, плед, подушки (общие для кроватей стилей). */
function bedding(g, p, top, M, inset = 0.06) {
  B(g, mat('white'), p.w - inset * 2, 0.2, p.d - 0.2 - inset, 0, top, 0.06, 0.05);
  B(g, M('accent'), p.w - inset * 2 + 0.02, 0.05, (p.d - 0.2) * 0.6, 0, top + 0.18, p.d / 2 - (p.d - 0.2) * 0.3 - 0.06, 0.02);
  const pw = (p.w - 0.24) / 2;
  for (const s of [-1, 1]) B(g, mat('white'), pw, 0.13, 0.36, s * (pw / 2 + 0.04), top + 0.2, -p.d / 2 + 0.34, 0.05);
}

// ---------- Модели стилей для существующих предметов ----------
export const STYLE_BUILDS = {
  sofa: {
    hitech(p, M) { // металлические полозья, строгие плиты, низкая тонкая спинка
      const g = new THREE.Group(), cm = mat('chrome');
      for (const s of [-1, 1]) MB(g, cm, [[0.03, 0.03, p.d - 0.04, s * (p.w / 2 - 0.08), 0, 0], [0.03, 0.62, 0.03, s * (p.w / 2 - 0.08), 0, -p.d / 2 + 0.06], [0.03, 0.03, p.d - 0.1, s * (p.w / 2 - 0.08), 0.6, 0]]);
      B(g, M('main'), p.w - 0.04, 0.2, p.d - 0.08, 0, 0.18, 0.02, 0.01);
      B(g, M('main'), p.w - 0.2, 0.08, p.d - 0.28, 0, 0.38, 0.09, 0.01);
      B(g, M('main'), p.w - 0.04, Math.min(0.32, p.h - 0.38), 0.14, 0, 0.38, -p.d / 2 + 0.11, 0.01);
      return g;
    },
    japandi(p, M) { // низкий диван на деревянном подиуме, без подлокотников
      const g = new THREE.Group(), wd = mat('ash');
      B(g, wd, p.w, 0.16, p.d, 0, 0.04, 0, 0.01);
      MB(g, wd, [[0.08, 0.04, 0.08, -p.w / 2 + 0.1, 0, -p.d / 2 + 0.1], [0.08, 0.04, 0.08, p.w / 2 - 0.1, 0, -p.d / 2 + 0.1], [0.08, 0.04, 0.08, -p.w / 2 + 0.1, 0, p.d / 2 - 0.1], [0.08, 0.04, 0.08, p.w / 2 - 0.1, 0, p.d / 2 - 0.1]]);
      const n = p.w > 1.7 ? 3 : 2, cw = (p.w - 0.06) / n;
      for (let i = 0; i < n; i++) {
        B(g, M('main'), cw - 0.02, 0.12, p.d - 0.24, -p.w / 2 + 0.03 + cw * (i + 0.5), 0.2, 0.09, 0.04);
        B(g, M('main'), cw - 0.04, 0.32, 0.16, -p.w / 2 + 0.03 + cw * (i + 0.5), 0.26, -p.d / 2 + 0.12, 0.06).rotation.x = -0.12;
      }
      B(g, wd, 0.05, 0.22, p.d, -p.w / 2 + 0.025, 0.2, 0, 0.01); B(g, wd, 0.05, 0.22, p.d, p.w / 2 - 0.025, 0.2, 0, 0.01);
      return g;
    },
    organic(p, M) { // изогнутый диван из букле: скруглённое сиденье и спинка-дуга
      const g = new THREE.Group();
      B(g, mat('walnut'), p.w - 0.3, 0.06, p.d - 0.3, 0, 0, 0, 0.02);
      B(g, M('main'), p.w - 0.1, 0.3, p.d - 0.12, 0, 0.06, 0.05, 0.14);
      backArc(g, M('main'), p.w, p.d, 0.14, 0.36, Math.min(0.4, p.h - 0.36));
      B(g, M('main'), p.w - 0.5, 0.12, p.d - 0.4, 0, 0.34, 0.1, 0.06);
      return g;
    },
  },
  bed: {
    hitech(p, M) { // «парящая» кровать: утопленный цоколь с LED, плита-платформа, низкое изголовье с LED-линией
      const g = new THREE.Group();
      B(g, mat('black'), p.w - 0.3, 0.12, p.d - 0.4, 0, 0, 0.05);
      B(g, bulb(), p.w - 0.32, 0.01, p.d - 0.42, 0, 0.005, 0.05);
      B(g, mat('gloss_white'), p.w + 0.1, 0.2, p.d, 0, 0.12, 0, 0.005);
      bedding(g, p, 0.32, M, 0.08);
      B(g, M('main'), p.w + 0.1, Math.max(0.5, p.h - 0.2), 0.08, 0, 0.12, -p.d / 2 + 0.04, 0.005);
      B(g, bulb(), p.w, 0.012, 0.012, 0, Math.max(0.5, p.h - 0.2) + 0.08, -p.d / 2 + 0.09);
      return g;
    },
    japandi(p, M) { // низкая платформа-татами с выступающей рамой, реечное изголовье
      const g = new THREE.Group(), wd = mat('ash');
      B(g, wd, p.w, 0.14, p.d, 0, 0, 0, 0.01); // платформа строго в габарите коллайдера
      bedding(g, p, 0.14, M, 0.05);
      const n = Math.round(p.w / 0.07), list = [];
      for (let i = 0; i < n; i++) list.push([0.04, Math.min(0.75, p.h) - 0.14, 0.03, -p.w / 2 + 0.02 + i * ((p.w - 0.04) / (n - 1)), 0.14, -p.d / 2 + 0.02]);
      MB(g, wd, list);
      return g;
    },
    organic(p, M) { // мягкая скруглённая рама и высокое арочное изголовье
      const g = new THREE.Group();
      B(g, M('main'), p.w + 0.08, 0.32, p.d, 0, 0.02, 0.02, 0.12);
      bedding(g, p, 0.34, M, 0.08);
      arch(g, M('main'), p.w + 0.08, p.h + 0.05, 0.12, 0, -p.d / 2 + 0.06);
      return g;
    },
  },
  coffee_table: {
    hitech(p, M) { const g = new THREE.Group(), cm = mat('chrome'); // стекло на хромированных полозьях
      B(g, glass(), p.w, 0.012, p.d, 0, p.h - 0.012);
      for (const s of [-1, 1]) MB(g, cm, [[0.02, p.h - 0.012, 0.02, s * (p.w / 2 - 0.04), 0, -p.d / 2 + 0.05], [0.02, p.h - 0.012, 0.02, s * (p.w / 2 - 0.04), 0, p.d / 2 - 0.05], [0.02, 0.02, p.d - 0.1, s * (p.w / 2 - 0.04), 0, 0]]);
      B(g, mat('black'), p.w - 0.12, 0.01, p.d - 0.12, 0, 0.12);
      return g; },
    japandi(p, M) { const g = new THREE.Group(), wd = mat('ash'); // низкий овальный стол из ясеня на четырёх толстых ножках
      oval(g, wd, p.w, p.d, 0.045, p.h - 0.045);
      MC(g, wd, [[0.035, p.h - 0.045, -p.w * 0.28, 0, -p.d * 0.22], [0.035, p.h - 0.045, p.w * 0.28, 0, -p.d * 0.22], [0.035, p.h - 0.045, -p.w * 0.28, 0, p.d * 0.22], [0.035, p.h - 0.045, p.w * 0.28, 0, p.d * 0.22]], 12);
      oval(g, mat('charcoal'), p.w * 0.6, p.d * 0.6, 0.02, 0.12);
      return g; },
    organic(p, M) { const g = new THREE.Group(); // травертиновая «галька» на массивном основании
      pebble(g, mat('travertine'), p.w, p.d * 0.92, 0.12, p.h - 0.12);
      pebble(g, mat('travertine'), p.w * 0.55, p.d * 0.45, p.h - 0.1, 0);
      return g; },
  },
  dining_table: {
    hitech(p, M) { const g = new THREE.Group(), cm = mat('chrome');
      B(g, glass(), p.w, 0.014, p.d, 0, p.h - 0.014);
      for (const s of [-1, 1]) MB(g, cm, [[0.05, p.h - 0.04, 0.05, s * (p.w / 2 - 0.15), 0.02, 0], [0.05, 0.02, p.d - 0.1, s * (p.w / 2 - 0.15), 0, 0], [0.04, 0.025, p.d - 0.14, s * (p.w / 2 - 0.15), p.h - 0.04, 0]]);
      return g; },
    japandi(p, M) { const g = new THREE.Group(), wd = mat('ash');
      oval(g, wd, p.w, p.d, 0.035, p.h - 0.035);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = C(g, wd, 0.022, 0.016, p.h - 0.03, sx * (p.w / 2 - 0.2), 0, sz * (p.d / 2 - 0.16), 10); l.rotation.z = sx * 0.06; l.rotation.x = -sz * 0.06; }
      return g; },
    organic(p, M) { const g = new THREE.Group();
      oval(g, mat('travertine'), p.w, p.d, 0.04, p.h - 0.04);
      for (const s of [-1, 1]) L(g, mat('travertine'), [[0, 0], [0.16, 0], [0.16, 0.03], [0.07, 0.25], [0.06, p.h - 0.2], [0.14, p.h - 0.04], [0, p.h - 0.04]], s * (p.w / 2 - 0.3), 0, 0, 20);
      return g; },
  },
  chair: {
    hitech(p, M) { const g = new THREE.Group(); // консольный хромированный стул
      for (const s of [-1, 1]) T(g, mat('chrome'), [[s * (p.w / 2 - 0.04), 0.01, p.d / 2 - 0.04], [s * (p.w / 2 - 0.04), 0.01, -p.d / 2 + 0.05], [s * (p.w / 2 - 0.04), 0.44, -p.d / 2 + 0.08], [s * (p.w / 2 - 0.04), 0.44, p.d / 2 - 0.05], [s * (p.w / 2 - 0.04), 0.46, -p.d / 2 + 0.06], [s * (p.w / 2 - 0.04), p.h, -p.d / 2 + 0.04]], 0.011, 32);
      B(g, mat('black'), p.w - 0.06, 0.03, p.d - 0.1, 0, 0.44, 0.02, 0.008);
      B(g, mat('black'), p.w - 0.06, 0.26, 0.02, 0, p.h - 0.3, -p.d / 2 + 0.05, 0.006);
      return g; },
    japandi(p, M) { const g = new THREE.Group(), wd = mat('ash'); // деревянный стул с гнутой спинкой и плетёным сиденьем
      legs4(g, wd, p.w, p.d, 0.43, 0.04, 0.016);
      B(g, mat('linen'), p.w - 0.04, 0.03, p.d - 0.06, 0, 0.43, 0.01, 0.01);
      const t = new THREE.TorusGeometry(p.w / 2 - 0.04, 0.014, 6, 20, PI); const o = add(g, t, wd, 0, p.h - 0.08, 0); o.rotation.x = -PI / 2; o.scale.y = 0.55;
      MC(g, wd, [[0.012, p.h - 0.5, -p.w / 2 + 0.05, 0.45, -p.d / 2 + 0.06], [0.012, p.h - 0.5, p.w / 2 - 0.05, 0.45, -p.d / 2 + 0.06]], 8);
      return g; },
    organic(p, M) { const g = new THREE.Group(); // мягкое кресло-ракушка из букле на деревянных ножках
      legs4(g, mat('walnut'), p.w, p.d, 0.4, 0.07, 0.018);
      B(g, mat('fabric_beige'), p.w, 0.09, p.d - 0.04, 0, 0.38, 0.02, 0.04);
      backArc(g, mat('fabric_beige'), p.w, p.d, 0.06, 0.45, Math.min(0.32, p.h - 0.47));
      return g; },
  },
  tv_unit: {
    hitech(p, M) { const g = new THREE.Group(); // парящая глянцевая тумба с LED снизу
      B(g, mat('gloss_white'), p.w, p.h - 0.16, p.d, 0, 0.16, 0, 0.004);
      B(g, mat('glass_smoked'), p.w - 0.04, 0.05, 0.005, 0, p.h - 0.08, p.d / 2);
      B(g, bulb(), p.w - 0.1, 0.008, 0.02, 0, 0.155, p.d / 2 - 0.06);
      return g; },
    japandi(p, M) { const g = new THREE.Group(), wd = mat('ash'); // низкая тумба с реечными раздвижными фасадами
      legs4(g, wd, p.w, p.d, 0.1, 0.05, 0.02);
      B(g, wd, p.w, p.h - 0.1, p.d, 0, 0.1, 0, 0.006);
      const n = Math.round((p.w - 0.06) / 0.035), list = [];
      for (let i = 0; i < n; i++) list.push([0.018, p.h - 0.16, 0.012, -p.w / 2 + 0.04 + i * ((p.w - 0.08) / (n - 1)), 0.13, p.d / 2 + 0.006]);
      MB(g, mat('oak'), list);
      return g; },
    organic(p, M) { const g = new THREE.Group(); // тумба со скруглёнными торцами и рифлёным фасадом
      B(g, mat('oak'), p.w, p.h - 0.03, p.d, 0, 0.03, 0, Math.min(0.18, p.d / 2 - 0.01));
      const n = Math.round((p.w - 0.4) / 0.04), list = [];
      for (let i = 0; i < n; i++) list.push([0.016, p.h - 0.12, -p.w / 2 + 0.2 + i * ((p.w - 0.4) / (n - 1)), 0.07, p.d / 2 - 0.004]);
      MC(g, mat('oak'), list, 6);
      B(g, mat('travertine'), p.w - 0.02, 0.025, p.d - 0.02, 0, p.h - 0.025, 0, 0.012);
      return g; },
  },
  wardrobe: {
    hitech(p, M) { const g = new THREE.Group(); // глянцевые фасады без ручек, вертикальная LED-линия, стеклянная секция
      B(g, mat('black'), p.w - 0.04, 0.06, p.d - 0.06, 0, 0, -0.02);
      B(g, mat('gloss_white'), p.w, p.h - 0.06, p.d, 0, 0.06, 0, 0.003);
      B(g, mat('glass_smoked'), p.w * 0.3, p.h - 0.2, 0.006, p.w / 2 - p.w * 0.17, 0.12, p.d / 2);
      B(g, bulb(), 0.012, p.h - 0.2, 0.01, p.w / 2 - p.w * 0.34, 0.12, p.d / 2 + 0.003);
      return g; },
    japandi(p, M) { const g = new THREE.Group(), wd = mat('ash'); // фасады-сёдзи: рамка-решётка и рисовая бумага
      B(g, wd, p.w, p.h, p.d - 0.02, 0, 0, -0.01);
      B(g, mat('linen'), p.w - 0.06, p.h - 0.12, 0.004, 0, 0.08, p.d / 2 - 0.008);
      const n = Math.max(2, Math.round(p.w / 0.45)), dw = (p.w - 0.06) / n, list = [];
      for (let i = 0; i <= n; i++) list.push([0.03, p.h - 0.12, 0.02, -p.w / 2 + 0.03 + dw * i, 0.08, p.d / 2]);
      for (let i = 0; i < n; i++) for (const k of [1, 2]) list.push([0.012, p.h - 0.12, 0.014, -p.w / 2 + 0.03 + dw * i + (dw * k) / 3, 0.08, p.d / 2]);
      const rows = Math.round((p.h - 0.12) / 0.3);
      for (let j = 0; j <= rows; j++) list.push([p.w - 0.06, j === 0 || j === rows ? 0.03 : 0.012, 0.014, 0, 0.08 + j * ((p.h - 0.15) / rows), p.d / 2]);
      MB(g, wd, list);
      return g; },
    organic(p, M) { const g = new THREE.Group(); // рифлёные дубовые фасады, арочные ниши-ручки
      B(g, mat('oak'), p.w, p.h - 0.04, p.d - 0.03, 0, 0.04, -0.015, 0.01);
      const n = Math.round(p.w / 0.035), list = [];
      for (let i = 0; i < n; i++) list.push([0.014, p.h - 0.2, -p.w / 2 + 0.02 + i * ((p.w - 0.04) / (n - 1)), 0.12, p.d / 2 - 0.02]);
      MC(g, mat('oak'), list, 6);
      const doors = Math.max(1, Math.round(p.w / 0.6));
      const hl = []; for (let i = 0; i < doors; i++) hl.push([0.012, 0.16, -p.w / 2 + (p.w / doors) * (i + 0.5), 1.0, p.d / 2 + 0.005]);
      MC(g, mat('bronze'), hl, 8);
      return g; },
  },
  pendant: {
    hitech(p, M) { const g = new THREE.Group(); // линейный подвес с LED
      MC(g, mat('chrome'), [[0.002, 0.5, -p.w * 0.35, p.h, 0], [0.002, 0.5, p.w * 0.35, p.h, 0]], 4);
      B(g, mat('black_metal'), Math.max(p.w, 0.6), 0.03, 0.05, 0, p.h - 0.03);
      B(g, bulb(), Math.max(p.w, 0.6) - 0.02, 0.004, 0.035, 0, p.h - 0.034);
      return g; },
    japandi(p, M) { const g = new THREE.Group(); // фонарь из рисовой бумаги
      C(g, mat('black'), 0.004, 0.004, 0.4, 0, p.h, 0, 4);
      const o = L(g, bulb(), [[0.02, 0], [p.w * 0.35, 0.02], [p.w * 0.5, p.h * 0.5], [p.w * 0.35, p.h - 0.02], [0.03, p.h]], 0, 0, 0, 20);
      o.userData.noShadow = true;
      return g; },
    organic(p, M) { const g = new THREE.Group(); // скульптурный купол-гриб из «штукатурки»
      C(g, mat('bronze'), 0.006, 0.006, 0.5, 0, p.h, 0, 6);
      L(g, mat('linen'), [[0.02, p.h], [p.w * 0.2, p.h * 0.95], [p.w * 0.45, p.h * 0.55], [p.w * 0.5, p.h * 0.25], [p.w * 0.46, p.h * 0.2], [0, p.h * 0.18]], 0, 0, 0, 28).material = mat('travertine');
      C(g, bulb(), p.w * 0.12, p.w * 0.12, 0.02, 0, p.h * 0.18 - 0.02, 0, 14);
      return g; },
  },
  floor_lamp: {
    hitech(p, M) { const g = new THREE.Group(); // хромированная стойка с линейной LED-головой
      C(g, mat('chrome'), 0.12, 0.13, 0.012, 0, 0, 0, 28);
      C(g, mat('chrome'), 0.01, 0.01, p.h - 0.01, 0, 0.012, 0, 8);
      B(g, mat('black_metal'), 0.03, 0.5, 0.03, 0.05, p.h - 0.5);
      B(g, bulb(), 0.008, 0.48, 0.02, 0.066, p.h - 0.49);
      return g; },
    japandi(p, M) { const g = new THREE.Group(), wd = mat('ash'); // бумажная колонна на деревянных ножках
      MC(g, wd, [[0.012, 0.25, -0.1, 0, -0.1], [0.012, 0.25, 0.1, 0, -0.1], [0.012, 0.25, -0.1, 0, 0.1], [0.012, 0.25, 0.1, 0, 0.1]], 6);
      const o = C(g, bulb(), p.w * 0.42, p.w * 0.42, p.h - 0.3, 0, 0.25, 0, 20); o.userData.noShadow = true;
      C(g, wd, p.w * 0.43, p.w * 0.43, 0.02, 0, p.h - 0.06, 0, 20);
      return g; },
    organic(p, M) { const g = new THREE.Group(); // травертиновое основание, изогнутая стойка, грибовидный плафон
      pebble(g, mat('travertine'), 0.3, 0.3, 0.08, 0);
      T(g, mat('bronze'), [[0, 0.06, 0], [0.02, p.h * 0.5, 0], [0.06, p.h - 0.25, 0], [0.04, p.h - 0.18, 0]], 0.012, 20);
      L(g, mat('linen'), [[0.02, 0.2], [0.12, 0.17], [0.17, 0.06], [0.17, 0.0], [0, 0.0]], 0.04, p.h - 0.2, 0, 24);
      C(g, bulb(), 0.06, 0.06, 0.01, 0.04, p.h - 0.21, 0, 12);
      return g; },
  },
  k_base: {
    hitech(p, M, opt = {}) { const g = new THREE.Group(); // глянец, push-to-open, чёрная стеклянная полоса
      B(g, mat('black'), p.w, 0.1, p.d - 0.08, 0, 0, -0.04);
      B(g, mat('gloss_white'), p.w - 0.004, p.h - 0.14, p.d - 0.02, 0, 0.1, -0.01, 0.002);
      B(g, mat('glass_smoked'), p.w, 0.012, p.d + 0.02, 0, p.h - 0.012);
      B(g, mat('graphite'), p.w, 0.026, p.d, 0, p.h - 0.038);
      if (!opt.noDrawers) MB(g, mat('black'), [[p.w - 0.01, 0.003, 0.01, 0, 0.1 + (p.h - 0.14) * 0.5, p.d / 2 - 0.015]]);
      B(g, mat('glass_smoked'), p.w, 0.55, 0.008, 0, p.h, -p.d / 2 + 0.004);
      return g; },
    japandi(p, M, opt = {}) { const g = new THREE.Group(), wd = mat('ash'); // ясень, утопленные пальцевые выемки, угольная столешница
      B(g, wd, p.w, 0.1, p.d - 0.08, 0, 0, -0.04);
      B(g, wd, p.w - 0.004, p.h - 0.14, p.d - 0.02, 0, 0.1, -0.01);
      B(g, mat('charcoal'), p.w, 0.03, p.d + 0.02, 0, p.h - 0.03);
      B(g, mat('charcoal'), 0.14, 0.025, 0.012, p.w / 2 - 0.12, p.h - 0.07, p.d / 2 - 0.01);
      if (!opt.noDrawers) MB(g, mat('charcoal'), [[0.14, 0.02, 0.012, p.w / 2 - 0.12, 0.1 + (p.h - 0.14) * 0.5, p.d / 2 - 0.01]]);
      B(g, mat('tile_kitkat'), p.w, 0.5, 0.01, 0, p.h, -p.d / 2 + 0.005); // фартук: «кит-кат» 2.5×10
      return g; },
    organic(p, M, opt = {}) { const g = new THREE.Group(); // рифлёные дубовые фасады, травертин со скруглённой кромкой, латунные кнобы
      B(g, mat('oak'), p.w, 0.1, p.d - 0.08, 0, 0, -0.04);
      B(g, mat('oak'), p.w - 0.004, p.h - 0.14, p.d - 0.04, 0, 0.1, -0.02);
      const n = Math.max(4, Math.round(p.w / 0.035)), list = [];
      for (let i = 0; i < n; i++) list.push([0.013, p.h - 0.16, -p.w / 2 + 0.02 + i * ((p.w - 0.04) / (n - 1)), 0.11, p.d / 2 - 0.022]);
      MC(g, mat('oak'), list, 6);
      B(g, mat('travertine'), p.w, 0.04, p.d + 0.03, 0, p.h - 0.04, 0.005, 0.015);
      C(g, mat('bronze'), 0.016, 0.016, 0.025, p.w / 2 - 0.08, p.h - 0.14, p.d / 2 - 0.005, 12).rotation.x = PI / 2;
      B(g, mat('tile_zellige'), p.w, 0.55, 0.012, 0, p.h, -p.d / 2 + 0.006); // фартук: зеллиж 10×10
      return g; },
  },
  k_tall: {
    hitech(p, M) { const g = new THREE.Group();
      B(g, mat('black'), p.w, 0.1, p.d - 0.08, 0, 0, -0.04);
      B(g, mat('gloss_white'), p.w - 0.004, p.h - 0.1, p.d - 0.04, 0, 0.1, -0.02, 0.002);
      B(g, mat('glass_smoked'), 0.02, p.h - 0.2, 0.006, p.w / 2 - 0.03, 0.15, p.d / 2 - 0.04);
      return g; },
    japandi(p, M) { const g = new THREE.Group(), wd = mat('ash');
      B(g, wd, p.w, 0.1, p.d - 0.08, 0, 0, -0.04);
      B(g, wd, p.w - 0.004, p.h - 0.1, p.d - 0.04, 0, 0.1, -0.02);
      MB(g, mat('charcoal'), [[0.02, 0.14, 0.012, p.w / 2 - 0.04, 0.9, p.d / 2 - 0.035], [0.02, 0.14, 0.012, p.w / 2 - 0.04, 1.3, p.d / 2 - 0.035]]);
      return g; },
    organic(p, M) { const g = new THREE.Group();
      B(g, mat('oak'), p.w, 0.1, p.d - 0.08, 0, 0, -0.04);
      B(g, mat('oak'), p.w - 0.004, p.h - 0.1, p.d - 0.06, 0, 0.1, -0.03);
      const n = Math.round(p.w / 0.035), list = [];
      for (let i = 0; i < n; i++) list.push([0.013, p.h - 0.2, -p.w / 2 + 0.02 + i * ((p.w - 0.04) / (n - 1)), 0.15, p.d / 2 - 0.045]);
      MC(g, mat('oak'), list, 6);
      MC(g, mat('bronze'), [[0.01, 0.3, p.w / 2 - 0.06, 0.95, p.d / 2 - 0.02]], 8);
      return g; },
  },
  k_hood: {
    hitech(p, M) { const g = new THREE.Group(); // T-образная: стеклянный козырёк, хромированный короб
      B(g, glass(), p.w, 0.01, p.d, 0, 0.06);
      B(g, mat('chrome'), p.w * 0.9, 0.06, p.d * 0.7, 0, 0, -p.d * 0.1, 0.004);
      B(g, mat('chrome'), p.w * 0.35, p.h - 0.07, p.d * 0.45, 0, 0.07, -p.d * 0.22);
      return g; },
    japandi(p, M) { const g = new THREE.Group(); // короб, облицованный ясенем
      B(g, mat('ash'), p.w, p.h, p.d, 0, 0, 0, 0.004);
      B(g, mat('charcoal'), p.w - 0.04, 0.008, p.d - 0.06, 0, -0.004, 0.01);
      return g; },
    organic(p, M) { const g = new THREE.Group(); // оштукатуренный купол-трапеция
      L(g, mat('travertine'), [[p.w * 0.5, 0], [p.w * 0.5, 0.04], [p.w * 0.3, p.h * 0.6], [p.w * 0.2, p.h], [0, p.h]], 0, 0, 0, 24).scale.z = p.d / p.w;
      return g; },
  },
  toilet: {
    hitech(p, M) { const g = new THREE.Group(); // квадратная чаша, хромированная клавиша
      B(g, mat('gloss_white'), p.w, p.h, 0.14, 0, 0, -p.d / 2 + 0.07, 0.004);
      B(g, mat('chrome'), 0.2, 0.1, 0.01, 0, p.h - 0.25, -p.d / 2 + 0.145);
      B(g, mat('ceramic'), p.w - 0.02, 0.22, p.d - 0.16, 0, 0.2, 0.08, 0.02);
      return g; },
    japandi(p, M) { const g = new THREE.Group(); // матовая керамика, деревянное сиденье, деревянная полка
      B(g, mat('stone_grey'), p.w, p.h, 0.14, 0, 0, -p.d / 2 + 0.07);
      B(g, mat('ash'), p.w, 0.03, 0.18, 0, p.h, -p.d / 2 + 0.09);
      B(g, mat('ceramic_matte'), p.w - 0.04, 0.2, p.d - 0.18, 0, 0.22, 0.09, 0.08);
      B(g, mat('ash'), p.w - 0.02, 0.025, p.d - 0.16, 0, 0.42, 0.08, 0.06);
      return g; },
    organic(p, M) { const g = new THREE.Group(); // «яйцо»: скруглённая чаша, травертиновая полка
      B(g, mat('travertine'), p.w, p.h, 0.14, 0, 0, -p.d / 2 + 0.07, 0.03);
      const egg = add(g, new THREE.SphereGeometry(0.5, 20, 12), mat('ceramic'), 0, 0.33, 0.07); egg.scale.set(p.w - 0.02, 0.24, p.d - 0.15);
      C(g, mat('bronze'), 0.035, 0.035, 0.01, 0, p.h - 0.2, -p.d / 2 + 0.145, 16).rotation.x = PI / 2;
      return g; },
  },
  bathtub: {
    hitech(p, M) { const g = new THREE.Group(); // строгая ванна, безрамная шторка с хромом
      B(g, mat('gloss_white'), p.w, p.h, p.d, 0, 0, 0, 0.01);
      B(g, smat('water'), p.w - 0.12, 0.01, p.d - 0.12, 0, p.h - 0.005);
      B(g, mat('chrome'), 0.02, 0.02, 0.2, -p.w / 2 + 0.12, p.h + 0.25, -p.d / 2 + 0.1);
      B(g, glass(), 0.8, 1.4, 0.008, -p.w / 2 + 0.45, p.h, p.d / 2 - 0.04);
      MB(g, mat('chrome'), [[0.04, 0.06, 0.02, -p.w / 2 + 0.06, p.h + 0.3, p.d / 2 - 0.04], [0.04, 0.06, 0.02, -p.w / 2 + 0.06, p.h + 1.1, p.d / 2 - 0.04]]);
      return g; },
    japandi(p, M) { const g = new THREE.Group(); // ванна в реечной облицовке из ясеня, шторка с деревянной планкой
      B(g, mat('ceramic_matte'), p.w, p.h, p.d, 0, 0, 0, 0.03);
      const n = Math.round(p.w / 0.06), list = [];
      for (let i = 0; i < n; i++) list.push([0.04, p.h - 0.06, 0.02, -p.w / 2 + 0.03 + i * ((p.w - 0.06) / (n - 1)), 0.03, p.d / 2 + 0.01]);
      MB(g, mat('ash'), list);
      B(g, smat('water'), p.w - 0.14, 0.01, p.d - 0.14, 0, p.h - 0.005);
      B(g, mat('ash'), 0.6, 0.03, 0.22, 0.2, p.h, 0, 0.005);
      B(g, mat('black'), 0.02, 0.02, 0.18, -p.w / 2 + 0.12, p.h + 0.25, -p.d / 2 + 0.1);
      B(g, glass(), 0.75, 1.3, 0.008, -p.w / 2 + 0.43, p.h, p.d / 2 - 0.04);
      B(g, mat('ash'), 0.75, 0.03, 0.03, -p.w / 2 + 0.43, p.h + 1.3, p.d / 2 - 0.04);
      return g; },
    organic(p, M) { const g = new THREE.Group(); // скруглённая ванна-«капсула», шторка с арочным верхом, бронза
      B(g, mat('ceramic'), p.w, p.h, p.d, 0, 0, 0, Math.min(0.2, p.h / 2 - 0.01));
      oval(g, smat('water'), p.w - 0.2, p.d - 0.2, 0.01, p.h - 0.01);
      C(g, mat('bronze'), 0.016, 0.016, 0.3, -p.w / 2 + 0.12, p.h, -p.d / 2 + 0.06, 10);
      const s = arch(g, glass(), 0.75, 1.4, 0.008, p.h, p.d / 2 - 0.04); s.position.x = -p.w / 2 + 0.43;
      return g; },
  },
  towel_rail: {
    hitech(p, M) { const g = new THREE.Group(); B(g, mat('chrome'), p.w, p.h, 0.02, 0, 0, 0, 0.004); B(g, mat('linen'), p.w - 0.1, p.h * 0.4, 0.03, 0, p.h * 0.4, 0.03, 0.01); return g; },
    japandi(p, M) { const g = new THREE.Group(), wd = mat('ash'); // деревянная лесенка
      const list = [[0.03, p.h + 0.4, 0.03, -p.w / 2 + 0.03, -0.3, 0], [0.03, p.h + 0.4, 0.03, p.w / 2 - 0.03, -0.3, 0]];
      for (let i = 0; i < 4; i++) list.push([p.w - 0.06, 0.02, 0.025, 0, -0.2 + i * ((p.h + 0.2) / 3), 0]);
      MB(g, wd, list); B(g, mat('linen'), p.w - 0.12, p.h * 0.45, 0.03, 0, p.h * 0.3, 0.03, 0.01); return g; },
    organic(p, M) { const g = new THREE.Group(); // бронзовая петля
      const t = add(g, new THREE.TorusGeometry(p.w / 2 - 0.02, 0.012, 6, 28), mat('bronze'), 0, p.h / 2, 0); t.scale.y = p.h / p.w;
      B(g, mat('fabric_beige'), p.w * 0.5, p.h * 0.5, 0.03, 0, p.h * 0.2, 0.025, 0.01); return g; },
  },
  rug: {
    hitech(p, M) { const g = new THREE.Group(); B(g, mat('fabric_grey'), p.w, p.h, p.d); MB(g, mat('black'), [-0.3, 0, 0.3].map((z) => [p.w * 0.9, p.h + 0.001, 0.02, 0, 0, p.d * z])); return g; }, // строгий ковёр с тремя линиями
    japandi(p, M) { const g = new THREE.Group(); B(g, mat('charcoal'), p.w, p.h, p.d); B(g, mat('linen'), p.w - 0.1, p.h + 0.002, p.d - 0.1); return g; }, // татами-мат с кантом
    organic(p, M) { const g = new THREE.Group(); oval(g, M('main'), Math.min(p.w, p.d * 1.3), Math.min(p.d, p.w), p.h, 0, 0, 0, 48); return g; }, // круглый/овальный
  },
  curtain: {
    hitech(p, M) { const g = new THREE.Group(); // рулонная штора
      C(g, mat('black_metal'), 0.03, 0.03, p.w, 0, 0, 0, 12).rotation.z = PI / 2; g.children[0].position.y = p.h - 0.04;
      B(g, mat('fabric_grey'), p.w - 0.04, p.h * 0.55, 0.004, 0, p.h * 0.42, 0.01); return g; },
    japandi(p, M) { const g = new THREE.Group(); // римская штора-«складки» из льна
      const list = []; for (let i = 0; i < 5; i++) list.push([p.w - 0.06, 0.07, 0.04 + (i % 2) * 0.02, 0, p.h - 0.5 + i * 0.09, 0]);
      MB(g, mat('linen'), list); B(g, mat('ash'), p.w, 0.03, 0.04, 0, p.h - 0.04); return g; },
    organic(p, M) { const g = new THREE.Group(); // волнистый лён до пола
      for (const s of [-1, 1]) {
        const pg = new THREE.PlaneGeometry(p.w * 0.26, p.h - 0.06, 18, 1), pos = pg.attributes.position;
        for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 40) * 0.025);
        pg.computeVertexNormals(); const m = mat('linen').clone(); m.side = THREE.DoubleSide; m.userData.owned = true;
        add(g, pg, m, s * (p.w / 2 - p.w * 0.13), (p.h - 0.06) / 2 + 0.02, 0);
      }
      C(g, mat('bronze'), 0.012, 0.012, p.w, 0, 0, 0, 8).rotation.z = PI / 2; g.children[2].position.y = p.h - 0.03; return g; },
  },
  plant: {
    hitech(p, M) { const g = new THREE.Group(); // бетонный куб и сансевиерия
      B(g, mat('concrete'), p.w * 0.7, p.h * 0.3, p.d * 0.7, 0, 0, 0, 0.01);
      const list = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.03 + (i % 3) * 0.03; list.push([0.05, p.h * (0.45 + (i % 4) * 0.08), 0.012, Math.cos(a) * r, p.h * 0.3, Math.sin(a) * r]); }
      MB(g, mat('green'), list); return g; },
    japandi(p, M) { const g = new THREE.Group(); // бонсай в низкой керамической чаше
      oval(g, mat('charcoal'), p.w * 0.9, p.d * 0.6, 0.1, 0);
      T(g, mat('walnut'), [[0, 0.1, 0], [0.05, 0.3, 0], [-0.04, 0.55, 0.02], [0.06, 0.8, 0]], 0.025, 16);
      for (const [x, y, z, s] of [[0.12, 0.62, 0, 0.18], [-0.1, 0.78, 0.03, 0.16], [0.06, 0.92, -0.02, 0.2]]) { const f = add(g, new THREE.SphereGeometry(1, 10, 6), mat('green'), x, y, z); f.scale.set(s, s * 0.35, s * 0.8); }
      return g; },
    organic(p, M) { const g = new THREE.Group(); // оливковое дерево в большом глиняном горшке
      L(g, mat('terracotta'), [[0, 0], [p.w * 0.32, 0], [p.w * 0.46, p.h * 0.18], [p.w * 0.4, p.h * 0.3], [p.w * 0.36, p.h * 0.3]], 0, 0, 0, 24);
      T(g, mat('walnut'), [[0, p.h * 0.28, 0], [0.03, p.h * 0.55, 0], [-0.02, p.h * 0.75, 0]], 0.02, 12);
      for (const [x, y, z, s] of [[0.1, 0.8, 0, 0.2], [-0.1, 0.88, 0.05, 0.18], [0, 0.97, -0.05, 0.22], [0.05, 0.72, 0.1, 0.15]]) { const f = add(g, new THREE.SphereGeometry(1, 10, 6), mat('fabric_sage'), x, p.h * y, z); f.scale.setScalar(s); }
      return g; },
  },
  art: {
    hitech(p, M) { const g = new THREE.Group(); B(g, mat('glass_smoked'), p.w, p.h, p.d, 0, 0, 0); MB(g, mat('chrome'), [[p.w * 0.6, 0.01, 0.005, 0, p.h * 0.4, p.d / 2], [0.01, p.h * 0.5, 0.005, p.w * 0.1, p.h * 0.2, p.d / 2]]); return g; },
    japandi(p, M) { const g = new THREE.Group(); // свиток с энсо
      const w = Math.min(p.w, 0.5); B(g, mat('linen'), w, p.h + 0.3, 0.004, 0, -0.15, 0);
      C(g, mat('walnut'), 0.01, 0.01, w + 0.06, 0, 0, 0, 8).rotation.z = PI / 2; g.children[g.children.length - 1].position.y = p.h + 0.15;
      const e = add(g, new THREE.TorusGeometry(w * 0.3, 0.012, 4, 24, PI * 1.8), mat('charcoal'), 0, p.h * 0.55, 0.004); e.rotation.z = 0.6; return g; },
    organic(p, M) { const g = new THREE.Group(); // арочный рельеф из «штукатурки»
      arch(g, mat('travertine'), Math.min(p.w, p.h), p.h, 0.03, 0, 0); oval(g, mat('terracotta'), 0.18, 0.18, 0.01, 0, 0, 0).rotation.x = PI / 2; g.children[1].position.set(0, p.h * 0.45, 0.02); return g; },
  },
  bath_counter: {
    hitech(p, M) { const g = new THREE.Group(); const half = p.w / 2; // прямоугольная раковина и хромированный настенный излив
      B(g, mat('gloss_white'), Math.min(0.46, half - 0.1), 0.02, p.d - 0.18, half / 2, p.h - 0.005, 0.02, 0.003);
      B(g, mat('chrome'), 0.02, 0.02, 0.2, half / 2, p.h + 0.22, -p.d / 2 + 0.1); return g; },
  },
  mirror: {
    hitech(p, M) { const g = new THREE.Group(); if (p.h > 1.0) return null; // безрамное зеркало с LED-линиями сверху и снизу
      B(g, smat('mirror'), p.w, p.h, 0.006, 0, 0, p.d / 2 - 0.003);
      MB(g, bulb(), [[p.w - 0.06, 0.01, 0.006, 0, 0.04, p.d / 2 + 0.001], [p.w - 0.06, 0.01, 0.006, 0, p.h - 0.05, p.d / 2 + 0.001]]); return g; },
  },
  ws_desk: {
    japandi(p, M) { const g = new THREE.Group(), wd = mat('ash'); // стол из ясеня на козлах-рейках
      B(g, wd, p.w, 0.03, p.d, 0, p.h - 0.03, 0, 0.004);
      for (const s of [-1, 1]) MB(g, wd, [[0.04, p.h - 0.03, 0.04, s * (p.w / 2 - 0.1), 0, -p.d / 2 + 0.06], [0.04, p.h - 0.03, 0.04, s * (p.w / 2 - 0.1), 0, p.d / 2 - 0.06], [0.03, 0.03, p.d - 0.12, s * (p.w / 2 - 0.1), 0.2, 0]]);
      B(g, wd, p.w - 0.24, 0.03, 0.03, 0, 0.2, 0); return g; },
    organic(p, M) { const g = new THREE.Group(); // стол со скруглёнными углами на изогнутых панелях
      B(g, mat('oak'), p.w, 0.035, p.d, 0, p.h - 0.035, 0, 0.015);
      for (const s of [-1, 1]) B(g, mat('oak'), 0.05, p.h - 0.035, p.d - 0.1, s * (p.w / 2 - 0.1), 0, 0, 0.024);
      return g; },
  },
  ws_chair: {
    hitech(p, M) { const g = new THREE.Group(), cm = mat('chrome'); // хромированная крестовина, сетчатая спинка с подголовником
      const list = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; list.push([0.025, 0.025, 0.3, Math.sin(a) * 0.14, 0.04, Math.cos(a) * 0.14]); }
      const star = MB(g, cm, list); star.rotation.y = 0.3;
      C(g, cm, 0.025, 0.025, 0.4, 0, 0.06, 0, 10);
      B(g, mat('black'), p.w * 0.78, 0.07, p.d * 0.75, 0, 0.46, 0.03, 0.02);
      B(g, mat('glass_smoked'), p.w * 0.72, 0.5, 0.02, 0, 0.58, -p.d * 0.33, 0.01);
      B(g, mat('black'), p.w * 0.4, 0.14, 0.05, 0, p.h - 0.14, -p.d * 0.35, 0.02);
      MB(g, cm, [[0.02, 0.22, 0.02, -p.w * 0.42, 0.48, 0], [0.02, 0.22, 0.02, p.w * 0.42, 0.48, 0], [0.04, 0.02, 0.28, -p.w * 0.42, 0.7, 0], [0.04, 0.02, 0.28, p.w * 0.42, 0.7, 0]]);
      return g; },
    japandi(p, M) { const g = new THREE.Group(), wd = mat('ash');
      legs4(g, wd, p.w * 0.75, p.d * 0.75, 0.45, 0.04, 0.018);
      B(g, mat('linen'), p.w * 0.75, 0.05, p.d * 0.72, 0, 0.45, 0, 0.02);
      B(g, wd, p.w * 0.7, 0.3, 0.025, 0, 0.62, -p.d * 0.33, 0.01); return g; },
    organic(p, M) { const g = new THREE.Group(); // круглое вращающееся кресло из букле
      C(g, mat('bronze'), 0.22, 0.24, 0.02, 0, 0, 0, 24); C(g, mat('bronze'), 0.025, 0.025, 0.38, 0, 0.02, 0, 10);
      oval(g, mat('fabric_beige'), p.w * 0.8, p.d * 0.8, 0.1, 0.4);
      backArc(g, mat('fabric_beige'), p.w * 0.8, p.d * 0.8, 0.07, 0.5, 0.3); return g; },
  },
};

// ---------- Новые предметы каталога ----------
export const NEW_ITEMS = {
  floor_cushion: { cat: 'living', grp: 'textile', name: 'Напольная подушка дзабутон', w: 0.6, d: 0.6, h: 0.12, mats: { main: 'linen' }, slots: { main: 'Ткань' },
    build(p, M) { const g = new THREE.Group(); B(g, M('main'), p.w, p.h, p.d, 0, 0, 0, Math.min(0.05, p.h / 2 - 0.005)); C(g, mat('charcoal'), 0.012, 0.012, 0.005, 0, p.h - 0.002, 0, 8); return g; } },
  ikebana: { cat: 'decor', grp: 'decor', name: 'Икебана в керамической чаше', w: 0.3, d: 0.2, h: 0.55, mats: { main: 'charcoal' }, slots: { main: 'Чаша' },
    build(p, M) { const g = new THREE.Group(); oval(g, M('main'), p.w, p.d, 0.06, 0);
      T(g, mat('walnut'), [[0, 0.05, 0], [0.04, 0.25, 0], [0.12, p.h, 0.02]], 0.006, 10); T(g, mat('walnut'), [[0, 0.05, 0], [-0.05, 0.3, 0.01], [-0.06, p.h * 0.7, 0]], 0.005, 8);
      for (const [x, y] of [[0.12, p.h], [-0.06, p.h * 0.7], [0.05, p.h * 0.5]]) add(g, new THREE.SphereGeometry(0.03, 8, 6), mat('terracotta'), x, y, 0);
      return g; } },
  bonsai: { cat: 'decor', grp: 'plants', name: 'Бонсай', w: 0.35, d: 0.25, h: 0.4, mats: { main: 'charcoal' }, slots: { main: 'Чаша' },
    build(p, M) { return STYLE_BUILDS.plant.japandi({ ...p, h: p.h }, M); } },
  shoji_screen: { cat: 'living', grp: 'decor', name: 'Ширма-сёдзи', w: 1.2, d: 0.04, h: 1.7, mats: { main: 'ash' }, slots: { main: 'Рама' },
    build(p, M) { const g = new THREE.Group(); const n = 3, pw = p.w / n;
      for (let i = 0; i < n; i++) { const x = -p.w / 2 + pw * (i + 0.5);
        B(g, mat('linen'), pw - 0.04, p.h - 0.06, 0.004, x, 0.03, 0);
        const list = [[0.025, p.h, 0.025, x - pw / 2 + 0.0125, 0, 0], [0.025, p.h, 0.025, x + pw / 2 - 0.0125, 0, 0], [pw, 0.025, 0.025, x, 0, 0], [pw, 0.025, 0.025, x, p.h - 0.025, 0], [0.01, p.h, 0.015, x, 0, 0]];
        for (let j = 1; j < 6; j++) list.push([pw, 0.01, 0.015, x, (p.h / 6) * j, 0]);
        MB(g, M('main'), list); }
      return g; } },
  paper_lamp: { cat: 'decor', grp: 'light', name: 'Бумажный напольный фонарь', w: 0.45, d: 0.45, h: 0.9, mats: { main: 'ash' }, slots: { main: 'Основание' },
    build(p, M) { const g = new THREE.Group(); C(g, M('main'), p.w * 0.25, p.w * 0.3, 0.04, 0, 0, 0, 16);
      const o = L(g, bulb(), [[0.03, 0], [p.w * 0.4, 0.04], [p.w * 0.5, (p.h - 0.04) * 0.5], [p.w * 0.4, p.h - 0.08], [0.03, p.h - 0.04]], 0, 0.04, 0, 20); o.userData.noShadow = true; return g; } },
  vase: { cat: 'decor', grp: 'decor', name: 'Ваза глиняная', w: 0.22, d: 0.22, h: 0.45, mats: { main: 'terracotta' }, slots: { main: 'Глина' },
    build(p, M) { const g = new THREE.Group(); L(g, M('main'), [[0, 0], [p.w * 0.3, 0], [p.w * 0.5, p.h * 0.35], [p.w * 0.25, p.h * 0.8], [p.w * 0.2, p.h], [p.w * 0.17, p.h]], 0, 0, 0, 20); return g; } },
  books: { cat: 'decor', grp: 'decor', name: 'Стопка книг', w: 0.3, d: 0.22, h: 0.12, mats: { main: 'linen' }, slots: { main: 'Обложки' },
    build(p, M) { const g = new THREE.Group(); const ks = ['book1', 'book2', 'book3']; const n = Math.max(2, Math.round(p.h / 0.035)), t = p.h / n;
      for (let i = 0; i < n; i++) { const b = B(g, smat(ks[i % 3]), p.w - (i % 2) * 0.03, t - 0.002, p.d - (i % 3) * 0.02, 0, i * t); b.rotation.y = (i % 3 - 1) * 0.08; }
      return g; } },
  wave_shelf: { cat: 'living', grp: 'storage', name: 'Стеллаж с волнистыми полками', w: 1.0, d: 0.32, h: 1.6, mats: { main: 'oak' }, slots: { main: 'Дерево' },
    build(p, M) { const g = new THREE.Group(); const n = 4;
      for (const s of [-1, 1]) B(g, M('main'), 0.03, p.h, p.d, s * (p.w / 2 - 0.015), 0, 0, 0.012);
      for (let i = 0; i < n; i++) { const s = new THREE.Shape(), w = p.w - 0.06, a = 0.04;
        s.moveTo(-w / 2, -p.d / 2); for (let k = 0; k <= 16; k++) { const x = -w / 2 + (w * k) / 16; s.lineTo(x, p.d / 2 - a + Math.sin((k / 16) * PI * 3) * a); } s.lineTo(w / 2, -p.d / 2); s.lineTo(-w / 2, -p.d / 2);
        const o = add(g, new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }), M('main'), 0, 0.15 + i * ((p.h - 0.2) / (n - 1)), 0); o.rotation.x = PI / 2; }
      return g; } },
  arch_mirror: { cat: 'hall', grp: 'decor', name: 'Арочное зеркало', w: 0.6, d: 0.03, h: 1.6, elev: 0.1, mats: { main: 'bronze' }, slots: { main: 'Рама' },
    build(p, M) { const g = new THREE.Group(); arch(g, M('main'), p.w, p.h, p.d * 0.6, 0, -p.d * 0.2); arch(g, smat('mirror'), p.w - 0.04, p.h - 0.02, 0.006, 0.02, p.d * 0.15); return g; } },
  pebble_table: { cat: 'living', grp: 'living', name: 'Столик-галька из травертина', w: 0.9, d: 0.6, h: 0.35, mats: { main: 'travertine' }, slots: { main: 'Камень' },
    build(p, M) { const g = new THREE.Group(); pebble(g, M('main'), p.w, p.d, p.h, 0); return g; } },
  round_rug: { cat: 'decor', grp: 'textile', name: 'Ковёр круглый', w: 1.8, d: 1.8, h: 0.012, mats: { main: 'fabric_beige' }, slots: { main: 'Цвет' },
    build(p, M) { const g = new THREE.Group(); oval(g, M('main'), p.w, p.d, p.h, 0, 0, 0, 48); oval(g, mat('linen'), p.w * 0.7, p.d * 0.7, p.h + 0.001, 0, 0, 0, 48); return g; } },
  slat_panel: { cat: 'living', grp: 'decor', name: 'Реечная стеновая панель', w: 1.2, d: 0.04, h: 2.4, mats: { main: 'oak' }, slots: { main: 'Рейки' },
    build(p, M) { const g = new THREE.Group(); B(g, mat('charcoal'), p.w, p.h, 0.01, 0, 0, -p.d / 2 + 0.005);
      const n = Math.max(2, Math.round(p.w / 0.05)), list = []; for (let i = 0; i < n; i++) list.push([0.028, p.h, p.d - 0.01, -p.w / 2 + 0.014 + i * ((p.w - 0.028) / (n - 1)), 0, 0.005]);
      MB(g, M('main'), list); return g; } },
  sculpt_lamp: { cat: 'decor', grp: 'light', name: 'Скульптурная настольная лампа', w: 0.3, d: 0.3, h: 0.5, mats: { main: 'travertine' }, slots: { main: 'Основание' },
    build(p, M) { const g = new THREE.Group(); L(g, M('main'), [[0, 0], [p.w * 0.35, 0], [p.w * 0.2, p.h * 0.3], [p.w * 0.12, p.h * 0.55], [0, p.h * 0.6]], 0, 0, 0, 20);
      add(g, new THREE.SphereGeometry(p.w * 0.45, 20, 12), bulb(), 0, p.h - p.w * 0.45, 0).userData.noShadow = true; return g; } },
  blinds: { cat: 'living', grp: 'textile', name: 'Рулонная штора', w: 1.2, d: 0.06, h: 1.5, elev: 0.9, mats: { main: 'linen' }, slots: { main: 'Ткань' },
    build(p, M) { return STYLE_BUILDS.curtain.hitech(p, (s) => M(s)); } },
  olive_tree: { cat: 'decor', grp: 'plants', name: 'Оливковое дерево в глиняном горшке', w: 0.55, d: 0.55, h: 1.7, mats: { main: 'terracotta' }, slots: { main: 'Горшок' },
    build(p, M) { return STYLE_BUILDS.plant.organic(p, M); } },
};

/** Подключить модели стилей к каталогу: модель «Модерн» остаётся исходной, остальные — варианты styleVariant. */
export function installStyleAssets(CATALOG) {
  for (const [k, alts] of Object.entries(STYLE_BUILDS)) {
    const c = CATALOG[k]; if (!c) continue;
    const base = c.build;
    c.build = function (p, M, opt) {
      const b = base.call(this, p, M, opt);
      const hasVariants = b.children.some((o) => o.userData.styleVariant);
      let g = b;
      if (!hasVariants) {
        g = new THREE.Group();
        const lights = []; b.traverse((o) => { if (o.isLight) lights.push(o); });
        for (const l of lights) g.add(l); // свет — один на предмет, вне вариантов
        b.userData.styleVariant = 'modern'; g.add(b);
      }
      for (const [st, f] of Object.entries(alts)) {
        if (g.children.some((o) => o.userData.styleVariant === st)) continue;
        const v = f(p, M, opt); if (!v) continue;
        v.userData.styleVariant = st; g.add(v);
      }
      return g;
    };
  }
  for (const [k, it] of Object.entries(NEW_ITEMS)) if (!CATALOG[k]) CATALOG[k] = it;
}
