// Сгенерировано из прототипа (apartment-3d/js/main.js, строки 79–350): построение стен, проёмов, полов,
// подписей и размеров. Глобальное состояние прототипа заменено контекстом ctx.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surfaceMaterial, paintMaterial, mat, smat } from './textures.js';

const DEG = Math.PI / 180;
const ACC = '#ff5a1f';
const fmt = (n, d = 2) => Number(n).toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d });
const capMat = new THREE.MeshStandardMaterial({ color: '#36353a', roughness: 0.9 });
const extMat = new THREE.MeshStandardMaterial({ color: '#d9d4cc', roughness: 0.95 });
const frameMat = mat('black');
// --- отделка по стилям: свои плинтус, карниз, наличники, подоконник и потолок; видимость — styleVariant (engine/styles.ts) ---
const finMats = {};
const finMat = (k) => finMats[k] || (finMats[k] = {
  gap: new THREE.MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.9 }),
  led: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e4ecff', emissiveIntensity: 0.7, roughness: 0.4 }),
  alu: new THREE.MeshStandardMaterial({ color: '#9a9ca0', metalness: 0.8, roughness: 0.35 }),
  plasterW: new THREE.MeshStandardMaterial({ color: '#e9dfcf', roughness: 0.8 }),
  ash: mat('ash'), travertine: mat('travertine'), graphite: mat('graphite'),
}[k]);
const fin = (parent, style) => { const g = new THREE.Group(); g.userData.styleVariant = style; parent.add(g); return g; };
const finBox = (g, m, w, h, d, x, y, z, ud) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); k.position.set(x, y, z); k.receiveShadow = true; if (ud) k.userData = ud; g.add(k); return k; };
const finRod = (g, m, len, r, x, y, z, ud) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), m); k.rotation.z = Math.PI / 2; k.position.set(x, y, z); if (ud) k.userData = ud; g.add(k); return k; };
// Отделка Хай-тек/Джапанди/Органик: мелкие детали стены/потолка сливаются в один меш на (стиль, материал) — +draw calls ≈ число материалов, а не граней.
// Модерн не трогаем (плинтус из данных с привязкой к грани для выбора). Слитые меши «прозрачны» для клика — попадание уходит в стену.
function mergeFinishes(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), buckets = new Map();
  root.traverse((o) => {
    const st = o.parent?.userData.styleVariant;
    if (!o.isMesh || !st || st === 'modern' || o.parent.parent === root && o.parent.userData.merged) return;
    const key = st + '|' + o.material.uuid;
    if (!buckets.has(key)) buckets.set(key, { st, m: o.material, list: [] });
    buckets.get(key).list.push(o);
  });
  const groups = {};
  for (const { st, m, list } of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((o) => { const g = o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); return g; });
    const merged = mergeGeometries(geos, false); geos.forEach((g) => g.dispose());
    if (!merged) continue;
    list.forEach((o) => { o.parent.remove(o); o.geometry.dispose(); });
    if (!groups[st]) { groups[st] = new THREE.Group(); groups[st].userData = { styleVariant: st, merged: true }; root.add(groups[st]); }
    const mesh = new THREE.Mesh(merged, m); mesh.receiveShadow = true; mesh.raycast = () => {}; groups[st].add(mesh);
  }
}
const selOverlayMat = new THREE.MeshBasicMaterial({ color: ACC, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide });
const selEdgeMat = new THREE.LineBasicMaterial({ color: ACC, depthTest: false });
export function disposeGroup(g) {
  g.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.map && o.isSprite) { o.material.map.dispose(); o.material.dispose(); } });
  g.clear();
}

