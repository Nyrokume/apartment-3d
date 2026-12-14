// Каталог параметрической low-poly мебели.
// Каждый предмет строится в локальной системе: центр footprint на полу (y=0 — низ предмета, с учётом elev),
// лицевая сторона смотрит в +Z. Размеры w (ширина, X), d (глубина, Z), h (высота, Y) — в метрах.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat, smat } from './textures.js';
import { installStyleAssets } from './styleAssets.js';

const geo = (w, h, d, r) => (r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.max(0.001, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001))) : new THREE.BoxGeometry(w, h, d));
function box(g, m, w, h, d, x = 0, y = 0, z = 0, r = 0) {
  const mesh = new THREE.Mesh(geo(w, h, d, r), m); mesh.position.set(x, y + h / 2, z); g.add(mesh); return mesh;
}
function cyl(g, m, rt, rb, h, x = 0, y = 0, z = 0, seg = 24) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); mesh.position.set(x, y + h / 2, z); g.add(mesh); return mesh;
}
function legs(g, m, w, d, h, inset = 0.05, r = 0.018) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, m, r, r * 0.8, h, sx * (w / 2 - inset), 0, sz * (d / 2 - inset), 10);
}
// Плоская «таблетка» (прямоугольник со скруглёнными торцами радиуса w/2) в плоскости XY, лицом в +Z.
function pill(g, m, w, h, y, z) {
  const r = Math.min(w, h) / 2, sh = new THREE.Shape(), hy = h / 2 - r;
  sh.moveTo(-w / 2, -hy); sh.lineTo(-w / 2, hy); sh.absarc(0, hy, r, Math.PI, 0, true); sh.lineTo(w / 2, -hy); sh.absarc(0, -hy, r, 0, Math.PI, true);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(sh, 16), m); mesh.position.set(0, y + h / 2, z); g.add(mesh); return mesh;
}
function variant(g, name) { const v = new THREE.Group(); v.userData.styleVariant = name; g.add(v); return v; }
function lampLight(g, y, intensity = 0.6, dist = 3.5) {
  const l = new THREE.PointLight(0xffd6a0, intensity, dist, 2); l.position.set(0, y, 0); l.userData.lamp = true; g.add(l); return l;
}

export const CATEGORIES = [
  { id: 'living', name: 'Комната' },
  { id: 'kitchen', name: 'Кухня' },
  { id: 'hall', name: 'Прихожая' },
  { id: 'bath', name: 'Санузел' },
  { id: 'decor', name: 'Свет и декор' },
  { id: 'workspace', name: 'Рабочее место' },
];

