// Процедурные текстуры (canvas), материалы отделки (пол/стены) и палитра материалов мебели.
import * as THREE from 'three';

let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const hash2 = (a, b, c = 0) => { let h = (a * 73856093) ^ (b * 19349663) ^ (c * 83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

export function shade(hex, k) {
  const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + k))); return '#' + c.getHexString();
}
function canvas(n = 512) { const c = document.createElement('canvas'); c.width = c.height = n; return [c, c.getContext('2d')]; }

function grain(ctx, x, y, w, h, vertical, alpha = 0.08) {
  for (let g = 0; g < 10; g++) {
    ctx.strokeStyle = `rgba(70,45,20,${0.03 + rnd() * alpha})`; ctx.lineWidth = 0.6 + rnd() * 1.1; ctx.beginPath();
    if (vertical) { const xx = x + rnd() * w; ctx.moveTo(xx, y); ctx.bezierCurveTo(xx + (rnd() - 0.5) * 5, y + h * 0.3, xx + (rnd() - 0.5) * 5, y + h * 0.7, xx, y + h); }
    else { const yy = y + rnd() * h; ctx.moveTo(x, yy); ctx.bezierCurveTo(x + w * 0.3, yy + (rnd() - 0.5) * 5, x + w * 0.7, yy + (rnd() - 0.5) * 5, x + w, yy); }
    ctx.stroke();
  }
}
function grid(ctx, n, cx, cy, col, lw = 3) {
  ctx.fillStyle = col;
  for (let i = 0; i <= cx; i++) ctx.fillRect(i * n / cx - lw / 2, 0, lw, n);
  for (let j = 0; j <= cy; j++) ctx.fillRect(0, j * n / cy - lw / 2, n, lw);
}
function noise(ctx, n, c1, c2, k = 2600) {
  ctx.fillStyle = c1; ctx.fillRect(0, 0, n, n);
  for (let i = 0; i < k; i++) {
    const r = 2 + rnd() * 26, x = rnd() * n, y = rnd() * n;
    ctx.fillStyle = rnd() < 0.5 ? c2 : shade(c1, 0.05); ctx.globalAlpha = rnd() * 0.07;
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 260; i++) { ctx.fillStyle = 'rgba(0,0,0,0.1)'; ctx.fillRect(rnd() * n, rnd() * n, 1.3, 1.3); }
}