/** ctx: { plan (формат прототипа), view: { mode, wallH, labels, dims, ceiling, doorsOpen }, selectedRoom } */
export function buildPlanGroups(ctx) {
  const state = { plan: ctx.plan };
  const view = ctx.view;
  const selectedRoom = ctx.selectedRoom ?? null;
  const selectedFace = null;
  const selectedWall = null;
  const G = { floors: new THREE.Group(), walls: new THREE.Group(), labels: new THREE.Group(), dims: new THREE.Group(), extras: new THREE.Group(), base: new THREE.Group(), handles: new THREE.Group() };
  const effWallH = () => (view.mode === 'walk' ? state.plan.ceiling : view.wallH);
  const faceKey = (f) => `${f.wallId}|${f.sign}|${f.roomId}`;
  const doorAngle = (o) => (view.doorsOpen && !o.closed ? (o.open ?? 90) : 0);
  function faceSpec(wallId, sign, room) { return state.plan.faces[`${wallId}|${sign}|${room.id}`] || room.wall; }
  function pip([x, y], poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  const roomAt = (x, y) => state.plan.rooms.find((r) => pip([x, y], r.poly));
  const roomById = (id) => state.plan.rooms.find((r) => r.id === id);
  function roomArea(r) { return polyArea(r.poly) - (r.exclude || []).reduce((s, e) => s + e[2] * e[3], 0); }
  function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a) / 2; }
  function centroid(p) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; const f = x1 * y2 - x2 * y1; a += f; cx += (x1 + x2) * f; cy += (y1 + y2) * f; }
    a /= 2; return [cx / (6 * a), cy / (6 * a)];
  }
  function planBounds() {
    const xs = [], ys = [];
    (state ? state.plan : VARIANTS[variant].plan).walls.forEach((w) => { xs.push(w.a[0], w.b[0]); ys.push(w.a[1], w.b[1]); });
    return { minX: Math.min(...xs) - 0.2, maxX: Math.max(...xs) + 0.2, minY: Math.min(...ys) - 0.2, maxY: Math.max(...ys) + 0.2 };
  }
  const planCenter = () => { const b = planBounds(); return new THREE.Vector3((b.minX + b.maxX) / 2, 0, (b.minY + b.maxY) / 2); };



  function buildPlan() {
    ['floors', 'walls', 'labels', 'dims', 'extras', 'base', 'handles'].forEach((k) => disposeGroup(G[k]));
    const plan = state.plan, H = effWallH();
    const b = planBounds();
    const slab = new THREE.Mesh(new THREE.BoxGeometry(b.maxX - b.minX - 0.3, 0.08, b.maxY - b.minY - 0.3), new THREE.MeshStandardMaterial({ color: '#c9c3ba', roughness: 1 }));
    slab.position.set((b.minX + b.maxX) / 2, -0.041, (b.minY + b.maxY) / 2); slab.receiveShadow = true; G.base.add(slab);
    const showCeil = (view.ceiling || view.mode === 'walk') && H >= plan.ceiling - 0.01;
    plan.rooms.forEach((r) => {
      const sh = new THREE.Shape(r.poly.map(([x, y]) => new THREE.Vector2(x, -y)));
      const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, surfaceMaterial(r.floor)); m.position.y = 0.001; m.receiveShadow = true; m.userData.roomId = r.id;
      G.floors.add(m);
      if (selectedRoom === r.id || (selectedFace && selectedFace.roomId === r.id)) {
        const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(r.poly.map(([x, y]) => new THREE.Vector3(x, 0.012, y))), new THREE.LineBasicMaterial({ color: ACC, depthTest: false }));
        line.renderOrder = 998; G.floors.add(line);
      }
      if (showCeil) {
        const cg = new THREE.ShapeGeometry(sh); cg.rotateX(Math.PI / 2);
        const c = new THREE.Mesh(cg, paintMaterial(r.ceilingColor || '#f4f2ee', 1));
        c.material.side = THREE.DoubleSide; c.position.y = plan.ceiling; c.userData.ceiling = true; G.floors.add(c);
        if (r.poly.length === 4) {
          // Джапанди: ясеневые балки 6×8 см с шагом 0.8 м поперёк длинной стороны (только прямоугольные помещения)
          const xs = r.poly.map((q) => q[0]), ys = r.poly.map((q) => q[1]);
          const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), along = x1 - x0 >= y1 - y0;
          const L = along ? x1 - x0 : y1 - y0, S = along ? y1 - y0 : x1 - x0, n = Math.floor(L / 0.8);
          const bg = fin(G.floors, 'japandi');
          for (let i = 1; i <= n; i++) {
            const u = (along ? x0 : y0) + (L / (n + 1)) * i;
            finBox(bg, finMat('ash'), along ? 0.06 : S, 0.08, along ? S : 0.06, along ? u : (x0 + x1) / 2, plan.ceiling - 0.04, along ? (y0 + y1) / 2 : u);
          }
        }
      }
      if (view.labels) G.labels.add(makeLabel(r));
      if (view.dims && view.mode === 'plan') addRoomDims(r);
    });
    mergeFinishes(G.floors);
    plan.walls.forEach((w, wi) => buildWall(w, wi, H));
    (plan.extras || []).forEach((e) => {
      if (e.type === 'shaft') {
        const hh = Math.min(e.h, H), wm = paintMaterial('#d6cdc0', 0.9);
        const sm = new THREE.Mesh(new THREE.BoxGeometry(e.w, hh, e.d), [wm, wm, capMat, wm, wm, wm]);
        sm.position.set(e.x, (e.elev || 0) + hh / 2, e.y); sm.castShadow = true; sm.receiveShadow = true; G.extras.add(sm);
      }
      if (e.type === 'ac_basket') {
        const grp = new THREE.Group();
        const cage = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(e.w, e.h, e.d)), new THREE.LineBasicMaterial({ color: '#2a2a2c' }));
        const unit = new THREE.Mesh(new THREE.BoxGeometry(e.w - 0.1, e.h - 0.12, e.d - 0.15), mat('white'));
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(e.w, 0.03, e.d), mat('graphite'));
        cage.raycast = () => {}; shelf.position.y = -e.h / 2; unit.position.y = -0.03; unit.castShadow = true; grp.add(cage, unit, shelf);
        for (let i = 1; i < 8; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.012, e.h, 0.012), mat('graphite')); bar.position.set(-e.w / 2 + (e.w / 8) * i, 0, e.d / 2); grp.add(bar); }
        grp.position.set(e.x, e.elev + e.h / 2, e.y); grp.visible = e.elev < H; G.extras.add(grp);
      }
    });
  }
  function buildWall(w, wi, H) {
    const [ax, ay] = w.a, [bx, by] = w.b, L = Math.hypot(bx - ax, by - ay);
    if (L < 0.02) return;
    const ux = (bx - ax) / L, uy = (by - ay) / L, nx = -uy, ny = ux, t = w.t, phi = Math.atan2(-uy, ux);
    const P = (s, k = 0) => [ax + ux * s + nx * k, ay + uy * s + ny * k];
    const s0 = -t / 2, s1 = L + t / 2;
    const sideRoom = (s, sign) => { const p = P(s, sign * (t / 2 + 0.04)); return roomAt(p[0], p[1]); };
    const breaks = new Set([s0, s1]);
    let pa, pb;
    for (let s = s0; s <= s1 + 1e-6; s += 0.025) {
      const a = sideRoom(s, 1)?.id, b = sideRoom(s, -1)?.id;
      if (s > s0 && (a !== pa || b !== pb)) breaks.add(s - 0.0125);
      pa = a; pb = b;
    }
    const ops = (w.openings || []).map((o, i) => ({ ...o, i, s1: o.offset, s2: o.offset + o.width }));
    ops.forEach((o) => { breaks.add(o.s1); breaks.add(o.s2); });
    const bs = [...breaks].filter((s) => s >= s0 && s <= s1).sort((a, b) => a - b);
    const wallGroup = new THREE.Group(); wallGroup.userData.wallIdx = wi;
    const selKey = selectedFace && faceKey(selectedFace);
    const piece = (sa, sb, y0, y1) => {
      const len = sb - sa, h = y1 - y0; if (len < 1e-3 || h < 1e-3) return;
      const g = new THREE.BoxGeometry(len, h, t);
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const face = Math.floor(i / 4);
        if (face === 4) uv.setXY(i, sa + uv.getX(i) * len, y0 + uv.getY(i) * h);
        if (face === 5) uv.setXY(i, -(sb - uv.getX(i) * len), y0 + uv.getY(i) * h);
      }
      const mid = (sa + sb) / 2;
      const rA = sideRoom(mid, 1), rB = sideRoom(mid, -1);
      const fm = (r) => (r ? surfaceMaterial(faceSpec(w.id, r === rA ? 1 : -1, r)) : (w.ext ? extMat : paintMaterial('#f1efea', 0.9)));
      const mats = [extMat, extMat, capMat, extMat, rA ? surfaceMaterial(faceSpec(w.id, 1, rA)) : fm(null), rB ? surfaceMaterial(faceSpec(w.id, -1, rB)) : fm(null)];
      const m = new THREE.Mesh(g, mats);
      const [px, py] = P(mid); m.position.set(px, y0 + h / 2, py); m.rotation.y = phi;
      m.castShadow = true; m.receiveShadow = true;
      const fA = rA && { wallId: w.id, sign: 1, roomId: rA.id }, fB = rB && { wallId: w.id, sign: -1, roomId: rB.id };
      m.userData = { wallIdx: wi, faces: { 4: fA, 5: fB } };
      for (const [sign, f, r] of [[1, fA, rA], [-1, fB, rB]]) {
        if (!f) continue;
        const sp = faceSpec(w.id, sign, r);
        if (y0 < 1e-6) {
          let z = sign * (t / 2);
          const wh = Math.min(sp.wainscot?.h || 0, h);
          if (wh > 0.01) {
            const wm = new THREE.Mesh(new THREE.BoxGeometry(len, wh, 0.012), paintMaterial(sp.wainscot.color, 0.7));
            wm.position.set(0, -h / 2 + wh / 2, z + sign * 0.006); wm.userData.face = f; wm.receiveShadow = true; m.add(wm); z += sign * 0.012;
          }
          const sk = Math.min(sp.skirting?.h || 0, h);
          if (sk > 0.005) {
            const b = -h / 2, ud = { face: f };
            // Модерн: плинтус из данных (высота/цвет помещения)
            finBox(fin(m, 'modern'), paintMaterial(sp.skirting.color, 0.38), len, sk, 0.016, 0, b + sk / 2, z + sign * 0.008, ud);
            // Хай-тек: теневой плинтус — утопленная тёмная щель 4 см с алюминиевой кромкой
            const hg = fin(m, 'hitech'); finBox(hg, finMat('gap'), len, 0.04, 0.004, 0, b + 0.02, z + sign * 0.002, ud); finBox(hg, finMat('alu'), len, 0.004, 0.006, 0, b + 0.042, z + sign * 0.003, ud);
            // Джапанди: низкая ясеневая рейка 5 см
            finBox(fin(m, 'japandi'), finMat('ash'), len, 0.05, 0.012, 0, b + 0.025, z + sign * 0.006, ud);
            // Органик: высокий плинтус 10 см под цвет штукатурки со скруглённым верхом
            const og = fin(m, 'organic'); finBox(og, finMat('plasterW'), len, 0.1, 0.014, 0, b + 0.05, z + sign * 0.007, ud); finRod(og, finMat('plasterW'), len, 0.008, 0, b + 0.1, z + sign * 0.008, ud);
          }
        }
        if (y0 + h >= H - 1e-3 && H >= state.plan.ceiling - 0.01) {
          const top = h / 2, zf = sign * (t / 2), ud = { face: f };
          // Хай-тек: теневой шов у потолка + LED-линия
          const hg = fin(m, 'hitech'); finBox(hg, finMat('gap'), len, 0.02, 0.004, 0, top - 0.01, zf + sign * 0.002, ud); finBox(hg, finMat('led'), len, 0.008, 0.006, 0, top - 0.024, zf + sign * 0.003, ud);
          // Органик: мягкий карниз-галтель R 5 см
          finRod(fin(m, 'organic'), finMat('plasterW'), len, 0.05, 0, top, zf, ud);
        }
        if (y0 < 2.1 - 0.03 && y0 + h > 2.1 + 0.03 && H >= 2.3) {
          // Джапанди: ясеневая рейка-нагэси на высоте 2.10 м
          finBox(fin(m, 'japandi'), finMat('ash'), len, 0.04, 0.014, 0, 2.1 - y0 - h / 2, sign * (t / 2 + 0.007), { face: f });
        }
        if (selKey && faceKey(f) === selKey) {
          const ov = new THREE.Mesh(new THREE.PlaneGeometry(len, h), selOverlayMat);
          ov.position.z = sign * (t / 2 + 0.03); ov.rotation.y = sign > 0 ? 0 : Math.PI; ov.raycast = () => {}; ov.renderOrder = 5; m.add(ov);
          const ed = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(len - 0.02, h - 0.02)), selEdgeMat); ed.position.copy(ov.position); ed.rotation.copy(ov.rotation); ed.raycast = () => {}; ed.renderOrder = 999; m.add(ed);
        }
      }
      wallGroup.add(m);
    };
    for (let i = 0; i < bs.length - 1; i++) {
      const sa = bs[i], sb = bs[i + 1], mid = (sa + sb) / 2;
      const op = ops.find((o) => mid > o.s1 && mid < o.s2);
      if (!op) piece(sa, sb, 0, H);
      else {
        if (op.sill > 0) piece(sa, sb, 0, Math.min(op.sill, H));
        const head = op.sill + op.height; if (head < H) piece(sa, sb, head, H);
      }
    }
    ops.forEach((o) => buildOpening(wallGroup, w, o, P, phi, H));
    if (selectedWall === wi) {
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(ax, H + 0.02, ay), new THREE.Vector3(bx, H + 0.02, by)]);
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: ACC, depthTest: false })); l.renderOrder = 999; wallGroup.add(l);
    }
    mergeFinishes(wallGroup);
    G.walls.add(wallGroup);
  }

  function buildOpening(parent, w, o, P, phi, H) {
    const g = new THREE.Group(), t = w.t;
    const [cx, cy] = P(o.offset + o.width / 2); g.position.set(cx, 0, cy); g.rotation.y = phi;
    const add = (m, ww, hh, dd, x, y, z, ud) => { const mesh = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, dd), m); mesh.position.set(x, y + hh / 2, z); mesh.castShadow = !m.transparent; mesh.receiveShadow = true; if (ud) mesh.userData = ud; g.add(mesh); return mesh; };
    const W = o.width, top = Math.min(o.sill + o.height, H);
    const roomPlus = roomAt(...P(o.offset + W / 2, t / 2 + 0.1)), roomMinus = roomAt(...P(o.offset + W / 2, -(t / 2 + 0.1)));
    if (o.type === 'window') {
      if (o.sill < H) {
        const hh = top - o.sill, fw = 0.05;
        add(frameMat, W, fw, 0.07, 0, o.sill, 0);
        if (top >= o.sill + o.height - 1e-3) add(frameMat, W, fw, 0.07, 0, top - fw, 0);
        add(frameMat, fw, hh, 0.07, -W / 2 + fw / 2, o.sill, 0); add(frameMat, fw, hh, 0.07, W / 2 - fw / 2, o.sill, 0);
        const n = Math.max(1, Math.round(W / 0.9));
        for (let i = 1; i < n; i++) add(frameMat, 0.04, hh, 0.07, -W / 2 + (W / n) * i, o.sill, 0);
        add(smat('glass'), W - 0.1, Math.max(0.01, hh - 0.1), 0.012, 0, o.sill + 0.05, 0);
        const zs = roomPlus ? 1 : roomMinus ? -1 : 0;
        if (zs && o.sill > 0.1) {
          const sz = zs * (t / 4 + 0.04), sd = t / 2 + 0.08;
          finBox(fin(g, 'modern'), paintMaterial('#f4f2ee', 0.5), W + 0.08, 0.03, sd, 0, o.sill - 0.015, sz);
          finBox(fin(g, 'hitech'), finMat('graphite'), W + 0.02, 0.02, sd - 0.03, 0, o.sill - 0.01, sz - zs * 0.015); // тонкая тёмная плита заподлицо
          finBox(fin(g, 'japandi'), finMat('ash'), W + 0.12, 0.04, sd + 0.02, 0, o.sill - 0.02, sz + zs * 0.01); // массив ясеня с выносом
          const os = fin(g, 'organic'); finBox(os, finMat('travertine'), W + 0.1, 0.035, sd, 0, o.sill - 0.0175, sz); finRod(os, finMat('travertine'), W + 0.1, 0.0175, 0, o.sill - 0.0175, sz + zs * sd / 2); // травертин со скруглённой кромкой
        }
      }
      parent.add(g); return;
    }
    // дверной проём: откосы, наличники с обеих сторон, полотно с ручкой, дуга открывания
    const isEntr = o.type === 'entrance';
    const jm = isEntr ? mat('graphite') : paintMaterial('#f4f2ee', 0.5);
    const head = Math.min(o.height, H);
    // двустворчатые (французские) двери — два соседних проёма: общего откоса/наличника посередине нет
    const near = (a, b) => Math.abs(a - b) < 0.015;
    const leftN = (w.openings || []).some((q) => q !== o && q.type === o.type && near(q.offset + q.width, o.offset));
    const rightN = (w.openings || []).some((q) => q !== o && q.type === o.type && near(o.offset + W, q.offset));
    if (!leftN) add(jm, 0.04, head, t + 0.02, -W / 2 - 0.02, 0, 0);
    if (!rightN) add(jm, 0.04, head, t + 0.02, W / 2 + 0.02, 0, 0);
    if (o.height < H) add(jm, W + 0.08, 0.04, t + 0.02, 0, o.height, 0);
    if (o.type === 'door' || isEntr) {
      // наличники по стилям: Модерн 7 см; Хай-тек — скрытый короб, только теневая кромка; Джапанди — узкий ясень; Органик — широкий 9 см под штукатурку
      const casing = (m, cw, cd, style) => {
        const cg = isEntr ? g : fin(g, style);
        for (const s of [-1, 1]) {
          const z = s * (t / 2 + cd / 2);
          if (!leftN) finBox(cg, m, cw, head, cd, -W / 2 - cw / 2, head / 2, z);
          if (!rightN) finBox(cg, m, cw, head, cd, W / 2 + cw / 2, head / 2, z);
          if (o.height + cw < H) finBox(cg, m, W + (leftN ? 0 : cw) + (rightN ? 0 : cw), cw, cd, ((rightN ? 0 : cw) - (leftN ? 0 : cw)) / 2, o.height + cw / 2, z);
        }
      };
      if (isEntr) casing(jm, 0.07, 0.015, null);
      else { casing(jm, 0.07, 0.015, 'modern'); casing(finMat('gap'), 0.008, 0.004, 'hitech'); casing(finMat('ash'), 0.05, 0.02, 'japandi'); casing(finMat('plasterW'), 0.09, 0.02, 'organic'); }
      const swing = o.swing || 1, hingeStart = (o.hinge || 'start') === 'start';
      const hx = hingeStart ? -W / 2 : W / 2, dir = hingeStart ? 1 : -1, a = doorAngle(o) * DEG;
      const hz = swing * (t / 2);
      const dx = dir * Math.cos(a), dz = swing * Math.sin(a);
      const lw = W - 0.02, lh = Math.min(o.height - 0.02, H);
      const leafMat = isEntr ? mat('graphite') : (o.glass ? smat('glass') : mat('cashmere'));
      const leaf = new THREE.Group();
      const ud = { door: { wallId: w.id, idx: o.i, id: o.id } };
      const lm = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, 0.04), leafMat); lm.position.set(lw / 2, lh / 2, 0); lm.castShadow = !leafMat.transparent; lm.userData = ud; leaf.add(lm);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.006, 0.05), mat('walnut')); edge.position.set(lw / 2, lh + 0.003, 0); edge.userData = ud; leaf.add(edge);
      if (o.glass) {
        for (const [ww, hh, x, y] of [[lw, 0.06, lw / 2, 0.03], [lw, 0.06, lw / 2, lh - 0.03], [0.06, lh, 0.03, lh / 2], [0.06, lh, lw - 0.03, lh / 2]]) {
          const f = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, 0.045), frameMat); f.position.set(x, y, 0); f.userData = ud; leaf.add(f);
        }
      }
      if (lh > 1.05) {
        for (const s of [-1, 1]) {
          const ros = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.01, 16), frameMat); ros.rotation.x = Math.PI / 2; ros.position.set(lw - 0.07, 1.0, s * 0.025); leaf.add(ros);
          const lever = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, 0.018), frameMat); lever.position.set(lw - 0.12, 1.0, s * 0.05); lever.userData = ud; leaf.add(lever);
          const neck = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.03), frameMat); neck.position.set(lw - 0.07, 1.0, s * 0.035); leaf.add(neck);
        }
      }
      leaf.position.set(hx + dx * 0.01, 0, hz * 0.6); leaf.rotation.y = Math.atan2(-dz, dx);
      leaf.userData.doorLeaf = { id: o.id, dir, swing, hx, hz: hz * 0.6, angle: a, openAngle: (o.open ?? 90) * DEG };
      g.add(leaf);
      // невидимая зона клика на весь проём: открытая створка сверху — тонкая кромка, в неё не попасть
      // У двустворчатой пары (leftN/rightN) зона клика не заходит на соседний проём и тонкая: у соседних зон толщиной t + 0.1
      // общая граница с запасом 0.04 давала ничью по расстоянию, а косой луч сначала пересекал зону соседа и выбирал не ту створку.
      const paired = leftN || rightN;
      const hx0 = (rightN ? 0 : 0.04) - (leftN ? 0 : 0.04);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(W + (leftN ? 0 : 0.04) + (rightN ? 0 : 0.04), head, paired ? 0.04 : t + 0.1), new THREE.MeshBasicMaterial());
      hit.visible = false; hit.position.set(hx0 / 2, head / 2, 0); hit.userData = ud; g.add(hit);
      const arcA = (o.open ?? 90) * DEG;
      const pts = [];
      for (let i = 0; i <= 32; i++) { const th = (arcA * i) / 32; pts.push(new THREE.Vector3(hx + dir * Math.cos(th) * W, 0.008, hz + swing * Math.sin(th) * W)); }
      const arc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: '#5f584f', dashSize: 0.06, gapSize: 0.035 }));
      arc.computeLineDistances(); arc.raycast = () => {}; g.add(arc); // линии не должны перехватывать клик (порог линий у Raycaster = 1 м)
      const open = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(hx, 0.008, hz), new THREE.Vector3(hx + dir * Math.cos(arcA) * W, 0.008, hz + swing * Math.sin(arcA) * W)]), new THREE.LineBasicMaterial({ color: '#5f584f' }));
      open.raycast = () => {}; g.add(open);
    }
    g.traverse((c) => { if (c.userData.wallIdx == null) c.userData.wallIdx = parent.userData.wallIdx; });
    parent.add(g);
  }

  function textSprite(lines, opts = {}) {
    const W = opts.w || 512, Hh = opts.h || 200;
    const c = document.createElement('canvas'); c.width = W; c.height = Hh;
    const ctx = c.getContext('2d');
    ctx.fillStyle = opts.bg || 'rgba(255,255,255,0.84)';
    roundRect(ctx, 6, 6, W - 12, Hh - 12, Math.min(28, Hh / 3)); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    lines.forEach(([txt, font, color, y]) => { ctx.font = font; ctx.fillStyle = color; ctx.fillText(txt, W / 2, y); });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    s.renderOrder = 990; s.raycast = () => {};
    return s;
  }
  const FONT = 'Inter, "Segoe UI", system-ui, sans-serif';
  function makeLabel(r) {
    const a = roomArea(r);
    const s = textSprite([[r.name, `600 46px ${FONT}`, '#26231f', 72], [`${fmt(a)} м²`, `500 40px ${FONT}`, '#6b655d', 128]], { h: 190 });
    const [cx, cy] = r.label || centroid(r.poly);
    const k = Math.max(0.85, Math.min(1.15, Math.sqrt(a) * 0.36));
    s.scale.set(k, k * 190 / 512, 1); s.position.set(cx, 0.05, cy);
    return s;
  }
  function addRoomDims(r) {
    const p = r.poly, n = p.length;
    let area2 = 0; for (let i = 0; i < n; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % n]; area2 += x1 * y2 - x2 * y1; }
    const ccw = area2 > 0;
    for (let i = 0; i < n; i++) {
      const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % n], L = Math.hypot(x2 - x1, y2 - y1);
      if (L < 0.3) continue;
      let nx = -(y2 - y1) / L, ny = (x2 - x1) / L; if (!ccw) { nx = -nx; ny = -ny; }
      const s = textSprite([[fmt(L), `600 64px ${FONT}`, '#3d3a35', 52]], { w: 220, h: 100, bg: 'rgba(255,250,240,0.9)' });
      s.scale.set(0.36, 0.164, 1); s.position.set((x1 + x2) / 2 + nx * 0.2, 0.06, (y1 + y2) / 2 + ny * 0.2);
      G.dims.add(s);
    }
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

  // стены помещения (для списка граней и редактора обоев)
  buildPlan();
  return G;
}