export const CATALOG = {
  // ---------- Комната ----------
  sofa: { cat: 'living', name: 'Диван', w: 2.0, d: 0.9, h: 0.8, mats: { main: 'fabric_beige', accent: 'black' }, slots: { main: 'Обивка', accent: 'Ножки' },
    build(p, M) {
      const g = new THREE.Group(), arm = 0.12, legH = 0.12;
      legs(g, M('accent'), p.w, p.d, legH, 0.08, 0.02);
      box(g, M('main'), p.w, 0.24, p.d, 0, legH, 0, 0.04);
      const n = p.w > 1.7 ? 3 : 2, cw = (p.w - 2 * arm) / n;
      for (let i = 0; i < n; i++) box(g, M('main'), cw - 0.01, 0.15, p.d - 0.26, -p.w / 2 + arm + cw * (i + 0.5), legH + 0.24, 0.1, 0.05);
      box(g, M('main'), p.w - 2 * arm, p.h - legH - 0.24, 0.22, 0, legH + 0.24, -p.d / 2 + 0.11, 0.06);
      for (const s of [-1, 1]) box(g, M('main'), arm, Math.min(0.58, p.h) - legH, p.d, s * (p.w / 2 - arm / 2), legH, 0, 0.05);
      box(g, mat('terracotta'), 0.42, 0.4, 0.12, -p.w / 2 + arm + 0.3, legH + 0.36, -p.d / 2 + 0.3, 0.05).rotation.x = -0.25;
      return g;
    } },
  armchair: { cat: 'living', name: 'Кресло', w: 0.82, d: 0.84, h: 0.78, mats: { main: 'fabric_sage', accent: 'oak' }, slots: { main: 'Обивка', accent: 'Ножки' },
    build(p, M) {
      const g = new THREE.Group();
      legs(g, M('accent'), p.w, p.d, 0.14, 0.08, 0.022);
      box(g, M('main'), p.w, 0.3, p.d, 0, 0.14, 0, 0.08);
      box(g, M('main'), p.w, p.h - 0.14, 0.2, 0, 0.14, -p.d / 2 + 0.1, 0.08);
      for (const s of [-1, 1]) box(g, M('main'), 0.14, 0.42, p.d, s * (p.w / 2 - 0.07), 0.14, 0, 0.06);
      return g;
    } },
  lounge_chair: { cat: 'living', name: 'Лаунж-кресло', w: 0.75, d: 0.85, h: 0.82, mats: { main: 'fabric_beige', accent: 'oak' }, slots: { main: 'Обивка', accent: 'Каркас' },
    build(p, M) {
      const g = new THREE.Group();
      for (const s of [-1, 1]) {
        box(g, M('accent'), 0.04, 0.04, p.d, s * (p.w / 2 - 0.03), 0.0, 0, 0.01);
        box(g, M('accent'), 0.04, 0.5, 0.04, s * (p.w / 2 - 0.03), 0.0, p.d / 2 - 0.1, 0.01);
        box(g, M('accent'), 0.04, 0.04, p.d * 0.75, s * (p.w / 2 - 0.03), 0.5, 0.05, 0.01);
      }
      box(g, M('main'), p.w - 0.1, 0.12, p.d * 0.7, 0, 0.3, 0.06, 0.05).rotation.x = 0.08;
      const back = box(g, M('main'), p.w - 0.1, p.h - 0.25, 0.12, 0, 0.32, -p.d / 2 + 0.16, 0.05);
      back.rotation.x = -0.28;
      return g;
    } },
  bed: { cat: 'living', name: 'Кровать двуспальная', w: 1.6, d: 2.1, h: 1.0, mats: { main: 'fabric_beige', accent: 'linen' }, slots: { main: 'Каркас', accent: 'Текстиль' },
    build(p, M) {
      const g = new THREE.Group();
      legs(g, mat('black'), p.w, p.d, 0.08, 0.1, 0.025);
      box(g, M('main'), p.w, 0.28, p.d - 0.08, 0, 0.08, 0.04, 0.04);
      box(g, mat('white'), p.w - 0.08, 0.2, p.d - 0.2, 0, 0.36, 0.06, 0.06);
      box(g, M('accent'), p.w - 0.02, 0.06, (p.d - 0.2) * 0.62, 0, 0.53, p.d / 2 - (p.d - 0.2) * 0.31 - 0.08, 0.03);
      box(g, M('accent'), p.w + 0.02, 0.02, 0.4, 0, 0.555, p.d / 2 - 0.45, 0.01).material = mat('fabric_graphite');
      const pw = (p.w - 0.2) / 2;
      for (const s of [-1, 1]) box(g, mat('white'), pw, 0.14, 0.38, s * (pw / 2 + 0.03), 0.56, -p.d / 2 + 0.38, 0.06);
      box(g, M('main'), p.w + 0.04, p.h - 0.04, 0.1, 0, 0.04, -p.d / 2 + 0.05, 0.05);
      box(g, mat('fabric_graphite'), p.w - 0.1, p.h - 0.5, 0.03, 0, 0.45, -p.d / 2 + 0.11, 0.015); // мягкая панель изголовья
      return g;
    } },
  bed_single: { cat: 'living', name: 'Кровать односпальная', w: 0.9, d: 2.05, h: 0.9, mats: { main: 'oak_light', accent: 'linen' }, slots: { main: 'Каркас', accent: 'Текстиль' },
    build(p, M) { return CATALOG.bed.build(p, M); } },
  nightstand: { cat: 'living', name: 'Прикроватная тумба', w: 0.45, d: 0.4, h: 0.5, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Корпус', accent: 'Ножки' },
    build(p, M) {
      const g = new THREE.Group();
      legs(g, M('accent'), p.w, p.d, 0.15, 0.04, 0.012);
      box(g, M('main'), p.w, p.h - 0.15, p.d, 0, 0.15, 0, 0.01);
      box(g, M('accent'), p.w * 0.4, 0.012, 0.01, 0, 0.15 + (p.h - 0.15) * 0.6, p.d / 2 + 0.003);
      return g;
    } },
  wardrobe: { cat: 'living', name: 'Шкаф', w: 1.8, d: 0.6, h: 2.4, mats: { main: 'cashmere', accent: 'black' }, slots: { main: 'Фасады', accent: 'Ручки/цоколь' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('accent'), p.w - 0.04, 0.08, p.d - 0.06, 0, 0, -0.02);
      box(g, M('main'), p.w, p.h - 0.08, p.d, 0, 0.08, 0);
      const n = Math.max(1, Math.round(p.w / 0.5)), dw = p.w / n;
      for (let i = 1; i < n; i++) box(g, mat('graphite'), 0.006, p.h - 0.1, 0.01, -p.w / 2 + dw * i, 0.09, p.d / 2);
      for (let i = 0; i < n; i++) {
        const left = i % 2 === 0; const x = -p.w / 2 + dw * i + (left ? dw - 0.05 : 0.05);
        box(g, M('accent'), 0.015, 0.5, 0.02, x, 0.95, p.d / 2 + 0.01);
      }
      return g;
    } },
  tv_unit: { cat: 'living', name: 'ТВ-тумба', w: 1.6, d: 0.42, h: 0.5, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Корпус', accent: 'Ножки' },
    build(p, M) {
      const g = new THREE.Group();
      legs(g, M('accent'), p.w, p.d, 0.12, 0.06, 0.014);
      box(g, M('main'), p.w, p.h - 0.12, p.d, 0, 0.12, 0, 0.01);
      const n = Math.max(2, Math.round(p.w / 0.5));
      for (let i = 1; i < n; i++) box(g, mat('graphite'), 0.005, p.h - 0.14, 0.01, -p.w / 2 + (p.w / n) * i, 0.13, p.d / 2);
      return g;
    } },
  tv: { cat: 'living', name: 'Телевизор настенный', w: 1.1, d: 0.05, h: 0.64, elev: 1.0, mats: { main: 'black' }, slots: { main: 'Рамка' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, p.h, p.d, 0, 0, 0, 0.005);
      box(g, smat('screen'), p.w - 0.02, p.h - 0.02, 0.005, 0, 0.01, p.d / 2);
      return g;
    } },
  coffee_table: { cat: 'living', name: 'Журнальный столик', w: 0.6, d: 0.6, h: 0.42, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Столешница', accent: 'Опора' },
    build(p, M) {
      const g = new THREE.Group();
      const top = cyl(g, M('main'), p.w / 2, p.w / 2, 0.035, 0, p.h - 0.035, 0, 40); top.scale.z = p.d / p.w;
      cyl(g, M('accent'), 0.05, 0.05, p.h - 0.05, 0, 0.02, 0, 16);
      cyl(g, M('accent'), p.w * 0.28, p.w * 0.3, 0.02, 0, 0, 0, 32);
      return g;
    } },
  side_table: { cat: 'living', name: 'Приставной столик', w: 0.4, d: 0.4, h: 0.5, mats: { main: 'black', accent: 'oak' }, slots: { main: 'Каркас', accent: 'Столешница' },
    build(p, M) {
      const g = new THREE.Group();
      cyl(g, M('accent'), p.w / 2, p.w / 2, 0.025, 0, p.h - 0.025, 0, 32);
      cyl(g, M('main'), 0.015, 0.015, p.h - 0.03, 0, 0, 0, 8);
      cyl(g, M('main'), p.w * 0.35, p.w * 0.35, 0.015, 0, 0, 0, 32);
      return g;
    } },
  desk: { cat: 'living', name: 'Рабочий стол', w: 1.2, d: 0.6, h: 0.75, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Столешница', accent: 'Опоры' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, 0.03, p.d, 0, p.h - 0.03, 0, 0.005);
      for (const s of [-1, 1]) {
        box(g, M('accent'), 0.03, p.h - 0.03, 0.03, s * (p.w / 2 - 0.05), 0, p.d / 2 - 0.05);
        box(g, M('accent'), 0.03, p.h - 0.03, 0.03, s * (p.w / 2 - 0.05), 0, -p.d / 2 + 0.05);
        box(g, M('accent'), 0.03, 0.03, p.d - 0.1, s * (p.w / 2 - 0.05), p.h - 0.06, 0);
      }
      box(g, M('accent'), p.w - 0.1, 0.03, 0.03, 0, p.h - 0.06, -p.d / 2 + 0.05);
      box(g, mat('graphite'), 0.5, 0.012, 0.25, 0.1, p.h, 0.05, 0.004);
      return g;
    } },
  office_chair: { cat: 'living', name: 'Рабочее кресло', w: 0.58, d: 0.58, h: 0.95, mats: { main: 'fabric_graphite', accent: 'black' }, slots: { main: 'Обивка', accent: 'Каркас' },
    build(p, M) {
      const g = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2, leg = box(g, M('accent'), 0.03, 0.03, p.w / 2 - 0.02, Math.sin(a) * p.w / 4, 0.03, Math.cos(a) * p.w / 4);
        leg.rotation.y = a; cyl(g, M('accent'), 0.022, 0.022, 0.03, Math.sin(a) * (p.w / 2 - 0.03), 0, Math.cos(a) * (p.w / 2 - 0.03), 8);
      }
      cyl(g, mat('chrome'), 0.022, 0.022, 0.38, 0, 0.06, 0, 10);
      box(g, M('main'), p.w - 0.08, 0.08, p.d - 0.1, 0, 0.44, 0.02, 0.035);
      const b = box(g, M('main'), p.w - 0.1, p.h - 0.55, 0.06, 0, 0.55, -p.d / 2 + 0.06, 0.03); b.rotation.x = -0.1;
      return g;
    } },
  bookshelf: { cat: 'living', name: 'Стеллаж', w: 1.1, d: 0.35, h: 1.6, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Полки', accent: 'Каркас' },
    build(p, M) {
      const g = new THREE.Group(), n = Math.max(2, Math.round(p.h / 0.38));
      for (const s of [-1, 1]) box(g, M('accent'), 0.025, p.h, p.d, s * (p.w / 2 - 0.0125), 0, 0);
      for (let i = 0; i <= n; i++) {
        const y = Math.min(p.h - 0.025, 0.05 + i * (p.h - 0.075) / n);
        box(g, M('main'), p.w - 0.05, 0.025, p.d - 0.02, 0, y, 0);
        if (i < n) {
          let x = -p.w / 2 + 0.06 + (i % 2) * 0.2; const books = ['book1', 'book2', 'book3'];
          for (let k = 0; k < 5 && x < p.w / 2 - 0.3; k++) {
            const bh = 0.2 + ((i * 7 + k * 3) % 5) * 0.025; box(g, smat(books[(i + k) % 3]), 0.035, bh, p.d * 0.7, x, y + 0.025, 0); x += 0.04;
          }
          if (i % 2 === 0) box(g, mat('ceramic'), 0.12, 0.16, 0.12, p.w / 2 - 0.2, y + 0.025, 0, 0.04);
        }
      }
      return g;
    } },
  curtain: { cat: 'living', name: 'Шторы', cutHide: true, w: 2.4, d: 0.08, h: 2.6, mats: { main: 'linen', accent: 'black' }, slots: { main: 'Ткань', accent: 'Карниз' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('accent'), p.w, 0.025, 0.025, 0, p.h - 0.03, 0);
      const pw = p.w * 0.22, folds = 6;
      for (const s of [-1, 1]) for (let i = 0; i < folds; i++) {
        const x = s * (p.w / 2 - pw / 2 - pw / 2 + (i + 0.5) * pw / folds);
        box(g, M('main'), pw / folds + 0.01, p.h - 0.06, 0.02, x, 0.02, (i % 2 ? 0.015 : -0.015));
      }
      return g;
    } },
  radiator: { cat: 'living', name: 'Радиатор', w: 1.4, d: 0.08, h: 0.5, elev: 0.15, mats: { main: 'white' }, slots: { main: 'Цвет' },
    build(p, M) {
      const g = new THREE.Group(), n = Math.round(p.w / 0.08);
      for (let i = 0; i < n; i++) box(g, M('main'), 0.06, p.h, p.d, -p.w / 2 + 0.04 + i * (p.w - 0.08) / Math.max(1, n - 1), 0, 0, 0.01);
      return g;
    } },

  // ---------- Кухня ----------
  k_base: { cat: 'kitchen', name: 'Нижний модуль', w: 0.6, d: 0.6, h: 0.9, mats: { main: 'oak_light', accent: 'graphite' }, slots: { main: 'Фасады', accent: 'Столешница' },
    build(p, M, opt = {}) {
      const g = new THREE.Group();
      box(g, mat('black'), p.w, 0.1, p.d - 0.08, 0, 0, -0.04);
      box(g, M('main'), p.w - 0.004, p.h - 0.14, p.d - 0.02, 0, 0.1, -0.01);
      box(g, M('accent'), p.w, 0.038, p.d + 0.02, 0, p.h - 0.038, 0, 0.003); // столешница 38 мм со скруглённой кромкой
      box(g, mat('black'), p.w, 0.006, 0.006, 0, p.h - 0.044, p.d / 2 + 0.004); // теневой шов под кромкой
      if (!opt.noDrawers) for (const k of [0.33, 0.62]) box(g, mat('graphite'), p.w - 0.01, 0.004, 0.01, 0, 0.1 + (p.h - 0.14) * k, p.d / 2 - 0.015);
      box(g, mat('black'), p.w - 0.004, 0.018, 0.012, 0, p.h - 0.082, p.d / 2 - 0.016); // фасады без ручек: J-профиль
      box(g, mat('concrete'), p.w, 0.55, 0.01, 0, p.h, -p.d / 2 + 0.005); // фартук (микроцемент) до верхних шкафов
      return g;
    } },
  k_sink: { cat: 'kitchen', name: 'Модуль с мойкой', w: 0.8, d: 0.6, h: 0.9, mats: { main: 'oak_light', accent: 'graphite' }, slots: { main: 'Фасады', accent: 'Столешница' },
    build(p, M) {
      const g = CATALOG.k_base.build(p, M, { noDrawers: true });
      box(g, mat('graphite'), 0.003, p.h - 0.16, 0.01, 0, 0.1, p.d / 2 - 0.015);
      box(g, mat('black'), Math.min(0.55, p.w - 0.2), 0.01, 0.4, 0, p.h - 0.005, 0.02, 0.02);
      cyl(g, mat('black'), 0.015, 0.02, 0.3, 0, p.h, -p.d / 2 + 0.1, 12);
      const spout = box(g, mat('black'), 0.025, 0.025, 0.2, 0, p.h + 0.28, -p.d / 2 + 0.19); spout.rotation.x = 0.2;
      return g;
    } },
  k_hob: { cat: 'kitchen', name: 'Модуль с варочной панелью', w: 0.8, d: 0.6, h: 0.9, mats: { main: 'oak_light', accent: 'graphite' }, slots: { main: 'Фасады', accent: 'Столешница' },
    build(p, M) {
      const g = CATALOG.k_base.build(p, M, { noDrawers: true });
      box(g, smat('screen'), Math.min(0.6, p.w - 0.1), 0.008, 0.5, 0, p.h, 0.0, 0.01);
      box(g, smat('screen'), p.w - 0.06, 0.45, 0.012, 0, 0.32, p.d / 2 - 0.01);
      box(g, mat('graphite'), p.w - 0.06, 0.04, 0.01, 0, 0.8, p.d / 2 - 0.01);
      return g;
    } },
  k_tall: { cat: 'kitchen', name: 'Пенал / холодильник', w: 0.6, d: 0.62, h: 2.2, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Фасады', accent: 'Ручки' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, mat('black'), p.w, 0.1, p.d - 0.08, 0, 0, -0.04);
      // встроенный холодильник: фасад в одной плоскости с нижними модулями (их фасад на d/2 − 0.02 от центра 0.6-модуля)
      box(g, M('main'), p.w - 0.004, p.h - 0.1, p.d - 0.04, 0, 0.1, -0.02);
      box(g, mat('graphite'), p.w - 0.01, 0.005, 0.01, 0, 0.1 + (p.h - 0.1) * 0.38, p.d / 2 - 0.035);
      box(g, M('accent'), 0.014, p.h - 0.3, 0.012, p.w / 2 - 0.009, 0.2, p.d / 2 - 0.04); // вертикальный профиль вместо ручек
      return g;
    } },
  k_wall: { cat: 'kitchen', name: 'Верхний модуль', w: 0.8, d: 0.35, h: 0.72, elev: 1.45, mats: { main: 'white', accent: 'black' }, slots: { main: 'Фасады', accent: 'Подсветка/ручки' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, p.h, p.d, 0, 0, 0);
      const n = Math.max(1, Math.round(p.w / 0.5));
      for (let i = 1; i < n; i++) box(g, mat('graphite'), 0.004, p.h - 0.01, 0.01, -p.w / 2 + (p.w / n) * i, 0.005, p.d / 2);
      box(g, smat('lampOn'), p.w - 0.04, 0.01, 0.03, 0, -0.005, p.d / 2 - 0.06);
      return g;
    } },
  k_hood: { cat: 'kitchen', name: 'Вытяжка', w: 0.6, d: 0.45, h: 0.38, elev: 1.6, mats: { main: 'black' }, slots: { main: 'Корпус' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, 0.08, p.d, 0, 0, 0, 0.01);
      box(g, M('main'), p.w * 0.45, p.h - 0.08, p.d * 0.55, 0, 0.08, -p.d * 0.2);
      return g;
    } },
  dining_table: { cat: 'kitchen', name: 'Обеденный стол', w: 1.1, d: 0.75, h: 0.75, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Столешница', accent: 'Опоры' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, 0.035, p.d, 0, p.h - 0.035, 0, 0.01);
      legs(g, M('accent'), p.w, p.d, p.h - 0.035, 0.08, 0.02);
      return g;
    } },
  dining_round: { cat: 'kitchen', name: 'Стол круглый', w: 1.0, d: 1.0, h: 0.75, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Столешница', accent: 'Опора' },
    build(p, M) {
      const g = new THREE.Group();
      const t = cyl(g, M('main'), p.w / 2, p.w / 2, 0.035, 0, p.h - 0.035, 0, 48); t.scale.z = p.d / p.w;
      cyl(g, M('accent'), 0.06, 0.06, p.h - 0.05, 0, 0.02, 0, 16); cyl(g, M('accent'), 0.25, 0.27, 0.025, 0, 0, 0, 32);
      return g;
    } },
  chair: { cat: 'kitchen', name: 'Стул', w: 0.45, d: 0.48, h: 0.82, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Сиденье', accent: 'Каркас' },
    build(p, M) {
      const g = new THREE.Group();
      legs(g, M('accent'), p.w, p.d, 0.44, 0.04, 0.012);
      box(g, M('main'), p.w, 0.035, p.d, 0, 0.44, 0, 0.012);
      for (const s of [-1, 1]) box(g, M('accent'), 0.022, p.h - 0.44, 0.022, s * (p.w / 2 - 0.04), 0.44, -p.d / 2 + 0.04);
      const b = box(g, M('main'), p.w - 0.04, 0.16, 0.025, 0, p.h - 0.2, -p.d / 2 + 0.03, 0.01); b.rotation.x = -0.08;
      return g;
    } },

  // ---------- Прихожая / хранение ----------
  bench: { cat: 'hall', name: 'Банкетка', w: 0.9, d: 0.35, h: 0.46, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Сиденье', accent: 'Опоры' },
    build(p, M) {
      const g = new THREE.Group();
      for (const s of [-1, 1]) { box(g, M('accent'), 0.02, p.h - 0.04, p.d - 0.04, s * (p.w / 2 - 0.06), 0, 0); }
      box(g, M('main'), p.w, 0.035, p.d, 0, p.h - 0.075, 0, 0.008);
      box(g, mat('fabric_graphite'), p.w - 0.04, 0.04, p.d - 0.03, 0, p.h - 0.04, 0, 0.015);
      box(g, M('main'), p.w - 0.15, 0.02, p.d - 0.06, 0, 0.12, 0);
      return g;
    } },
  coat_rack: { cat: 'hall', name: 'Вешалка настенная', w: 0.8, d: 0.06, h: 0.12, elev: 1.62, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Планка', accent: 'Крючки' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, p.h, 0.025, 0, 0, -p.d / 2 + 0.0125);
      const n = Math.max(2, Math.round(p.w / 0.16));
      for (let i = 0; i < n; i++) cyl(g, M('accent'), 0.012, 0.012, 0.06, -p.w / 2 + (i + 0.5) * p.w / n, p.h / 2 - 0.03, 0.0, 8).rotation.x = Math.PI / 2;
      return g;
    } },
  mirror: { cat: 'hall', name: 'Зеркало', w: 0.5, d: 0.03, h: 1.4, elev: 0.5, mats: { main: 'black' }, slots: { main: 'Рама' },
    build(p, M) {
      const g = new THREE.Group();
      if (p.h <= 1.0) { // зеркало санузла с подсветкой; форма по стилю
        const m = variant(g, 'modern'); // прямоугольное, парит на основании, LED по контуру
        box(m, smat('lampOn'), p.w, p.h, 0.004, 0, 0, -p.d / 2 + 0.002);
        box(m, M('main'), p.w - 0.04, p.h - 0.04, p.d - 0.004, 0, 0.02, 0.002);
        box(m, smat('mirror'), p.w - 0.03, p.h - 0.03, 0.005, 0, 0.015, p.d / 2);
        const r = Math.min(p.w, p.h) / 2;
        const j = variant(g, 'japandi'); // круглое в тонкой раме из ясеня, тёплый ореол
        for (const [mm, rr, z, t] of [[smat('lampOn'), r, -p.d / 2 + 0.003, 0.004], [mat('ash'), r - 0.02, 0, p.d - 0.006], [smat('mirror'), r - 0.035, p.d / 2 - 0.001, 0.004]]) {
          const c = cyl(j, mm, rr, rr, t, 0, 0, 0, 40); c.rotation.x = Math.PI / 2; c.position.set(0, p.h / 2, z);
        }
        const o = variant(g, 'organic'); // «таблетка» со скруглёнными торцами, ореол
        pill(o, smat('lampOn'), p.w - 0.06, p.h, 0, -p.d / 2 + 0.004);
        pill(o, smat('mirror'), p.w - 0.1, p.h - 0.04, 0.02, p.d / 2 - 0.002);
      } else {
        box(g, M('main'), p.w, p.h, p.d, 0, 0, 0, 0.01);
        box(g, smat('mirror'), p.w - 0.03, p.h - 0.03, 0.005, 0, 0.015, p.d / 2);
      }
      return g;
    } },
  shoe_cabinet: { cat: 'hall', name: 'Обувница', w: 0.9, d: 0.3, h: 0.9, mats: { main: 'cashmere', accent: 'black' }, slots: { main: 'Корпус', accent: 'Ручки' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, p.h, p.d, 0, 0, 0, 0.008);
      box(g, mat('graphite'), 0.004, p.h - 0.04, 0.01, 0, 0.02, p.d / 2);
      for (const s of [-1, 1]) box(g, M('accent'), 0.012, 0.18, 0.015, s * 0.04, p.h - 0.28, p.d / 2 + 0.008);
      return g;
    } },
  shelf_rack: { cat: 'hall', name: 'Стеллаж для хранения', w: 1.2, d: 0.45, h: 2.2, mats: { main: 'white', accent: 'black' }, slots: { main: 'Полки', accent: 'Стойки' },
    build(p, M) {
      const g = new THREE.Group(), n = 5;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, M('accent'), 0.025, p.h, 0.025, sx * (p.w / 2 - 0.0125), 0, sz * (p.d / 2 - 0.0125));
      for (let i = 0; i < n; i++) {
        const y = 0.08 + i * (p.h - 0.12) / (n - 1);
        box(g, M('main'), p.w - 0.02, 0.02, p.d - 0.02, 0, y, 0);
        if (i < n - 1) for (let k = 0; k < Math.floor(p.w / 0.45); k++) if ((i + k) % 3 !== 1)
          box(g, (i + k) % 2 ? mat('linen') : mat('fabric_grey'), 0.34, 0.24, p.d - 0.1, -p.w / 2 + 0.25 + k * 0.45, y + 0.02, 0, 0.02);
      }
      return g;
    } },
  shelf_low: { cat: 'hall', name: 'Низкий стеллаж', w: 1.4, d: 0.3, h: 0.8, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Корпус', accent: 'Ножки' },
    build(p, M) {
      const g = new THREE.Group();
      legs(g, M('accent'), p.w, p.d, 0.1, 0.04, 0.012);
      box(g, M('main'), p.w, 0.02, p.d, 0, 0.1, 0); box(g, M('main'), p.w, 0.02, p.d, 0, p.h - 0.02, 0);
      box(g, M('main'), p.w, 0.02, p.d, 0, 0.1 + (p.h - 0.12) / 2, 0);
      for (const x of [-1, 0, 1]) box(g, M('main'), 0.02, p.h - 0.1, p.d, x * (p.w / 2 - 0.01), 0.1, 0);
      cyl(g, mat('terracotta'), 0.07, 0.06, 0.14, -p.w / 4, p.h, 0, 16);
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), smat('leaf')); f.position.set(-p.w / 4, p.h + 0.24, 0); g.add(f);
      return g;
    } },

  // ---------- Санузел ----------
  bathtub: { cat: 'bath', name: 'Ванна', w: 1.7, d: 0.72, h: 0.58, mats: { main: 'ceramic', accent: 'black' }, slots: { main: 'Корпус', accent: 'Смеситель' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, p.h, p.d, 0, 0, 0, 0.04);
      box(g, smat('water'), p.w - 0.14, 0.01, p.d - 0.14, 0, p.h - 0.005, 0, 0.004);
      cyl(g, M('accent'), 0.015, 0.015, 0.25, -p.w / 2 + 0.12, p.h, -p.d / 2 + 0.04, 10);
      box(g, M('accent'), 0.02, 0.02, 0.15, -p.w / 2 + 0.12, p.h + 0.23, -p.d / 2 + 0.1);
      // стеклянная шторка у смесителя: 0.75 × 1.3 м, тонкий профиль (цвет профиля — по стилю через палитру)
      box(g, smat('glass'), 0.75, 1.3, 0.008, -p.w / 2 + 0.43, p.h, p.d / 2 - 0.04);
      box(g, M('accent'), 0.012, 1.3, 0.02, -p.w / 2 + 0.06, p.h, p.d / 2 - 0.04);
      return g;
    } },
  shower: { cat: 'bath', name: 'Душевая', w: 0.9, d: 0.9, h: 2.0, mats: { main: 'ceramic', accent: 'black' }, slots: { main: 'Поддон', accent: 'Профиль' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, 0.05, p.d, 0, 0, 0, 0.01);
      box(g, smat('glass'), p.w, p.h - 0.05, 0.01, 0, 0.05, p.d / 2 - 0.01);
      box(g, M('accent'), p.w, 0.02, 0.02, 0, p.h - 0.02, p.d / 2 - 0.01);
      cyl(g, M('accent'), 0.12, 0.12, 0.01, 0, p.h - 0.05, -p.d / 2 + 0.2, 24);
      return g;
    } },
  toilet: { cat: 'bath', name: 'Унитаз подвесной', w: 0.38, d: 0.6, h: 0.8, mats: { main: 'ceramic', accent: 'black' }, slots: { main: 'Керамика', accent: 'Кнопка' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, mat('white'), p.w, p.h, 0.14, 0, 0, -p.d / 2 + 0.07); // инсталляция в габарите: коллайдер = w×d
      box(g, M('accent'), 0.2, 0.12, 0.01, 0, p.h - 0.25, -p.d / 2 + 0.145);
      box(g, mat('marble'), p.w, 0.02, 0.16, 0, p.h, -p.d / 2 + 0.08); // полка на инсталляции (камень/ясень/травертин по стилю)
      box(g, M('main'), p.w - 0.02, 0.2, p.d - 0.16, 0, 0.22, 0.08, 0.09); // подвесная чаша: пол под ней свободен
      box(g, M('main'), p.w, 0.025, p.d - 0.12, 0, 0.42, 0.06, 0.012);
      return g;
    } },
  vanity: { cat: 'bath', name: 'Тумба с раковиной', w: 0.6, d: 0.46, h: 0.86, mats: { main: 'oak_light', accent: 'ceramic' }, slots: { main: 'Тумба', accent: 'Раковина' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, 0.45, p.d, 0, p.h - 0.5, 0, 0.01);
      box(g, M('accent'), p.w, 0.05, p.d, 0, p.h - 0.05, 0, 0.012);
      box(g, mat('marble'), p.w - 0.16, 0.01, p.d - 0.18, 0, p.h - 0.005, 0.03, 0.02);
      cyl(g, mat('black'), 0.012, 0.015, 0.18, 0, p.h, -p.d / 2 + 0.06, 10);
      box(g, mat('black'), 0.018, 0.018, 0.12, 0, p.h + 0.16, -p.d / 2 + 0.11);
      return g;
    } },
  bath_counter: { cat: 'bath', name: 'Столешница с раковиной над стиралкой', w: 1.2, d: 0.6, h: 0.9, mats: { main: 'oak_light', accent: 'ceramic' }, slots: { main: 'Тумба и столешница', accent: 'Раковина' },
    // общая столешница: тумба с раковиной на половине +x, под второй половиной — ниша под стиральную машину
    build(p, M) {
      const g = new THREE.Group();
      const half = p.w / 2, top = 0.04;
      box(g, mat('marble'), p.w + 0.02, top, p.d + 0.02, 0, p.h - top, 0.01, 0.004); // столешница-камень со свесом над стиралкой
      box(g, M('main'), half - 0.02, p.h - top - 0.1, p.d - 0.04, half / 2 + 0.01, 0.1, 0.01, 0.01);
      box(g, M('main'), 0.02, p.h - top, p.d - 0.02, -half + 0.01, 0, 0);
      // Модерн/Хай-тек: встроенная прямоугольная раковина, высокий смеситель на столешнице
      const m = variant(g, 'modern');
      box(m, M('accent'), Math.min(0.46, half - 0.12), 0.012, p.d - 0.2, half / 2, p.h - 0.002, 0.03, 0.02);
      cyl(m, mat('black'), 0.012, 0.015, 0.18, half / 2, p.h, -p.d / 2 + 0.07, 10);
      box(m, mat('black'), 0.018, 0.018, 0.12, half / 2, p.h + 0.16, -p.d / 2 + 0.12);
      // Джапанди: накладная круглая чаша из матовой керамики, настенный чёрный излив
      const j = variant(g, 'japandi');
      cyl(j, M('accent'), 0.2, 0.16, 0.13, half / 2, p.h, 0.04, 28);
      cyl(j, smat('water'), 0.18, 0.18, 0.004, half / 2, p.h + 0.12, 0.04, 24);
      box(j, mat('black'), 0.02, 0.02, 0.2, half / 2, p.h + 0.2, -p.d / 2 + 0.1);
      // Органик: интегрированная овальная чаша в травертине, высокий смеситель из брашированной бронзы
      const o = variant(g, 'organic');
      const bowl = cyl(o, mat('travertine_dark'), 0.22, 0.22, 0.006, half / 2, p.h - 0.002, 0.04, 32); bowl.scale.z = 0.68;
      cyl(o, mat('bronze'), 0.014, 0.017, 0.3, half / 2, p.h, -p.d / 2 + 0.07, 12);
      const sp = cyl(o, mat('bronze'), 0.011, 0.011, 0.16, half / 2, 0, 0, 10); sp.rotation.x = Math.PI / 2; sp.position.set(half / 2, p.h + 0.29, -p.d / 2 + 0.14);
      return g;
    } },
  washer: { cat: 'bath', name: 'Стиральная машина', w: 0.6, d: 0.55, h: 0.85, mats: { main: 'white', accent: 'graphite' }, slots: { main: 'Корпус', accent: 'Люк' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, p.h, p.d, 0, 0, 0, 0.015);
      const ring = cyl(g, M('accent'), 0.17, 0.17, 0.03, 0, 0, 0, 32); ring.rotation.x = Math.PI / 2; ring.position.set(0, p.h * 0.45, p.d / 2);
      const gl = cyl(g, smat('screen'), 0.13, 0.13, 0.034, 0, 0, 0, 32); gl.rotation.x = Math.PI / 2; gl.position.set(0, p.h * 0.45, p.d / 2);
      box(g, M('accent'), p.w - 0.08, 0.06, 0.01, 0, p.h - 0.1, p.d / 2);
      return g;
    } },
  towel_rail: { cat: 'bath', name: 'Полотенцесушитель', w: 0.5, d: 0.06, h: 0.8, elev: 0.9, mats: { main: 'black' }, slots: { main: 'Цвет' },
    build(p, M) {
      const g = new THREE.Group();
      for (const s of [-1, 1]) cyl(g, M('main'), 0.014, 0.014, p.h, s * (p.w / 2 - 0.02), 0, 0, 10);
      const n = Math.round(p.h / 0.1);
      for (let i = 0; i <= n; i++) { const c = cyl(g, M('main'), 0.009, 0.009, p.w - 0.04, 0, 0, 0, 8); c.rotation.z = Math.PI / 2; c.position.set(0, 0.02 + i * (p.h - 0.04) / n, 0); }
      box(g, mat('linen'), p.w - 0.1, p.h * 0.45, 0.03, 0, p.h * 0.35, 0.03, 0.01);
      return g;
    } },

  // ---------- Свет и декор ----------
  rug: { cat: 'decor', name: 'Ковёр', w: 2.0, d: 1.4, h: 0.012, mats: { main: 'fabric_beige' }, slots: { main: 'Цвет' },
    build(p, M) { const g = new THREE.Group(); const r = box(g, M('main'), p.w, p.h, p.d, 0, 0, 0, 0.006); r.userData.noShadow = true; return g; } },
  plant: { cat: 'decor', name: 'Растение в кашпо', w: 0.45, d: 0.45, h: 1.4, mats: { main: 'terracotta' }, slots: { main: 'Кашпо' },
    build(p, M) {
      const g = new THREE.Group(), r = Math.min(p.w, p.d) / 2;
      cyl(g, M('main'), r * 0.75, r * 0.6, p.h * 0.28, 0, 0, 0, 20);
      cyl(g, smat('soil'), r * 0.7, r * 0.7, 0.01, 0, p.h * 0.28 - 0.01, 0, 16);
      cyl(g, mat('walnut'), 0.015, 0.02, p.h * 0.45, 0, p.h * 0.27, 0, 6);
      const leaves = [[0, 0.72, 0, 0.32], [0.12, 0.62, 0.08, 0.24], [-0.12, 0.8, -0.05, 0.22], [0.05, 0.9, -0.1, 0.2], [-0.08, 0.6, 0.12, 0.2]];
      leaves.forEach(([x, y, z, s], i) => {
        const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s * Math.max(r * 2, 0.3), 0), smat(i % 2 ? 'leaf2' : 'leaf'));
        m.position.set(x * r * 2, y * p.h, z * r * 2); m.rotation.set(i, i * 2, 0); g.add(m);
      });
      return g;
    } },
  plant_small: { cat: 'decor', name: 'Растение малое', w: 0.2, d: 0.2, h: 0.35, mats: { main: 'white' }, slots: { main: 'Кашпо' },
    build(p, M) {
      const g = new THREE.Group();
      cyl(g, M('main'), p.w / 2 * 0.8, p.w / 2 * 0.65, p.h * 0.4, 0, 0, 0, 16);
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(p.w * 0.6, 0), smat('leaf2')); m.position.y = p.h * 0.65; m.scale.y = 1.2; g.add(m);
      return g;
    } },
  floor_lamp: { cat: 'decor', name: 'Торшер', w: 0.35, d: 0.35, h: 1.6, mats: { main: 'black', accent: 'linen' }, slots: { main: 'Каркас', accent: 'Абажур' },
    build(p, M) {
      const g = new THREE.Group();
      cyl(g, M('main'), 0.13, 0.14, 0.02, 0, 0, 0, 24);
      cyl(g, M('main'), 0.01, 0.01, p.h - 0.3, 0, 0.02, 0, 8);
      const sh = cyl(g, M('accent'), p.w / 2 * 0.75, p.w / 2, 0.3, 0, p.h - 0.3, 0, 24); sh.material = M('accent');
      cyl(g, smat('lampOn'), p.w / 2 * 0.7, p.w / 2 * 0.9, 0.005, 0, p.h - 0.3, 0, 24);
      lampLight(g, p.h - 0.35, 0.5, 3);
      return g;
    } },
  table_lamp: { cat: 'decor', name: 'Настольная лампа', w: 0.24, d: 0.24, h: 0.42, mats: { main: 'ceramic', accent: 'linen' }, slots: { main: 'Основание', accent: 'Абажур' },
    build(p, M) {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.SphereGeometry(p.w * 0.35, 20, 14), M('main')); b.position.y = p.w * 0.3; b.scale.y = 0.9; g.add(b);
      cyl(g, mat('brass'), 0.008, 0.008, p.h * 0.35, 0, p.w * 0.5, 0, 6);
      cyl(g, M('accent'), p.w * 0.36, p.w / 2, p.h * 0.35, 0, p.h * 0.65, 0, 24);
      cyl(g, smat('lampOn'), p.w * 0.4, p.w * 0.45, 0.005, 0, p.h * 0.66, 0, 20);
      lampLight(g, p.h * 0.7, 0.25, 2);
      return g;
    } },
  pendant: { cat: 'decor', name: 'Подвесной светильник', w: 0.4, d: 0.4, h: 0.25, elev: 1.75, mats: { main: 'black', accent: 'brass' }, slots: { main: 'Плафон', accent: 'Подвес' },
    build(p, M) {
      const g = new THREE.Group(), cord = Math.max(0.05, (p.ceiling ?? 2.7) - (p.elev ?? 1.75) - p.h);
      const dm = M('main').clone(); dm.side = THREE.DoubleSide; dm.userData.owned = true;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(p.w / 2, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), dm); dome.scale.y = p.h / (p.w / 2); g.add(dome);
      cyl(g, smat('lampOn'), p.w * 0.12, p.w * 0.12, 0.02, 0, 0.0, 0, 16);
      cyl(g, M('accent'), 0.004, 0.004, cord, 0, p.h, 0, 6);
      lampLight(g, -0.05, 0.6, 3.5);
      return g;
    } },
  pendant_linear: { cat: 'decor', name: 'Линейный подвес', w: 1.0, d: 0.06, h: 0.05, elev: 1.6, mats: { main: 'black', accent: 'black' }, slots: { main: 'Корпус', accent: 'Подвес' },
    build(p, M) {
      const g = new THREE.Group(), cord = Math.max(0.05, (p.ceiling ?? 2.7) - (p.elev ?? 1.6) - p.h);
      box(g, M('main'), p.w, p.h, p.d, 0, 0, 0, 0.01);
      box(g, smat('lampOn'), p.w - 0.04, 0.005, p.d - 0.02, 0, -0.004, 0);
      for (const s of [-1, 1]) cyl(g, M('accent'), 0.003, 0.003, cord, s * (p.w / 2 - 0.08), p.h, 0, 4);
      lampLight(g, -0.1, 0.8, 4);
      return g;
    } },
  ceiling_lamp: { cat: 'decor', name: 'Потолочный светильник', w: 0.4, d: 0.4, h: 0.08, elev: 2.62, mats: { main: 'white' }, slots: { main: 'Корпус' },
    build(p, M) {
      const g = new THREE.Group();
      cyl(g, M('main'), p.w / 2, p.w / 2, p.h, 0, 0, 0, 32);
      cyl(g, smat('lampOn'), p.w / 2 - 0.02, p.w / 2 - 0.02, 0.005, 0, -0.003, 0, 32);
      // светящийся рассеиватель виден и сверху (вид без потолка) — не «чёрный круг» ночью
      cyl(g, smat('lampOn'), p.w / 2 - 0.035, p.w / 2 - 0.035, 0.004, 0, p.h, 0, 32);
      lampLight(g, -0.15, 0.7, 4.5);
      return g;
    } },
  art: { cat: 'decor', name: 'Картина', w: 0.9, d: 0.03, h: 0.6, elev: 1.25, mats: { main: 'black' }, slots: { main: 'Рама' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, p.h, p.d, 0, 0, 0);
      box(g, smat('art'), p.w - 0.04, p.h - 0.04, 0.004, 0, 0.02, p.d / 2);
      return g;
    } },

  // ---------- Рабочее место ----------
  ws_desk: { cat: 'workspace', name: 'Рабочий стол 140×70', w: 1.4, d: 0.7, h: 0.75, mats: { main: 'oak_light', accent: 'oak' }, slots: { main: 'Столешница', accent: 'Опоры' },
    build(p, M) {
      const g = new THREE.Group();
      const m = variant(g, 'modern');
      box(m, M('main'), p.w, 0.035, p.d, 0, p.h - 0.035, 0, 0.015);
      for (const sx of [-1, 1]) box(m, mat('black_metal'), 0.04, p.h - 0.035, p.d - 0.08, sx * (p.w / 2 - 0.06), 0, 0, 0.004); // боковые опоры-панели
      box(m, M('accent'), p.w - 0.16, 0.3, 0.018, 0, p.h - 0.335, -p.d / 2 + 0.06); // царга-экран
      box(m, M('main'), 0.42, 0.1, p.d - 0.14, p.w / 2 - 0.28, p.h - 0.135, 0, 0.02);
      const h = variant(g, 'hitech');
      box(h, M('main'), p.w, 0.025, p.d, 0, p.h - 0.025, 0, 0.003);
      for (const s of [-1, 1]) {
        box(h, mat('black_metal'), 0.06, 0.025, p.d - 0.04, s * (p.w / 2 - 0.07), 0, 0, 0.005);
        box(h, mat('black_metal'), 0.07, p.h - 0.07, 0.07, s * (p.w / 2 - 0.07), 0.025, 0, 0.006);
        box(h, mat('black_metal'), 0.06, 0.02, p.d - 0.06, s * (p.w / 2 - 0.07), p.h - 0.045, 0);
      }
      box(h, mat('black_metal'), p.w - 0.14, 0.04, 0.03, 0, p.h - 0.075, -p.d / 2 + 0.06);
      // общий: кабель-канал под задней кромкой и LED-лента под столешницей
      const tray = mat('black_metal');
      box(g, tray, p.w - 0.3, 0.008, 0.12, 0, p.h - 0.14, -p.d / 2 + 0.1);
      box(g, tray, p.w - 0.3, 0.07, 0.008, 0, p.h - 0.14, -p.d / 2 + 0.04);
      box(g, tray, p.w - 0.3, 0.05, 0.008, 0, p.h - 0.14, -p.d / 2 + 0.16);
      box(g, smat('lampOn'), p.w - 0.12, 0.006, 0.012, 0, p.h - 0.042, p.d / 2 - 0.04);
      return g;
    } },
  ws_chair: { cat: 'workspace', name: 'Эргономичное кресло', w: 0.64, d: 0.64, h: 1.22, mats: { main: 'fabric_graphite', accent: 'black' }, slots: { main: 'Обивка/сетка', accent: 'Каркас' },
    build(p, M) {
      const g = new THREE.Group();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2, leg = box(g, M('accent'), 0.035, 0.03, p.w / 2 - 0.03, Math.sin(a) * p.w / 4, 0.045, Math.cos(a) * p.w / 4, 0.01);
        leg.rotation.y = a;
        const wh = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.012, 8, 16), M('accent')); wh.position.set(Math.sin(a) * (p.w / 2 - 0.04), 0.03, Math.cos(a) * (p.w / 2 - 0.04)); wh.rotation.y = a + Math.PI / 2; g.add(wh);
      }
      cyl(g, mat('chrome'), 0.026, 0.026, 0.34, 0, 0.075, 0, 14);
      box(g, M('accent'), 0.3, 0.05, 0.3, 0, 0.4, 0.02, 0.015);
      box(g, M('main'), p.w - 0.1, 0.085, p.d - 0.1, 0, 0.44, 0.03, 0.04);
      box(g, M('accent'), 0.05, 0.62, 0.03, 0, 0.47, -p.d / 2 + 0.03, 0.01);
      box(g, M('main'), p.w - 0.14, 0.3, 0.07, 0, 0.56, -p.d / 2 + 0.07, 0.035).rotation.x = -0.06;
      box(g, mat('graphite'), p.w - 0.3, 0.09, 0.03, 0, 0.62, -p.d / 2 + 0.11, 0.015);
      box(g, M('main'), p.w - 0.18, 0.34, 0.05, 0, 0.86, -p.d / 2 + 0.05, 0.025).rotation.x = -0.14;
      box(g, M('main'), 0.32, 0.12, 0.07, 0, p.h - 0.12, -p.d / 2 + 0.02, 0.035);
      for (const s of [-1, 1]) {
        box(g, M('accent'), 0.03, 0.22, 0.03, s * (p.w / 2 - 0.05), 0.5, 0.02, 0.008);
        box(g, M('main'), 0.075, 0.035, 0.27, s * (p.w / 2 - 0.05), 0.71, 0.04, 0.015);
      }
      return g;
    } },
  ws_monitor: { cat: 'workspace', name: 'Мониторы на кронштейне (2×24″ / 34″ ultrawide)', w: 1.1, d: 0.25, h: 0.62, elev: 0.75, mats: { main: 'black', accent: 'graphite' }, slots: { main: 'Корпус', accent: 'Кронштейн' },
    build(p, M) {
      const g = new THREE.Group();
      const scr = () => { const s = new THREE.MeshStandardMaterial({ color: 0x0f1218, emissive: 0x7aa2d8, emissiveIntensity: 0.25, roughness: 0.25 }); s.userData.screen = true; return s; };
      // кронштейн: струбцина на задней кромке, стойка, плечо
      box(g, M('accent'), 0.08, 0.05, 0.08, 0, -0.03, -p.d / 2 + 0.04, 0.01);
      cyl(g, M('accent'), 0.018, 0.018, 0.4, 0, 0, -p.d / 2 + 0.04, 14);
      const m = variant(g, 'modern');
      const sm = scr();
      for (const s of [-1, 1]) {
        const arm = box(m, M('accent'), 0.26, 0.025, 0.035, s * 0.13, 0.33, -p.d / 2 + 0.08, 0.01); arm.rotation.y = s * 0.25;
        const f = box(m, M('main'), 0.54, 0.33, 0.025, s * 0.275, 0.2, 0.0 + 0.03, 0.008); f.rotation.y = -s * 0.18;
        const sc = box(m, sm, 0.525, 0.31, 0.004, s * 0.275 - s * Math.sin(0.18) * 0.014, 0.21, 0.03 + 0.0135, 0); sc.rotation.y = -s * 0.18;
      }
      const h = variant(g, 'hitech');
      box(h, mat('black_metal'), 0.3, 0.03, 0.04, 0, 0.33, -p.d / 2 + 0.09, 0.01);
      const hm = scr();
      for (const k of [-1, 0, 1]) {
        const a = k * 0.26, pw = 0.28;
        const x = k === 0 ? 0 : k * (pw / 2 + (pw / 2) * Math.cos(a)), z = 0.03 + (k === 0 ? 0 : Math.abs(Math.sin(a)) * (pw / 2));
        const f = box(h, M('main'), pw + 0.004, 0.36, 0.02, x, 0.16, z, 0.004); f.rotation.y = -a;
        const s = box(h, hm, pw - 0.006, 0.34, 0.004, x + Math.sin(-a) * 0.012, 0.17, z + Math.cos(a) * 0.012); s.rotation.y = -a;
      }
      const glow = new THREE.PointLight(0x9fc4ff, 0.3, 1.8, 2); glow.position.set(0, 0.35, 0.35); glow.userData.lamp = true; glow.userData.glow = true; g.add(glow);
      return g;
    } },
  ws_pc: { cat: 'workspace', name: 'Системный блок (стекло, RGB)', w: 0.22, d: 0.46, h: 0.48, mats: { main: 'graphite', accent: 'black' }, slots: { main: 'Корпус', accent: 'Панель' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('main'), p.w, p.h - 0.025, p.d, 0, 0.025, 0, 0.012);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, M('accent'), 0.035, 0.025, 0.035, sx * (p.w / 2 - 0.035), 0, sz * (p.d / 2 - 0.045), 0.006);
      box(g, M('accent'), p.w - 0.03, p.h - 0.08, 0.006, 0, 0.05, p.d / 2);
      box(g, smat('glass'), 0.004, p.h - 0.07, p.d - 0.05, p.w / 2 + 0.003, 0.045, 0);
      box(g, mat('graphite'), 0.01, 0.12, 0.16, p.w / 2 - 0.03, 0.2, -0.05);
      for (const [name, col] of [['modern', 0xffb35c], ['hitech', 0x2fc6ff]]) {
        const v = variant(g, name);
        const rgb = new THREE.MeshStandardMaterial({ color: 0x0b1a22, emissive: col, emissiveIntensity: 1.6 }); rgb.userData.owned = true;
        box(v, rgb, 0.006, 0.01, p.d - 0.08, p.w / 2 - 0.012, p.h - 0.06, 0);
        box(v, rgb, p.w - 0.06, 0.008, 0.004, 0, p.h - 0.09, p.d / 2 + 0.003);
        const fan = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 24), rgb); fan.position.set(p.w / 2 - 0.02, 0.32, 0.12); fan.rotation.y = Math.PI / 2; v.add(fan);
      }
      return g;
    } },
  ws_lamp: { cat: 'workspace', name: 'Настольная лампа', w: 0.2, d: 0.2, h: 0.48, elev: 0.75, mats: { main: 'brass', accent: 'black' }, slots: { main: 'Металл', accent: 'Основание' },
    build(p, M) {
      const g = new THREE.Group();
      const m = variant(g, 'modern');
      cyl(m, M('main'), 0.07, 0.08, 0.02, 0, 0, -0.04, 24);
      const arm = box(m, M('main'), 0.012, 0.42, 0.012, 0, 0.02, -0.04); arm.rotation.x = 0.25;
      const dm = M('main').clone(); dm.side = THREE.DoubleSide; dm.userData.owned = true;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.07, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), dm); dome.position.set(0, 0.42, 0.07); m.add(dome);
      cyl(m, smat('lampOn'), 0.05, 0.05, 0.004, 0, 0.415, 0.07, 18);
      const h = variant(g, 'hitech');
      box(h, mat('black_metal'), 0.14, 0.012, 0.1, 0, 0, -0.04, 0.004);
      box(h, mat('black_metal'), 0.012, 0.44, 0.012, 0, 0.012, -0.07);
      box(h, mat('black_metal'), 0.03, 0.02, 0.3, 0, 0.44, 0.04, 0.004);
      box(h, smat('lampOn'), 0.02, 0.004, 0.28, 0, 0.436, 0.04);
      lampLight(g, 0.36, 0.3, 2.2);
      return g;
    } },
  ws_shelf: { cat: 'workspace', name: 'Полки над столом', w: 0.9, d: 0.24, h: 0.36, elev: 1.75, mats: { main: 'oak_light', accent: 'black' }, slots: { main: 'Полки', accent: 'Держатели' },
    build(p, M) {
      const g = new THREE.Group();
      const m = variant(g, 'modern');
      for (const y of [0, p.h - 0.03]) box(m, M('main'), p.w, 0.03, p.d, 0, y, 0, 0.008);
      for (let i = 0; i < 6; i++) box(m, smat(['book1', 'book2', 'book3'][i % 3]), 0.03, 0.2 + (i % 2) * 0.03, 0.17, -p.w / 2 + 0.1 + i * 0.035, 0.03, 0, 0.003);
      cyl(m, mat('ceramic'), 0.05, 0.04, 0.1, p.w / 2 - 0.12, 0.03, 0, 16);
      const lf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), smat('leaf')); lf.position.set(p.w / 2 - 0.12, 0.17, 0); m.add(lf);
      const h = variant(g, 'hitech');
      box(h, M('accent'), p.w, 0.025, p.d, 0, 0, 0, 0.002);
      box(h, M('accent'), p.w, 0.025, p.d, 0, p.h - 0.025, 0, 0.002);
      for (const s of [-1, 1]) box(h, M('accent'), 0.02, p.h, p.d, s * (p.w / 2 - 0.01), 0, 0);
      for (let i = 0; i < 4; i++) box(h, mat('chrome'), 0.025, 0.22, 0.16, -p.w / 2 + 0.12 + i * 0.03, 0.025, 0, 0.003);
      box(g, smat('lampOn'), p.w - 0.06, 0.004, 0.012, 0, -0.004, p.d / 2 - 0.03);
      return g;
    } },
  ws_acoustic: { cat: 'workspace', name: 'Акустическая панель', w: 1.2, d: 0.04, h: 0.6, elev: 1.0, mats: { main: 'oak', accent: 'fabric_graphite' }, slots: { main: 'Рейки', accent: 'Войлок' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('accent'), p.w, p.h, 0.015, 0, 0, -p.d / 2 + 0.0075, 0.004);
      const n = Math.round(p.w / 0.05);
      for (let i = 0; i < n; i++) box(g, M('main'), 0.026, p.h - 0.02, p.d - 0.015, -p.w / 2 + (i + 0.5) * (p.w / n), 0.01, 0.0075, 0.003);
      return g;
    } },
  ws_keyboard: { cat: 'workspace', name: 'Механическая клавиатура, мышь и коврик', w: 0.8, d: 0.32, h: 0.04, elev: 0.75, mats: { main: 'graphite', accent: 'fabric_graphite' }, slots: { main: 'Клавиатура', accent: 'Коврик' },
    build(p, M) {
      const g = new THREE.Group();
      box(g, M('accent'), p.w, 0.003, p.d, 0, 0, 0, 0.002);
      box(g, M('main'), 0.44, 0.022, 0.15, -0.1, 0.003, 0, 0.006);
      const caps = mat('white');
      for (let r = 0; r < 5; r++) box(g, r === 0 ? smat('lampOn') : caps, 0.41, 0.012, 0.022, -0.1, 0.025, -0.055 + r * 0.028, 0.004);
      box(g, M('main'), 0.065, 0.03, 0.11, 0.26, 0.003, 0.02, 0.028);
      return g;
    } },
};