// Каждый узор: size — метры на тайл текстуры при масштабе 1; paint(ctx, n, c1, c2, spec)
export const PATTERNS = {
  planks: { size: [1.6, 1.6], paint(ctx, n, c1) {
    const rows = 8, rowH = n / rows, L = n * 0.75;
    for (let r = 0; r < rows; r++) {
      let x = -((r * 0.37) % 1) * L;
      while (x < n) {
        ctx.fillStyle = shade(c1, (rnd() - 0.5) * 0.08); ctx.fillRect(x, r * rowH, L, rowH);
        grain(ctx, x, r * rowH, L, rowH, false);
        ctx.fillStyle = 'rgba(40,25,10,0.35)'; ctx.fillRect(x, r * rowH, 1.5, rowH);
        x += L;
      }
      ctx.fillStyle = 'rgba(40,25,10,0.3)'; ctx.fillRect(0, r * rowH, n, 1.2);
    }
  } },
  herringbone: { size: [0.72, 0.72], paint(ctx, n, c1, c2) {
    // ёлочка из досок W×4W; решётка периодов (W,W) и (4W,−4W) → период холста 8W
    const k = 4, P = 2 * k, u = n / P;
    ctx.fillStyle = c2; ctx.fillRect(0, 0, n, n);
    const plank = (x, y, w, h, vert) => {
      const wx = ((Math.round(x) % P) + P) % P, wy = ((Math.round(y) % P) + P) % P;
      ctx.fillStyle = shade(c1, (hash2(wx, wy, vert ? 1 : 2) - 0.5) * 0.12);
      const X = x * u, Y = y * u, Wp = w * u, Hp = h * u;
      ctx.fillRect(X + 1, Y + 1, Wp - 2, Hp - 2);
      seed = 1 + wx * 31 + wy * 7 + (vert ? 3 : 0); grain(ctx, X + 1, Y + 1, Wp - 2, Hp - 2, vert, 0.06);
    };
    for (let t = -3 * P; t < 3 * P; t++) for (let m = -3; m <= 3; m++) {
      const bx = t + m * k, by = t - m * k;
      if (bx > P + 1 || bx < -k - 2 || by > P + 1 || by < -k - 2) continue;
      plank(bx, by, k, 1, false);
      plank(bx + k, by - k + 1, 1, k, true);
    }
  } },
  chevron: { size: [0.8, 0.8], paint(ctx, n, c1, c2) {
    const cols = 4, cw = n / cols, ph = n / 8;
    ctx.fillStyle = c2; ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < cols; i++) {
      const s = i % 2 ? 1 : -1, x0 = i * cw, x1 = x0 + cw;
      for (let y = -n; y < 2 * n; y += ph) {
        const wy = ((Math.round(y / ph) % 8) + 8) % 8;
        ctx.fillStyle = shade(c1, (hash2(i, wy) - 0.5) * 0.12);
        ctx.beginPath();
        ctx.moveTo(x0 + 1, y + 1 + (s > 0 ? 0 : cw * 0.5)); ctx.lineTo(x1 - 1, y + 1 + (s > 0 ? cw * 0.5 : 0));
        ctx.lineTo(x1 - 1, y + ph - 1 + (s > 0 ? cw * 0.5 : 0)); ctx.lineTo(x0 + 1, y + ph - 1 + (s > 0 ? 0 : cw * 0.5));
        ctx.closePath(); ctx.fill();
      }
    }
  } },
  tile: { size: (s) => [s.tile[0] * 2, s.tile[1] * 2], paint(ctx, n, c1, c2) {
    const w = n / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      ctx.fillStyle = shade(c1, (rnd() - 0.5) * 0.03); ctx.fillRect(i * w, j * w, w, w);
      for (let q = 0; q < 140; q++) { ctx.fillStyle = `rgba(0,0,0,${rnd() * 0.025})`; ctx.fillRect(i * w + rnd() * w, j * w + rnd() * w, 6, 6); }
    }
    grid(ctx, n, 2, 2, c2, 3);
  } },
  terrazzo: { size: [1.2, 1.2], paint(ctx, n, c1, c2) {
    ctx.fillStyle = c1; ctx.fillRect(0, 0, n, n);
    const chips = [c2, shade(c2, 0.2), '#d8c7b0', '#a97f62', '#6f6d6b', '#f5f1ea'];
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = chips[Math.floor(rnd() * chips.length)]; ctx.beginPath();
      const x = rnd() * n, y = rnd() * n, r = 1.5 + rnd() * 5; ctx.ellipse(x, y, r, r * (0.5 + rnd() * 0.5), rnd() * 3, 0, 7); ctx.fill();
    }
    grid(ctx, n, 2, 2, 'rgba(120,110,100,0.35)', 3);
  } },
  microcement: { size: [2, 2], paint(ctx, n, c1, c2) { noise(ctx, n, c1, c2); } },
  plaster: { size: [2, 2], paint(ctx, n, c1, c2) { noise(ctx, n, c1, c2, 3200); } },
  paint: { size: [1, 1], paint(ctx, n, c1) { ctx.fillStyle = c1; ctx.fillRect(0, 0, n, n); } },
  stripes: { size: [1, 1], paint(ctx, n, c1, c2) {
    ctx.fillStyle = c1; ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = c2; ctx.fillRect(i * n / 4, 0, n / 12, n); ctx.globalAlpha = 0.5; ctx.fillRect(i * n / 4 + n / 12 + 8, 0, 4, n); ctx.globalAlpha = 1; }
  } },
  geometric: { size: [0.6, 0.6], paint(ctx, n, c1, c2) {
    ctx.fillStyle = c1; ctx.fillRect(0, 0, n, n);
    const g = 4, w = n / g;
    for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) {
      ctx.fillStyle = c2; ctx.globalAlpha = (i + j) % 2 ? 0.9 : 0.45; ctx.beginPath();
      if ((i + j) % 2) { ctx.moveTo(i * w, j * w + w); ctx.lineTo(i * w + w / 2, j * w + w * 0.15); ctx.lineTo(i * w + w, j * w + w); }
      else { ctx.moveTo(i * w + w * 0.2, j * w + w * 0.5); ctx.arc(i * w + w / 2, j * w + w / 2, w * 0.18, Math.PI, 3 * Math.PI); }
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } },
  linen: { size: [0.5, 0.5], paint(ctx, n, c1, c2) {
    ctx.fillStyle = c1; ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < 700; i++) {
      ctx.fillStyle = c2; ctx.globalAlpha = 0.05 + rnd() * 0.12;
      if (i % 2) ctx.fillRect(0, rnd() * n, n, 1 + rnd() * 1.5); else ctx.fillRect(rnd() * n, 0, 1 + rnd() * 1.5, n);
    }
    ctx.globalAlpha = 1;
  } },
  brick: { size: [1, 1], paint(ctx, n, c1, c2) {
    ctx.fillStyle = c2; ctx.fillRect(0, 0, n, n);
    const rows = 16, rh = n / rows, bw = n / 4;
    for (let r = 0; r < rows; r++) for (let i = -1; i < 5; i++) {
      const x = i * bw + (r % 2 ? bw / 2 : 0);
      ctx.fillStyle = shade(c1, (hash2(((i % 4) + 4) % 4, r) - 0.5) * 0.12);
      ctx.fillRect(x + 2, r * rh + 2, bw - 4, rh - 4);
    }
  } },
  slats: { size: [0.6, 0.6], paint(ctx, n, c1, c2) {
    ctx.fillStyle = c2; ctx.fillRect(0, 0, n, n);
    const k = 6, w = n / k;
    for (let i = 0; i < k; i++) {
      ctx.fillStyle = shade(c1, (hash2(i, 3) - 0.5) * 0.1); ctx.fillRect(i * w + 7, 0, w - 14, n);
      seed = 5 + i; grain(ctx, i * w + 7, 0, w - 14, n, true, 0.1);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(i * w + 7, 0, 3, n);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(i * w + w - 10, 0, 3, n);
    }
  } },
  panels3d: { size: [0.5, 0.5], paint(ctx, n, c1, c2) {
    const g = 2, w = n / g, b = w * 0.22;
    for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) {
      const x = i * w, y = j * w, rot = (i + j) % 2;
      const tri = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(...pts[0]); pts.slice(1).forEach((p) => ctx.lineTo(...p)); ctx.closePath(); ctx.fill(); };
      const cx = x + w / 2, cy = y + w / 2;
      tri([[x, y], [x + w, y], [cx, cy]], shade(c1, rot ? 0.08 : 0.03));
      tri([[x + w, y], [x + w, y + w], [cx, cy]], shade(c1, rot ? -0.08 : -0.03));
      tri([[x, y + w], [x + w, y + w], [cx, cy]], shade(c1, rot ? -0.12 : -0.06));
      tri([[x, y], [x, y + w], [cx, cy]], shade(c1, rot ? 0.04 : 0.06));
      ctx.fillStyle = c1; ctx.fillRect(x + b, y + b, w - 2 * b, w - 2 * b);
    }
    grid(ctx, n, 2, 2, c2, 2);
  } },
  // ---------- узоры отделки по стилям ----------
  // Джапанди: широкая доска из ясеня (0.24 × 2.2 м), почти без фаски
  wideplank: { size: [2.4, 2.4], paint(ctx, n, c1) {
    const rows = 10, rowH = n / rows, L = n * 0.92;
    for (let r = 0; r < rows; r++) {
      let x = -((r * 0.41) % 1) * L;
      while (x < n) {
        ctx.fillStyle = shade(c1, (rnd() - 0.5) * 0.05); ctx.fillRect(x, r * rowH, L, rowH);
        grain(ctx, x, r * rowH, L, rowH, false, 0.05);
        ctx.fillStyle = 'rgba(60,40,20,0.18)'; ctx.fillRect(x, r * rowH, 1, rowH);
        x += L;
      }
      ctx.fillStyle = 'rgba(60,40,20,0.16)'; ctx.fillRect(0, r * rowH, n, 1);
    }
  } },
  // Джапанди: татами 0.9 × 1.8 м — плетение и тёмный кант по длинным сторонам
  tatami: { size: [1.8, 1.8], paint(ctx, n, c1, c2) {
    const w = n / 2;
    for (let i = 0; i < 2; i++) {
      ctx.fillStyle = shade(c1, (i - 0.5) * 0.04); ctx.fillRect(i * w, 0, w, n);
      for (let y = 0; y < n; y += 3) { ctx.fillStyle = 'rgba(70,60,20,' + (0.05 + rnd() * 0.06) + ')'; ctx.fillRect(i * w, y, w, 1); }
      ctx.fillStyle = c2; ctx.fillRect(i * w, 0, n * 0.022, n); ctx.fillRect(i * w + w - n * 0.022, 0, n * 0.022, n);
    }
  } },
  // Органик: терракота 20 × 20 см, живой разнотон, широкий светлый шов
  terracotta: { size: [0.6, 0.6], paint(ctx, n, c1, c2) {
    ctx.fillStyle = c2; ctx.fillRect(0, 0, n, n);
    const k = 3, w = n / k, g = n * 0.012;
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) {
      ctx.fillStyle = shade(c1, (hash2(i, j) - 0.5) * 0.18); ctx.fillRect(i * w + g, j * w + g, w - 2 * g, w - 2 * g);
      for (let q = 0; q < 40; q++) { ctx.fillStyle = 'rgba(90,40,20,' + rnd() * 0.08 + ')'; ctx.beginPath(); ctx.arc(i * w + g + rnd() * (w - 2 * g), j * w + g + rnd() * (w - 2 * g), 2 + rnd() * 10, 0, 7); ctx.fill(); }
    }
  } },
  // Хай-тек: бетон в опалубке — щиты 1.2 × 1.2 м, швы и отверстия от стяжек
  formwork: { size: [2.4, 2.4], paint(ctx, n, c1, c2) {
    noise(ctx, n, c1, c2, 2200);
    const w = n / 2;
    ctx.fillStyle = 'rgba(40,40,40,0.35)'; for (let i = 0; i <= 2; i++) { ctx.fillRect(i * w - 1, 0, 2, n); ctx.fillRect(0, i * w - 1, n, 2); }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (const [a, b] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) {
      ctx.fillStyle = 'rgba(30,30,30,0.55)'; ctx.beginPath(); ctx.arc(i * w + a * w, j * w + b * w, n * 0.008, 0, 7); ctx.fill();
    }
  } },
  // Джапанди: известковая краска — мягкие широкие мазки кистью
  limewash: { size: [2.2, 2.2], paint(ctx, n, c1, c2) {
    ctx.fillStyle = c1; ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < 900; i++) {
      const x = rnd() * n, y = rnd() * n, r = 20 + rnd() * 70, a = rnd() * 6.3;
      ctx.strokeStyle = rnd() < 0.55 ? c2 : shade(c1, 0.06); ctx.globalAlpha = 0.025 + rnd() * 0.035; ctx.lineWidth = 6 + rnd() * 18;
      for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, r, a, a + 0.8 + rnd()); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  } },
  // Джапанди: обои «васи» — волокна бумаги и стыки рулонов 0.9 м
  washi: { size: [0.9, 0.9], paint(ctx, n, c1, c2) {
    ctx.fillStyle = c1; ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < 1400; i++) {
      const x = rnd() * n, y = rnd() * n, l = 10 + rnd() * 50, a = rnd() * 6.3;
      ctx.strokeStyle = rnd() < 0.5 ? c2 : '#ffffff'; ctx.globalAlpha = 0.08 + rnd() * 0.1; ctx.lineWidth = 0.6 + rnd();
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (rnd() - 0.5) * 8, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(120,100,70,0.12)'; ctx.fillRect(0, 0, 2, n);
  } },
  // Органик: таделакт — гладкая штукатурка с мягкими пятнами и следами шпателя
  tadelakt: { size: [2.4, 2.4], paint(ctx, n, c1, c2) {
    noise(ctx, n, c1, c2, 700);
    for (let i = 0; i < 260; i++) {
      const x = rnd() * n, y = rnd() * n, w = 40 + rnd() * 120;
      ctx.fillStyle = rnd() < 0.5 ? shade(c1, 0.05) : c2; ctx.globalAlpha = 0.03 + rnd() * 0.04;
      for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { ctx.beginPath(); ctx.ellipse(x + dx, y + dy, w, w * 0.25, rnd() * 3, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  } },
  // Джапанди: «кит-кат» — вертикальные пальчиковые плитки 2.5 × 10 см
  kitkat: { size: [0.3, 0.3], paint(ctx, n, c1, c2) {
    ctx.fillStyle = c2; ctx.fillRect(0, 0, n, n);
    const cols = 12, rows = 3, w = n / cols, h = n / rows, g = Math.max(1, n * 0.004);
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      ctx.fillStyle = shade(c1, (hash2(i, j, 3) - 0.5) * 0.06); ctx.fillRect(i * w + g, j * h + g, w - 2 * g, h - 2 * g);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(i * w + g, j * h + g, (w - 2 * g) * 0.3, h - 2 * g);
    }
  } },
  // Органик: зеллиж 10 × 10 см — ручная глазурь, разнотон, блики
  zellige: { size: [0.4, 0.4], paint(ctx, n, c1, c2) {
    ctx.fillStyle = c2; ctx.fillRect(0, 0, n, n);
    const k = 4, w = n / k, g = n * 0.006;
    for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) {
      const x = i * w + g, y = j * w + g, s = w - 2 * g;
      const grd = ctx.createRadialGradient(x + s * (0.3 + rnd() * 0.4), y + s * (0.3 + rnd() * 0.4), 2, x + s / 2, y + s / 2, s * 0.8);
      const base = shade(c1, (hash2(i, j, 5) - 0.5) * 0.16);
      grd.addColorStop(0, shade(base, 0.08)); grd.addColorStop(1, shade(base, -0.06));
      ctx.fillStyle = grd; ctx.fillRect(x, y, s, s);
    }
  } },
  // Хай-тек: крупный слэб с тонким швом и едва заметными прожилками (размер — из tile, по умолчанию 1.2 × 2.4 м)
  slab: { size: (s) => (s.tile ? [s.tile[0] * 2, s.tile[1] * 2] : [2.4, 4.8]), paint(ctx, n, c1, c2) {
    ctx.fillStyle = c1; ctx.fillRect(0, 0, n, n);
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = c2; ctx.globalAlpha = 0.06 + rnd() * 0.1; ctx.lineWidth = 0.8 + rnd() * 1.5;
      const x = rnd() * n, y = rnd() * n; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + rnd() * 120 - 60, y + 80, x + rnd() * 160 - 80, y + 200, x + rnd() * 200 - 100, y + 320); ctx.stroke();
    }
    ctx.globalAlpha = 1; grid(ctx, n, 2, 2, shade(c1, -0.25), 1.2);
  } },
};