export function catalogDefaults(type) {
  const c = CATALOG[type];
  return { w: c.w, d: c.d, h: c.h, elev: c.elev || 0, mats: { ...c.mats } };
}

/** Освобождает геометрию и материалы, созданные для конкретного предмета (лампы, экраны, клоны). Общие материалы палитры не трогает. */
export function disposeItem(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) if (m.userData && (m.userData.owned || m.userData.clone)) m.dispose();
    if (o.isLight && o.shadow && o.shadow.map) o.shadow.map.dispose();
  });
}

// Построение меша предмета по его состоянию
export function buildItem(item, ceiling = 2.7) {
  const c = CATALOG[item.type];
  const M = (slot) => mat((item.mats && item.mats[slot]) || c.mats[slot] || 'white');
  const g = c.build({ w: item.w, d: item.d, h: item.h, elev: item.elev, ceiling }, M);
  const lampOn = smat('lampOn');
  g.traverse((o) => { if (o.isMesh && o.material === lampOn) { o.material = lampOn.clone(); o.material.userData.bulb = true; o.material.userData.owned = true; } });
  g.traverse((o) => { if (o.isMesh && o.material && o.material.userData && o.material.userData.screen) o.material.userData.owned = true; });
  g.traverse((o) => { if (o.isMesh) { o.castShadow = !o.userData.noShadow && !o.material.transparent && !(o.material.emissive && o.material.emissive.getHex() > 0); o.receiveShadow = true; } });
  return g;
}