const texCache = new Map();
function patternTexture(pattern, c1, c2) {
  const key = `${pattern}|${c1}|${c2}`;
  if (texCache.has(key)) return texCache.get(key);
  seed = 11 + pattern.length * 31;
  const [c, ctx] = canvas(pattern === 'planks' || pattern === 'herringbone' || pattern === 'wideplank' || pattern === 'tatami' ? 1024 : 512);
  PATTERNS[pattern].paint(ctx, c.width, c1, c2);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  texCache.set(key, t); return t;
}
export const makeTexture = (kind, color) => patternTexture(kind === 'wood' ? 'planks' : kind, color, shade(color, -0.2));

export function strHash(s) { let h = 5381; for (let i = 0; i < s.length; i += Math.max(1, Math.floor(s.length / 4000))) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + s.length; }
const imgCache = new Map();
function imageEl(url) {
  const k = strHash(url);
  if (!imgCache.has(k)) { const img = new Image(); img.src = url; imgCache.set(k, img); }
  return imgCache.get(k);
}


// --- PBR: процедурные карты нормалей и шероховатости (рельеф из яркости узора, ткань — переплетение) ---
const normalCache = new Map();
function normalFromCanvas(src, strength = 2) {
  const n = src.width, ctx = src.getContext('2d'), img = ctx.getImageData(0, 0, n, n).data;
  const [c, out] = canvas(n); const o = out.createImageData(n, n), d = o.data;
  const L = (x, y) => { x = (x + n) % n; y = (y + n) % n; const i = (y * n + x) * 4; return (img[i] * 0.3 + img[i + 1] * 0.59 + img[i + 2] * 0.11) / 255; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (L(x + 1, y) - L(x - 1, y)) * strength, dy = (L(x, y + 1) - L(x, y - 1)) * strength;
    const len = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    d[i] = ((-dx / len) * 0.5 + 0.5) * 255; d[i + 1] = ((dy / len) * 0.5 + 0.5) * 255; d[i + 2] = (1 / len) * 255; d[i + 3] = 255;
  }
  out.putImageData(o, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return t;
}
function patternNormal(pattern, c1, c2) {
  const key = pattern + '|' + c1 + '|' + c2;
  if (normalCache.has(key)) return normalCache.get(key);
  let t = null;
  try { t = normalFromCanvas(patternTexture(pattern, c1, c2).image, pattern === 'microcement' || pattern === 'plaster' || pattern === 'limewash' || pattern === 'tadelakt' || pattern === 'washi' ? 1.2 : 2.5); } catch { t = null; }
  normalCache.set(key, t); return t;
}
let fabricN = null;
function fabricNormal() {
  if (fabricN) return fabricN;
  const [c, ctx] = canvas(128);
  ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 4) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(0, i, 128, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(i, 0, 2, 128);
  }
  fabricN = normalFromCanvas(c, 3); fabricN.repeat.set(12, 12); return fabricN;
}
const NORMAL_PATTERNS = new Set(['planks', 'herringbone', 'chevron', 'microcement', 'plaster', 'tile', 'terrazzo', 'slats', 'brick', 'wideplank', 'tatami', 'terracotta', 'formwork', 'tadelakt', 'kitkat', 'zellige', 'slab', 'limewash', 'washi', 'linen']);