// Группы для панели «Объекты» (видимость по категориям)
export const GROUPS = [
  { id: 'kitchen', name: 'Кухня' }, { id: 'bedroom', name: 'Спальня' }, { id: 'living', name: 'Гостиная' },
  { id: 'bath', name: 'Санузел' }, { id: 'storage', name: 'Хранение' }, { id: 'light', name: 'Свет' },
  { id: 'decor', name: 'Декор' }, { id: 'textile', name: 'Текстиль' }, { id: 'plants', name: 'Растения' }, { id: 'workspace', name: 'Рабочее место' },
];
const TYPE_GROUP = {
  k_base: 'kitchen', k_sink: 'kitchen', k_hob: 'kitchen', k_tall: 'kitchen', k_wall: 'kitchen', k_hood: 'kitchen', dining_table: 'kitchen', dining_round: 'kitchen', chair: 'kitchen',
  bed: 'bedroom', bed_single: 'bedroom', nightstand: 'bedroom', wardrobe: 'bedroom',
  sofa: 'living', armchair: 'living', lounge_chair: 'living', tv_unit: 'living', tv: 'living', coffee_table: 'living', side_table: 'living', desk: 'living', office_chair: 'living', bookshelf: 'living',
  bathtub: 'bath', shower: 'bath', toilet: 'bath', vanity: 'bath', bath_counter: 'bath', washer: 'bath', towel_rail: 'bath',
  shelf_rack: 'storage', shelf_low: 'storage', bench: 'storage', coat_rack: 'storage', shoe_cabinet: 'storage',
  floor_lamp: 'light', table_lamp: 'light', pendant: 'light', pendant_linear: 'light', ceiling_lamp: 'light',
  art: 'decor', mirror: 'decor', radiator: 'decor', rug: 'textile', curtain: 'textile', plant: 'plants', plant_small: 'plants',
  ws_desk: 'workspace', ws_chair: 'workspace', ws_monitor: 'workspace', ws_pc: 'workspace', ws_lamp: 'workspace', ws_shelf: 'workspace', ws_keyboard: 'workspace', ws_acoustic: 'workspace',
};
installStyleAssets(CATALOG); // модели стилей и новые предметы (styleAssets.js)
for (const [t, c] of Object.entries(CATALOG)) c.grp = TYPE_GROUP[t] || c.grp || 'decor';