const ROUGH = { tile: 0.3, planks: 0.52, herringbone: 0.52, chevron: 0.52, terrazzo: 0.4, paint: 0.9, slats: 0.65, wideplank: 0.6, tatami: 0.9, terracotta: 0.75, formwork: 0.85, limewash: 0.95, washi: 0.95, tadelakt: 0.45, kitkat: 0.22, zellige: 0.18, slab: 0.28, linen: 0.95 };
const surfCache = new Map();
// Материал поверхности по спецификации (UV поверхностей заданы в метрах)
export function surfaceMaterial(spec) {
  const key = JSON.stringify([spec.pattern, spec.color, spec.color2, spec.scale, spec.rot, spec.tile, spec.image ? strHash(spec.image) : null]);
  if (surfCache.has(key)) return surfCache.get(key);
  const p = spec.pattern;
  const m = new THREE.MeshStandardMaterial({ color: p === 'paint' ? spec.color : 0xffffff, roughness: ROUGH[p] ?? 0.85, metalness: 0 });
  const sc = Math.max(0.05, spec.scale || 1), rot = ((spec.rot || 0) * Math.PI) / 180;
  if (p === 'image' && spec.image) {
    const img = imageEl(spec.image);
    const t = new THREE.Texture(img); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.rotation = rot; t.anisotropy = 8;
    const fit = () => { t.repeat.set(1 / sc, 1 / (sc * (img.naturalHeight / img.naturalWidth || 1))); t.needsUpdate = true; };
    if (img.complete && img.naturalWidth) fit(); else img.addEventListener('load', fit, { once: true });
    m.map = t; m.color.set(spec.color || '#ffffff');
  } else if (p !== 'paint' && PATTERNS[p]) {
    const base = patternTexture(p, spec.color, spec.color2);
    const t = base.clone(); t.needsUpdate = true;
    const sz = typeof PATTERNS[p].size === 'function' ? PATTERNS[p].size(spec) : PATTERNS[p].size;
    t.repeat.set(1 / (sz[0] * sc), 1 / (sz[1] * sc)); t.rotation = rot;
    m.map = t;
    const nb = NORMAL_PATTERNS.has(p) && typeof document !== 'undefined' ? patternNormal(p, spec.color, spec.color2) : null;
    if (nb) { const nt = nb.clone(); nt.needsUpdate = true; nt.repeat.copy(t.repeat); nt.rotation = rot; m.normalMap = nt; m.normalScale.set(0.35, 0.35); }
  }
  m.userData.spec = { pattern: p, color: spec.color };
  surfCache.set(key, m); return m;
}
const paintCache = new Map();
export function paintMaterial(color, rough = 0.6) {
  const k = color + rough; if (!paintCache.has(k)) paintCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough })); return paintCache.get(k);
}
// Превью-фон для кнопок пресетов (CSS)
export function specSwatchCSS(spec) {
  if (spec.pattern === 'paint') return spec.color;
  if (spec.pattern === 'image' && spec.image) return `url(${spec.image}) center/cover`;
  try { return `url(${patternTexture(spec.pattern, spec.color, spec.color2).image.toDataURL('image/jpeg', 0.6)}) center/180%`; } catch { return spec.color; }
}

// --- палитра материалов мебели ---
export const PALETTE = {
  oak_light: { name: 'Дуб светлый', color: '#d6b78c', rough: 0.6, tex: 'wood' },
  oak: { name: 'Дуб натуральный', color: '#b68757', rough: 0.6, tex: 'wood' },
  walnut: { name: 'Орех', color: '#6b4630', rough: 0.55, tex: 'wood' },
  black: { name: 'Чёрный матовый', color: '#1e1e20', rough: 0.55, metal: 0.2 },
  graphite: { name: 'Графит', color: '#3d3e41', rough: 0.6 },
  white: { name: 'Белый матовый', color: '#efede8', rough: 0.7 },
  cashmere: { name: 'Кашемир', color: '#d9cfc1', rough: 0.75 },
  fabric_beige: { name: 'Ткань бежевая (букле)', color: '#d8ccba', rough: 0.95 },
  fabric_grey: { name: 'Ткань серая', color: '#97938d', rough: 0.95 },
  fabric_graphite: { name: 'Ткань графит', color: '#4a4a4c', rough: 0.95 },
  fabric_sage: { name: 'Ткань шалфей', color: '#9aa58f', rough: 0.95 },
  terracotta: { name: 'Терракота', color: '#b66b4a', rough: 0.9 },
  cognac: { name: 'Кожа коньяк', color: '#8b5735', rough: 0.55 },
  linen: { name: 'Лён', color: '#e9e2d4', rough: 0.95 },
  brass: { name: 'Латунь', color: '#b9965c', rough: 0.35, metal: 0.9 },
  chrome: { name: 'Хром', color: '#d0d3d6', rough: 0.15, metal: 1 },
  ceramic: { name: 'Керамика', color: '#f7f6f2', rough: 0.18 },
  marble: { name: 'Камень светлый', color: '#e8e4dd', rough: 0.3 },
  concrete: { name: 'Бетон', color: '#a8a49e', rough: 0.9, tex: 'microcement' },
  green: { name: 'Зелень', color: '#5d7a4a', rough: 0.85 },
  gloss_white: { name: 'Белый глянец', color: '#f4f5f6', rough: 0.12 },
  black_metal: { name: 'Чёрный металл', color: '#18191b', rough: 0.35, metal: 0.85 },
  glass_smoked: { name: 'Стекло тонированное', color: '#2a2e33', rough: 0.05, metal: 0.5 },
  // Джапанди и Органик
  ash: { name: 'Ясень светлый', color: '#dcc7a6', rough: 0.7, tex: 'wood' },
  charcoal: { name: 'Уголь матовый', color: '#34302c', rough: 0.8 },
  stone_grey: { name: 'Камень серый матовый', color: '#bdb6ab', rough: 0.6 },
  ceramic_matte: { name: 'Керамика матовая', color: '#efebe4', rough: 0.5 },
  travertine: { name: 'Травертин', color: '#d8c6ae', rough: 0.55, tex: 'microcement' },
  travertine_dark: { name: 'Травертин (чаша)', color: '#bba584', rough: 0.5 },
  bronze: { name: 'Бронза брашированная', color: '#8f7350', rough: 0.45, metal: 0.85 },
  fabric_clay: { name: 'Ткань глина', color: '#c49a7c', rough: 0.95 },
  tile_kitkat: { name: 'Плитка «кит-кат»', color: '#d9d2c6', rough: 0.22, tex: 'kitkat' },
  tile_zellige: { name: 'Зеллиж', color: '#e6dccb', rough: 0.18, tex: 'zellige' },
};

const matCache = new Map();
export function mat(key) {
  if (matCache.has(key)) return matCache.get(key);
  const d = PALETTE[key] || PALETTE.white;
  const m = new THREE.MeshStandardMaterial({ color: d.tex ? 0xffffff : d.color, roughness: d.rough, metalness: d.metal || 0 });
  if (d.tex) {
    m.map = makeTexture(d.tex, d.color);
    const nb = patternNormal(d.tex === 'wood' ? 'planks' : d.tex, d.color, shade(d.color, -0.2));
    if (nb) { m.normalMap = nb; m.normalScale.set(0.25, 0.25); }
  } else if (/^(fabric|linen)/.test(key)) { m.normalMap = fabricNormal(); m.normalScale.set(0.5, 0.5); }
  m.userData.paletteKey = PALETTE[key] ? key : 'white';
  matCache.set(key, m); return m;
}
const special = {};
export function smat(name) {
  if (special[name]) return special[name];
  const defs = {
    glass: () => new THREE.MeshPhysicalMaterial({ color: 0xe4f0f2, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, specularIntensity: 1, envMapIntensity: 1.6, clearcoat: 0.6, clearcoatRoughness: 0.05 }),
    screen: () => new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.2, metalness: 0.3 }),
    lampOn: () => new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 1.6, roughness: 0.6 }),
    water: () => new THREE.MeshPhysicalMaterial({ color: 0xcfe6ea, roughness: 0.05, transparent: true, opacity: 0.6 }),
    mirror: () => new THREE.MeshStandardMaterial({ color: 0xd8dee2, roughness: 0.03, metalness: 1 }),
    leaf: () => new THREE.MeshStandardMaterial({ color: 0x55703f, roughness: 0.8, flatShading: true }),
    leaf2: () => new THREE.MeshStandardMaterial({ color: 0x6d8a4f, roughness: 0.8, flatShading: true }),
    soil: () => new THREE.MeshStandardMaterial({ color: 0x3b2c22, roughness: 1 }),
    book1: () => new THREE.MeshStandardMaterial({ color: 0xb66b4a, roughness: 0.8 }),
    book2: () => new THREE.MeshStandardMaterial({ color: 0x9aa58f, roughness: 0.8 }),
    book3: () => new THREE.MeshStandardMaterial({ color: 0xe9e2d4, roughness: 0.8 }),
    art: () => {
      const [c, ctx] = canvas(256);
      ctx.fillStyle = '#efe8dc'; ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = '#c27a55'; ctx.beginPath(); ctx.arc(95, 120, 62, 0, 7); ctx.fill();
      ctx.fillStyle = '#2b2b2d'; ctx.fillRect(140, 60, 14, 150);
      ctx.fillStyle = '#a9b39c'; ctx.beginPath(); ctx.ellipse(175, 175, 50, 30, 0, 0, 7); ctx.fill();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 });
    },
  };
  special[name] = defs[name](); return special[name];
}
