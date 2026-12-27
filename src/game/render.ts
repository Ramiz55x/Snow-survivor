import { MapDef, MapTheme, Skin, HatType, hash2, mulberry32, shapeSolid } from './data';
import { Ball, CRACK_TIME, Ev, Obstacle, Player, Tile, World } from './sim';

export const TW = 24, TH = 12, TD = 9, HW = 12, HH = 6;

// ===== ألوان =====
const rgbCache = new Map<string, [number, number, number]>();
function rgb(c: string): [number, number, number] {
  let v = rgbCache.get(c);
  if (!v) {
    const h = c.replace('#', '');
    const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
    v = [parseInt(f.slice(0, 2), 16), parseInt(f.slice(2, 4), 16), parseInt(f.slice(4, 6), 16)];
    rgbCache.set(c, v);
  }
  return v;
}
const shadeCache = new Map<string, string>();
export function shade(c: string, k: number): string {
  const key = c + k;
  let s = shadeCache.get(key);
  if (!s) {
    const [r, g, b] = rgb(c);
    s = `rgb(${Math.min(255, Math.round(r * k))},${Math.min(255, Math.round(g * k))},${Math.min(255, Math.round(b * k))})`;
    shadeCache.set(key, s);
  }
  return s;
}
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b);
  return `rgb(${Math.round(r1 + (r2 - r1) * t)},${Math.round(g1 + (g2 - g1) * t)},${Math.round(b1 + (b2 - b1) * t)})`;
}
const mixHex = (a: string, b: string, t: number) => {
  const [r1, g1, b1] = rgb(a), [r2, g2, b2] = rgb(b);
  const h = (n: number) => Math.round(n).toString(16).padStart(2, '0');
  return '#' + h(r1 + (r2 - r1) * t) + h(g1 + (g2 - g1) * t) + h(b1 + (b2 - b1) * t);
};

function mk(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// ===== سبرايتات البلاط =====
interface Sprites { tops: HTMLCanvasElement[]; left: HTMLCanvasElement[]; right: HTMLCanvasElement[] }
const spriteCache = new Map<string, Sprites>();

const rowW = (y: number) => (y < 6 ? 2 * y + 2 : 2 * (11 - y) + 2);

function buildSprites(map: MapDef): Sprites {
  const hit = spriteCache.get(map.id);
  if (hit) return hit;
  const th = map.theme;
  const rng = mulberry32(map.id.length * 977 + map.size);
  const tops: HTMLCanvasElement[] = [];
  const count = th.checker ? 2 : 4;
  for (let v = 0; v < count; v++) {
    const c = mk(TW, TH);
    const g = c.getContext('2d')!;
    const base = th.checker ? (v === 0 ? th.top1 : th.top2) : mixHex(th.top1, th.top2, v / 3);
    for (let y = 0; y < TH; y++) {
      const w = rowW(y);
      g.fillStyle = base;
      g.fillRect(HW - w, y, w * 2, 1);
      // حواف مضيئة (يسار-أعلى) ومظلمة (يمين-أسفل)
      if (y < 6) {
        g.fillStyle = shade(base, 1.06);
        g.fillRect(HW - w, y, 2, 1);
        g.fillStyle = shade(base, 0.94);
        g.fillRect(HW + w - 2, y, 2, 1);
      } else {
        g.fillStyle = shade(base, 0.96);
        g.fillRect(HW - w, y, 2, 1);
        g.fillStyle = shade(base, 0.86);
        g.fillRect(HW + w - 2, y, 2, 1);
      }
    }
    if (th.grid) {
      g.fillStyle = 'rgba(40,80,130,0.22)';
      for (let y = 0; y < TH; y++) { const w = rowW(y); g.fillRect(HW - w, y, 1, 1); g.fillRect(HW + w - 1, y, 1, 1); }
    }
    // نقوش وبريق
    for (let n = 0; n < 9; n++) {
      const y = 1 + Math.floor(rng() * 10);
      const w = rowW(y);
      const x = HW - w + 2 + Math.floor(rng() * (w * 2 - 4));
      const r = rng();
      g.fillStyle = r < 0.45 ? shade(base, 0.92) : r < 0.8 ? 'rgba(255,255,255,0.85)' : 'rgba(120,190,255,0.35)';
      g.fillRect(x, y, r < 0.45 ? 2 : 1, 1);
    }
    tops.push(c);
  }
  const mkFace = (right: boolean, v: number) => {
    const c = mk(TW, TH + TD + 4);
    const g = c.getContext('2d')!;
    const k = right ? 0.62 : 0.82;
    const base = shade(th.side, k);
    for (let x = right ? 12 : 0; x < (right ? 24 : 12); x++) {
      const m = right ? 23 - x : x;
      const top = 7 + Math.floor(m / 2);
      const ext = rng() < 0.18 ? 1 + Math.floor(rng() * 3) : 0;
      for (let r = 0; r < TD + ext; r++) {
        const y = top + r;
        let col: string;
        if (r === 0) col = shade(th.side, right ? 1.12 : 1.3);
        else if (r >= TD) col = shade(th.side, k * 1.1);
        else if (r >= TD - 2) col = shade(base, 0.8);
        else if (r % 3 === 2 && v === 0) col = shade(base, 0.92);
        else col = base;
        g.fillStyle = col;
        g.fillRect(x, y, 1, 1);
      }
      if (rng() < 0.15) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, top + 2 + Math.floor(rng() * 4), 1, 1); }
    }
    return c;
  };
  const sp = { tops, left: [mkFace(false, 0), mkFace(false, 1)], right: [mkFace(true, 0), mkFace(true, 1)] };
  spriteCache.set(map.id, sp);
  return sp;
}

// ===== مساعدات رسم الأشكال =====
function blob(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, col: string, outline = 'rgba(40,70,120,0.85)') {
  g.beginPath(); g.arc(cx, cy, r, 0, 6.2832);
  g.fillStyle = shade(col, 0.78); g.fill();
  g.beginPath(); g.arc(cx - r * 0.16, cy - r * 0.18, r * 0.86, 0, 6.2832);
  g.fillStyle = col; g.fill();
  g.beginPath(); g.arc(cx - r * 0.34, cy - r * 0.4, Math.max(1, r * 0.24), 0, 6.2832);
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.fill();
  g.beginPath(); g.arc(cx, cy, r, 0, 6.2832);
  g.strokeStyle = outline; g.lineWidth = 1; g.stroke();
}

function poly(g: CanvasRenderingContext2D, pts: number[], fill: string, stroke?: string) {
  g.beginPath();
  g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  g.fillStyle = fill; g.fill();
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); }
}

function drawHat(g: CanvasRenderingContext2D, type: HatType, hx: number, hy: number, col: string, acc: string) {
  const dk = shade(col, 0.7), ol = 'rgba(20,30,60,0.8)';
  const arcTop = (cx: number, cy: number, r: number, f: string) => {
    g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.closePath(); g.fillStyle = f; g.fill(); g.strokeStyle = ol; g.lineWidth = 1; g.stroke();
  };
  switch (type) {
    case 'beanie':
      arcTop(hx, hy - 2, 6, col);
      g.fillStyle = shade(col, 1.25); g.fillRect(hx - 6, hy - 3, 12, 3);
      g.fillStyle = dk; for (let i = -5; i < 6; i += 2) g.fillRect(hx + i, hy - 3, 1, 3);
      blob(g, hx, hy - 9, 2.2, '#ffffff');
      break;
    case 'cap':
      arcTop(hx, hy - 2, 6, col);
      g.fillStyle = dk; g.fillRect(hx - 8, hy - 3, 9, 2);
      g.fillStyle = acc; g.fillRect(hx - 1, hy - 7, 2, 2);
      break;
    case 'top':
      g.fillStyle = col; g.fillRect(hx - 4, hy - 13, 9, 10);
      g.fillStyle = acc; g.fillRect(hx - 4, hy - 6, 9, 2);
      g.fillStyle = dk; g.fillRect(hx - 7, hy - 4, 15, 2);
      g.strokeStyle = ol; g.strokeRect(hx - 4.5, hy - 13.5, 9, 10); g.strokeRect(hx - 7.5, hy - 4.5, 15, 2);
      break;
    case 'crown':
      poly(g, [hx - 5, hy - 3, hx - 5, hy - 10, hx - 2.5, hy - 6, hx, hy - 11, hx + 2.5, hy - 6, hx + 5, hy - 10, hx + 5, hy - 3], col, ol);
      g.fillStyle = '#ff4d6d'; g.fillRect(hx - 1, hy - 5, 2, 2);
      g.fillStyle = '#4dd2ff'; g.fillRect(hx - 4, hy - 5, 1, 1); g.fillRect(hx + 3, hy - 5, 1, 1);
      break;
    case 'helmet':
      arcTop(hx, hy - 1, 6.5, col);
      g.fillStyle = acc; g.fillRect(hx - 1, hy - 7.5, 2, 6);
      g.fillStyle = 'rgba(150,220,255,0.85)'; g.fillRect(hx - 5, hy - 3, 10, 2);
      break;
    case 'horns':
      arcTop(hx, hy - 2, 5.5, '#8a8f99');
      poly(g, [hx - 5, hy - 4, hx - 9, hy - 6, hx - 9, hy - 11, hx - 6, hy - 8, hx - 3, hy - 6], col, ol);
      poly(g, [hx + 5, hy - 4, hx + 9, hy - 6, hx + 9, hy - 11, hx + 6, hy - 8, hx + 3, hy - 6], col, ol);
      break;
    case 'party':
      poly(g, [hx - 4, hy - 3, hx + 4, hy - 3, hx, hy - 15], col, ol);
      g.fillStyle = acc; g.fillRect(hx - 3, hy - 7, 6, 1); g.fillRect(hx - 2, hy - 10, 4, 1);
      blob(g, hx, hy - 15, 1.8, '#ffe066');
      break;
    case 'pirate':
      poly(g, [hx - 9, hy - 2, hx - 6, hy - 9, hx, hy - 11, hx + 6, hy - 9, hx + 9, hy - 2, hx, hy - 4], col, ol);
      g.fillStyle = '#fff'; g.fillRect(hx - 1, hy - 8, 3, 2); g.fillRect(hx, hy - 6, 1, 1);
      break;
    case 'ears':
      blob(g, hx - 5, hy - 5, 3, col); blob(g, hx + 5, hy - 5, 3, col);
      g.fillStyle = '#ffb3c8'; g.fillRect(hx - 6, hy - 6, 2, 2); g.fillRect(hx + 4, hy - 6, 2, 2);
      break;
    case 'halo':
      g.beginPath(); g.ellipse(hx, hy - 9, 6, 2.2, 0, 0, 6.2832); g.strokeStyle = 'rgba(255,230,120,0.35)'; g.lineWidth = 4; g.stroke();
      g.beginPath(); g.ellipse(hx, hy - 9, 6, 2.2, 0, 0, 6.2832); g.strokeStyle = col; g.lineWidth = 1.6; g.stroke();
      break;
    case 'headphones':
      g.beginPath(); g.arc(hx, hy, 6.5, Math.PI * 1.05, Math.PI * 1.95); g.strokeStyle = col; g.lineWidth = 2; g.stroke();
      g.fillStyle = col; g.fillRect(hx - 8, hy - 3, 3, 6); g.fillRect(hx + 5, hy - 3, 3, 6);
      g.fillStyle = acc; g.fillRect(hx - 8, hy - 1, 1, 2); g.fillRect(hx + 7, hy - 1, 1, 2);
      break;
    case 'cowboy':
      g.beginPath(); g.ellipse(hx, hy - 4, 9, 2.6, 0, 0, 6.2832); g.fillStyle = col; g.fill(); g.strokeStyle = ol; g.lineWidth = 1; g.stroke();
      g.fillStyle = col; g.fillRect(hx - 4, hy - 11, 8, 7);
      g.fillStyle = acc; g.fillRect(hx - 4, hy - 6, 8, 1.5);
      g.strokeStyle = ol; g.strokeRect(hx - 4.5, hy - 11.5, 8, 7);
      break;
    case 'wizard':
      g.beginPath(); g.ellipse(hx, hy - 3.5, 8, 2.4, 0, 0, 6.2832); g.fillStyle = shade(col, 0.85); g.fill(); g.strokeStyle = ol; g.stroke();
      poly(g, [hx - 5, hy - 4, hx + 5, hy - 4, hx + 1, hy - 17, hx - 1, hy - 18], col, ol);
      g.fillStyle = acc; g.fillRect(hx - 1, hy - 9, 2, 2); g.fillRect(hx + 1, hy - 13, 1, 1); g.fillRect(hx - 3, hy - 6, 1, 1);
      break;
    case 'chef':
      g.fillStyle = '#fff'; g.fillRect(hx - 5, hy - 8, 10, 5);
      blob(g, hx - 4, hy - 9, 3, '#ffffff'); blob(g, hx + 4, hy - 9, 3, '#ffffff'); blob(g, hx, hy - 11, 3.4, '#ffffff');
      g.fillStyle = acc; g.fillRect(hx - 5, hy - 4, 10, 1.5);
      break;
    case 'santa':
      poly(g, [hx - 5.5, hy - 3, hx + 5.5, hy - 3, hx + 7, hy - 11, hx + 3, hy - 14], col, ol);
      g.fillStyle = '#fff'; g.fillRect(hx - 6, hy - 4, 12, 3);
      blob(g, hx + 4, hy - 14, 2.2, '#ffffff');
      break;
    default:
  }
}

// ===== المركبة + رجل الثلج =====
export interface VehicleView {
  skin: Skin;
  heading: number;
  t: number;
  speed01: number;
  size: number; // حجم كتلة الثلج أمام المجراف
  frozen: number; // 0..1
  recoil: number;
  roll: number;
  scale?: number;
}

export function drawVehicle(g: CanvasRenderingContext2D, sx: number, sy: number, v: VehicleView) {
  const c = Math.cos(v.heading), s = Math.sin(v.heading);
  const sk = v.skin;
  const bob = Math.sin(v.t * 2.2) * (0.4 + v.speed01 * 0.8) + (v.speed01 > 0.1 ? Math.sin(v.t * 7) * 0.5 * v.speed01 : 0);
  const P = (f: number, d: number, z: number): [number, number] => {
    const wx = f * c - d * s, wy = f * s + d * c;
    return [Math.round(sx + (wx - wy) * HW), Math.round(sy + (wx + wy) * HH - z)];
  };
  const box = (f0: number, f1: number, s0: number, s1: number, z0: number, z1: number, col: string) => {
    const cs: [number, number][] = [[f0, s0], [f1, s0], [f1, s1], [f0, s1]];
    const nr = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    for (let k = 0; k < 4; k++) {
      const nx = nr[k][0] * c - nr[k][1] * s, ny = nr[k][0] * s + nr[k][1] * c;
      if (nx + ny <= 0.01) continue;
      const a = cs[k], b = cs[(k + 1) % 4];
      const p1 = P(a[0], a[1], z0), p2 = P(b[0], b[1], z0), p3 = P(b[0], b[1], z1), p4 = P(a[0], a[1], z1);
      poly(g, [...p1, ...p2, ...p3, ...p4], shade(col, 0.74 + 0.24 * (ny - nx) * 0.7071), shade(col, 0.42));
    }
    const t = cs.flatMap((q) => P(q[0], q[1], z1));
    poly(g, t, shade(col, 1.12), shade(col, 0.5));
  };

  g.save();
  if (v.scale && v.scale !== 1) { g.translate(sx, sy); g.scale(v.scale, v.scale); g.translate(-sx, -sy); }
  const fwdFront = c + s > 0;
  const rc = v.recoil * 0.06;

  const skis = () => {
    box(-0.44, 0.42, -0.27, -0.15, 0, 3, '#2a3340');
    box(-0.44, 0.42, 0.15, 0.27, 0, 3, '#2a3340');
    // مقدمة الزلاجات المرتفعة
    box(0.42, 0.5, -0.27, -0.15, 1, 4, '#3b4656');
    box(0.42, 0.5, 0.15, 0.27, 1, 4, '#3b4656');
  };
  const rear = () => {
    box(-0.4, 0.1, -0.21, 0.21, 3, 9, sk.body);
    box(-0.4, -0.26, -0.21, 0.21, 9, 14, shade(sk.body, 0.85));
    box(-0.26, 0.02, -0.16, 0.16, 9, 11, '#2b2f3a');
    box(-0.4, 0.1, -0.215, -0.19, 5, 6, sk.accent);
    box(-0.4, 0.1, 0.19, 0.215, 5, 6, sk.accent);
  };
  const hood = () => {
    box(0.1, 0.47, -0.19, 0.19, 3, 9 + bob * 0.1, sk.body);
    box(0.1, 0.47, -0.04, 0.04, 9, 9.8, sk.accent);
    box(0.46, 0.49, -0.15, -0.07, 4.5, 7, '#fff6b0');
    box(0.46, 0.49, 0.07, 0.15, 4.5, 7, '#fff6b0');
  };
  const bars = () => {
    box(0.04, 0.09, -0.26, 0.26, 12, 13.5, '#20242c');
  };
  const blade = () => {
    const bf = 0.5 + rc;
    box(0.4, bf, -0.3, -0.24, 3, 5, '#6f7c8c');
    box(0.4, bf, 0.24, 0.3, 3, 5, '#6f7c8c');
    box(bf, bf + 0.08, -0.42, 0.42, 1.5, 9, '#b3bfcc');
    box(bf - 0.02, bf + 0.1, -0.42, 0.42, 9, 10.5, sk.accent);
  };
  const R = 3 + v.size * 9;
  const heldBall = () => {
    if (v.size < 0.04) return;
    const f = 0.62 + rc + R / 21;
    const [bx, by] = P(f, 0, R * 0.9 + 1.5);
    // ظل صغير
    const [gx, gy] = P(f, 0, 0);
    g.fillStyle = 'rgba(0,30,80,0.22)';
    g.beginPath(); g.ellipse(gx, gy + 1, R * 1.05, R * 0.5, 0, 0, 6.2832); g.fill();
    blob(g, bx, by, R, '#f7fcff');
    // نقوش التدحرج
    const mx = (c - s), my = (c + s) * 0.5;
    const ml = Math.hypot(mx, my) || 1;
    g.fillStyle = 'rgba(120,170,220,0.7)';
    for (let k = 0; k < 3; k++) {
      const a = v.roll * 2.2 + k * 2.1;
      if (Math.cos(a) < -0.25) continue;
      const along = Math.sin(a) * R * 0.62;
      const up = Math.cos(a) * R * 0.5;
      g.fillRect(Math.round(bx + (mx / ml) * along - 1), Math.round(by + (my / ml) * along - up * 0.5 - 1), 2, 2);
    }
  };
  const snowman = () => {
    const lean = Math.sin(v.t * 1.4) * 0.3;
    const [bx, by] = P(-0.13, 0, 17 + bob);
    const [hx, hy] = P(-0.11, 0, 28.5 + bob * 1.3);
    // الذراعان
    g.strokeStyle = '#5b3a1e'; g.lineWidth = 1.6;
    for (const d of [-1, 1]) {
      const [ax, ay] = P(-0.1, d * 0.12, 18 + bob);
      const [ex, ey] = P(0.06, d * 0.24, 13.5);
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(ex, ey); g.stroke();
    }
    blob(g, bx, by, 7.2, sk.snow);
    // أزرار
    g.fillStyle = '#3a4560';
    g.fillRect(bx - 1, by - 1, 2, 2); g.fillRect(bx - 1, by + 3, 2, 2);
    // الوشاح
    const [nx0, ny0] = P(-0.11, 0, 23.5 + bob * 1.2);
    g.fillStyle = sk.scarf;
    g.fillRect(nx0 - 6, ny0 - 1, 12, 3);
    g.fillStyle = shade(sk.scarf, 0.7); g.fillRect(nx0 - 6, ny0 + 1, 12, 1);
    // ذيل الوشاح
    const tail = Math.sin(v.t * 6) * (1 + v.speed01 * 2);
    const [tx, ty] = P(-0.3, 0.05, 22 + bob);
    poly(g, [nx0 - 1, ny0, nx0 + 3, ny0, tx + 2 + tail, ty + 6, tx - 2 + tail, ty + 6], sk.scarf, shade(sk.scarf, 0.5));
    blob(g, hx + lean, hy, 5.7, sk.snow);
    // الوجه
    const faceDepth = c + s;
    if (faceDepth > -0.2) {
      const [e1x, e1y] = P(-0.11 + 0.1, -0.1, 29.5 + bob * 1.3);
      const [e2x, e2y] = P(-0.11 + 0.1, 0.1, 29.5 + bob * 1.3);
      g.fillStyle = '#1c2030';
      g.fillRect(e1x - 1, e1y - 1, 2, 2); g.fillRect(e2x - 1, e2y - 1, 2, 2);
      const [n1x, n1y] = P(-0.11 + 0.09, 0, 27.6 + bob * 1.3);
      const [n2x, n2y] = P(-0.11 + 0.3, 0, 27.4 + bob * 1.3);
      g.strokeStyle = '#2b1a0a'; g.lineWidth = 3; g.beginPath(); g.moveTo(n1x, n1y); g.lineTo(n2x, n2y); g.stroke();
      g.strokeStyle = '#ff8c1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(n1x, n1y); g.lineTo(n2x, n2y); g.stroke();
      // الفم
      const [m1x, m1y] = P(-0.11 + 0.08, 0, 25.6 + bob * 1.3);
      g.fillStyle = '#1c2030';
      g.fillRect(m1x - 2, m1y, 1, 1); g.fillRect(m1x, m1y + 1, 1, 1); g.fillRect(m1x + 2, m1y, 1, 1);
    }
    drawHat(g, sk.hat, hx + lean, hy - 2.5, sk.hatColor, sk.accent);
  };

  if (fwdFront) { skis(); rear(); snowman(); hood(); bars(); blade(); heldBall(); }
  else { heldBall(); blade(); hood(); bars(); skis(); rear(); snowman(); }

  // كتلة الجليد عند التجمد
  if (v.frozen > 0) {
    const a = 0.3 + 0.3 * Math.min(1, v.frozen * 1.4);
    g.globalAlpha = a;
    const sc = 0.55 + 0.45 * Math.min(1, v.frozen * 1.2);
    const cs: [number, number][] = [[-0.55, -0.5], [0.62, -0.5], [0.62, 0.5], [-0.55, 0.5]];
    const top = 40 * sc;
    const nr = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    for (let k = 0; k < 4; k++) {
      const nx = nr[k][0] * c - nr[k][1] * s, ny = nr[k][0] * s + nr[k][1] * c;
      if (nx + ny <= 0.01) continue;
      const aa = cs[k], bb = cs[(k + 1) % 4];
      poly(g, [...P(aa[0], aa[1], 0), ...P(bb[0], bb[1], 0), ...P(bb[0], bb[1], top), ...P(aa[0], aa[1], top)], shade('#8fe3ff', 0.75 + 0.25 * (ny - nx) * 0.7), '#e8fbff');
    }
    poly(g, cs.flatMap((q) => P(q[0], q[1], top)), '#d9f8ff', '#ffffff');
    g.globalAlpha = Math.min(1, a + 0.4);
    g.fillStyle = '#ffffff';
    const [hx1, hy1] = P(0.3, 0.4, top * 0.6);
    g.fillRect(hx1, hy1, 2, 7); g.fillRect(hx1 + 3, hy1 + 2, 1, 4);
    const [hx2, hy2] = P(-0.3, 0.4, top * 0.3);
    g.fillRect(hx2, hy2, 1, 5);
    g.globalAlpha = 1;
  }
  g.restore();
}

// ===== الجسيمات =====
type PType = 'dot' | 'puff' | 'shard' | 'ring' | 'flash' | 'star' | 'heart' | 'confetti' | 'track';
interface Particle {
  type: PType;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  life: number; max: number;
  size: number; grow: number;
  color: string;
  rot: number; vr: number;
  g: number; floor: number; bounce: number;
}

// ===== الخلفية المتحركة =====
interface Flake { x: number; y: number; s: number; l: number; p: number }

export class Renderer {
  g: CanvasRenderingContext2D;
  W = 300;
  H = 600;
  world!: World;
  sprites!: Sprites;
  parts: Particle[] = [];
  flakes: Flake[] = [];
  camX = 0;
  camY = 0;
  shake = 0;
  flash = 0;
  time = 0;
  follow: Player | null = null;
  quality: 'high' | 'low' = 'high';
  celebrate = 0;
  floes: { x: number; y: number; s: number }[] = [];
  private bgGrad: CanvasGradient | null = null;
  private buckets: { ents: { k: number; d: number; ref: Player | Ball | Obstacle; kind: number }[]; dec: Particle[] }[] = [];
  private trailAcc = new Map<number, number>();
  private demoCam = 0;

  constructor(public canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d', { alpha: false })!;
    for (let i = 0; i < 18; i++) this.floes.push({ x: Math.random() * 600, y: Math.random() * 1000, s: 6 + Math.random() * 16 });
  }

  resize(w: number, h: number) {
    this.W = w; this.H = h;
    this.canvas.width = w; this.canvas.height = h;
    this.bgGrad = null;
    this.flakes = [];
    const n = this.quality === 'high' ? 90 : 35;
    for (let i = 0; i < n; i++) this.flakes.push({ x: Math.random() * w, y: Math.random() * h, s: 0.5 + Math.random(), l: Math.random() < 0.3 ? 2 : 1, p: Math.random() * 6 });
  }

  setWorld(w: World) {
    this.world = w;
    this.sprites = buildSprites(w.map);
    this.parts.length = 0;
    this.buckets = [];
    for (let i = 0; i < w.N * 2 + 2; i++) this.buckets.push({ ents: [], dec: [] });
    this.camX = (w.anchor.x - w.anchor.y) * HW;
    this.camY = (w.anchor.x + w.anchor.y) * HH - 10;
    this.shake = 0; this.flash = 0; this.celebrate = 0;
    this.follow = w.human;
    this.bgGrad = null;
  }

  // ===== أحداث -> مؤثرات =====
  private add(p: Partial<Particle> & { type: PType; x: number; y: number }) {
    if (this.parts.length > (this.quality === 'high' ? 1400 : 600)) return;
    this.parts.push({
      z: 0, vx: 0, vy: 0, vz: 0, life: 1, max: 1, size: 1, grow: 0, color: '#fff', rot: 0, vr: 0, g: 0, floor: 0, bounce: 0,
      ...p,
    } as Particle);
    const q = this.parts[this.parts.length - 1];
    q.max = q.life;
  }

  private rnd(a = 1) { return (Math.random() * 2 - 1) * a; }

  fx(e: Ev) {
    const lo = this.quality === 'low' ? 0.5 : 1;
    const n = (k: number) => Math.max(1, Math.round(k * lo));
    switch (e.k) {
      case 'fire': {
        const dx = e.dx ?? 0, dy = e.dy ?? 0;
        for (let i = 0; i < n(7); i++) this.add({ type: 'puff', x: e.x, y: e.y, z: 6, vx: dx * 1.2 + this.rnd(1.2), vy: dy * 1.2 + this.rnd(1.2), vz: 15 + Math.random() * 25, life: 0.4 + Math.random() * 0.3, size: 2 + Math.random() * 3, grow: 1.4, color: '#ffffff' });
        this.add({ type: 'ring', x: e.x, y: e.y, z: 2, size: 4, grow: 55, life: 0.3, color: '#ffffff' });
        break;
      }
      case 'hit': {
        const s = e.s ?? 0.5;
        const dx = e.dx ?? 0, dy = e.dy ?? 0;
        this.add({ type: 'flash', x: e.x, y: e.y, z: 12, size: 14 + s * 22, life: 0.18, color: '#ffffff' });
        this.add({ type: 'ring', x: e.x, y: e.y, z: 3, size: 6, grow: 130 + s * 90, life: 0.5, color: '#ffffff' });
        this.add({ type: 'ring', x: e.x, y: e.y, z: 3, size: 3, grow: 80 + s * 60, life: 0.7, color: '#7fd8ff' });
        for (let i = 0; i < n(12 + s * 12); i++) this.add({ type: 'shard', x: e.x, y: e.y, z: 8 + Math.random() * 8, vx: dx * 2.5 + this.rnd(3), vy: dy * 2.5 + this.rnd(3), vz: 70 + Math.random() * 120, life: 0.7 + Math.random() * 0.5, size: 2 + Math.random() * 2.5, color: Math.random() < 0.5 ? '#bff0ff' : '#ffffff', rot: Math.random() * 6, vr: this.rnd(12), g: 380, bounce: 0.3 });
        for (let i = 0; i < n(16); i++) this.add({ type: 'dot', x: e.x, y: e.y, z: 6, vx: this.rnd(4), vy: this.rnd(4), vz: 30 + Math.random() * 90, life: 0.5 + Math.random() * 0.4, size: 1 + Math.random() * 1.5, color: '#ffffff', g: 300, bounce: 0.2 });
        for (let i = 0; i < 4; i++) this.add({ type: 'star', x: e.x + this.rnd(0.4), y: e.y + this.rnd(0.4), z: 14 + Math.random() * 14, vz: 20, life: 0.5, size: 3 + Math.random() * 3, color: '#e8fbff' });
        const hum = e.p?.human || e.q?.human;
        if (hum) { this.shake = Math.max(this.shake, 3 + s * 5); this.flash = Math.max(this.flash, 0.35); }
        else this.shake = Math.max(this.shake, 0.8 + s);
        break;
      }
      case 'burst': {
        const s = e.s ?? 0.5;
        this.add({ type: 'flash', x: e.x, y: e.y, z: 14, size: 24 + s * 30, life: 0.25, color: '#ffffff' });
        this.add({ type: 'ring', x: e.x, y: e.y, z: 3, size: 8, grow: 170 + s * 100, life: 0.65, color: '#ffffff' });
        this.add({ type: 'ring', x: e.x, y: e.y, z: 3, size: 4, grow: 110, life: 0.8, color: '#9fe3ff' });
        const cnt = n(26 + s * 38);
        for (let i = 0; i < cnt; i++) {
          const a = Math.random() * 6.28, sp = 1.5 + Math.random() * 3.5;
          this.add({ type: 'puff', x: e.x, y: e.y, z: 8 + Math.random() * 10, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 60 + Math.random() * 190, life: 0.8 + Math.random() * 0.7, size: 2 + Math.random() * (3 + s * 3), grow: 0.1, color: Math.random() < 0.7 ? '#ffffff' : '#d4efff', g: 420, floor: 0, bounce: 0.45 });
        }
        for (let i = 0; i < n(14); i++) this.add({ type: 'shard', x: e.x, y: e.y, z: 10, vx: this.rnd(4), vy: this.rnd(4), vz: 90 + Math.random() * 140, life: 0.9, size: 2 + Math.random() * 2, color: '#a8e6ff', rot: Math.random() * 6, vr: this.rnd(14), g: 380, bounce: 0.3 });
        for (let i = 0; i < n(10); i++) this.add({ type: 'star', x: e.x + this.rnd(0.8), y: e.y + this.rnd(0.8), z: 10 + Math.random() * 26, vz: 25, life: 0.6, size: 3 + Math.random() * 4, color: '#ffffff' });
        if (e.p?.human) { this.shake = Math.max(this.shake, 3 + s * 3); }
        break;
      }
      case 'splat': {
        const s = e.s ?? 0.4;
        for (let i = 0; i < n(7 + s * 8); i++) {
          const a = Math.random() * 6.28, sp = 0.8 + Math.random() * 2;
          this.add({ type: 'puff', x: e.x, y: e.y, z: 5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: 30 + Math.random() * 70, life: 0.5 + Math.random() * 0.3, size: 1.5 + Math.random() * 2.5, grow: 0.8, color: '#ffffff', g: 260, bounce: 0.3 });
        }
        this.add({ type: 'ring', x: e.x, y: e.y, z: 1, size: 3, grow: 50 + s * 40, life: 0.35, color: '#ffffff' });
        break;
      }
      case 'crack':
        for (let i = 0; i < n(5); i++) this.add({ type: 'dot', x: e.x + this.rnd(0.5), y: e.y + this.rnd(0.5), z: 1, vz: 25 + Math.random() * 30, vx: this.rnd(0.3), vy: this.rnd(0.3), life: 0.6, size: 1.5, color: '#e8f6ff', g: 40 });
        break;
      case 'tilefall': {
        const t = e.tile!;
        const col = this.world.map.theme.top1;
        for (let i = 0; i < n(10); i++) this.add({ type: 'shard', x: e.x + this.rnd(0.5), y: e.y + this.rnd(0.5), z: 2, vx: this.rnd(0.8), vy: this.rnd(0.8), vz: 20 + Math.random() * 50, life: 1.1, size: 2 + Math.random() * 3, color: Math.random() < 0.5 ? col : this.world.map.theme.side, rot: Math.random() * 6, vr: this.rnd(6), g: 300, floor: -75 });
        for (let i = 0; i < n(6); i++) this.add({ type: 'puff', x: e.x + this.rnd(0.6), y: e.y + this.rnd(0.6), z: 2, vx: this.rnd(0.8), vy: this.rnd(0.8), vz: 15 + Math.random() * 20, life: 0.8, size: 3 + Math.random() * 3, grow: 1.2, color: '#ffffff' });
        this.add({ type: 'ring', x: e.x, y: e.y, z: 1, size: 5, grow: 60, life: 0.5, color: '#ffffff' });
        void t;
        this.shake = Math.max(this.shake, 0.6);
        break;
      }
      case 'tilesplash':
        this.splashAt(e.x, e.y, 0.6);
        break;
      case 'splash':
        this.splashAt(e.x, e.y, e.s ?? 1);
        if ((e.s ?? 0) >= 1) this.shake = Math.max(this.shake, 1.5);
        break;
      case 'fall': {
        for (let i = 0; i < n(8); i++) this.add({ type: 'dot', x: e.x, y: e.y, z: 12, vx: this.rnd(1.5), vy: this.rnd(1.5), vz: 40 + Math.random() * 60, life: 0.6, size: 1.5, color: '#ffffff', g: 200 });
        this.add({ type: 'ring', x: e.x, y: e.y, z: 0, size: 5, grow: 90, life: 0.5, color: '#ffffff' });
        break;
      }
      case 'freezeEnd': {
        for (let i = 0; i < n(22); i++) this.add({ type: 'shard', x: e.x + this.rnd(0.3), y: e.y + this.rnd(0.3), z: 8 + Math.random() * 20, vx: this.rnd(3), vy: this.rnd(3), vz: 40 + Math.random() * 120, life: 0.9, size: 2 + Math.random() * 3, color: Math.random() < 0.5 ? '#bff0ff' : '#ffffff', rot: Math.random() * 6, vr: this.rnd(12), g: 380, bounce: 0.3 });
        this.add({ type: 'ring', x: e.x, y: e.y, z: 2, size: 6, grow: 110, life: 0.5, color: '#bff4ff' });
        break;
      }
      case 'win':
        this.celebrate = 4;
        break;
      default:
    }
  }

  private splashAt(x: number, y: number, s: number) {
    const fl = -(TD + 48);
    this.add({ type: 'ring', x, y, z: fl, size: 4, grow: 70 * s + 25, life: 0.9, color: '#d9f3ff' });
    this.add({ type: 'ring', x, y, z: fl, size: 2, grow: 40 * s + 15, life: 1.1, color: '#8fd0f5' });
    const n = Math.round((8 + 10 * s) * (this.quality === 'low' ? 0.5 : 1));
    for (let i = 0; i < n; i++) this.add({ type: 'dot', x, y, z: fl, vx: this.rnd(1.2), vy: this.rnd(1.2), vz: 60 + Math.random() * 130 * s, life: 1, size: 1.5 + Math.random(), color: Math.random() < 0.5 ? '#ffffff' : '#9bd8ff', g: 330, floor: fl });
    for (let i = 0; i < 4; i++) this.add({ type: 'puff', x, y, z: fl, vx: this.rnd(0.5), vy: this.rnd(0.5), vz: 20, life: 0.8, size: 3 + Math.random() * 3 * s, grow: 1.3, color: '#ffffff' });
  }

  // ===== تحديث التأثيرات =====
  update(dt: number) {
    this.time += dt;
    const w = this.world;
    // الكاميرا
    let tx: number, ty: number;
    const f = this.follow;
    if (w.demo || !f) {
      this.demoCam += dt;
      const ax = w.anchor.x, ay = w.anchor.y;
      tx = (ax - ay) * HW + Math.sin(this.demoCam * 0.2) * 40;
      ty = (ax + ay) * HH - 10 + Math.cos(this.demoCam * 0.17) * 25;
      if (!w.demo && !f) {
        const alive = w.players.find((p) => p.alive);
        if (alive) { tx = (alive.x - alive.y) * HW; ty = (alive.x + alive.y) * HH - 12; }
      }
    } else {
      tx = (f.x - f.y) * HW + (f.vx - f.vy) * HW * 0.12;
      ty = (f.x + f.y) * HH - 12 + (f.vx + f.vy) * HH * 0.12;
      if (f.falling) { tx = (f.x - f.y) * HW; ty = (f.x + f.y) * HH - 12; }
    }
    const k = 1 - Math.exp(-(w.demo ? 2 : 5.5) * dt);
    this.camX += (tx - this.camX) * k;
    this.camY += (ty - this.camY) * k;
    this.shake *= Math.exp(-7 * dt);
    this.flash *= Math.exp(-6 * dt);

    // جسيمات
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) { this.parts[i] = this.parts[this.parts.length - 1]; this.parts.pop(); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vz -= p.g * dt;
      p.rot += p.vr * dt;
      p.size += p.grow * dt * (p.type === 'ring' ? 1 : 1);
      if (p.g > 0 && p.z < p.floor) {
        p.z = p.floor;
        if (p.bounce > 0 && Math.abs(p.vz) > 20) { p.vz = -p.vz * p.bounce; p.vx *= 0.6; p.vy *= 0.6; } else { p.vz = 0; p.vx *= 0.8; p.vy *= 0.8; }
      }
      if (p.type === 'puff' && p.g === 0) { p.vx *= 0.97; p.vy *= 0.97; }
    }

    // احتفال
    if (this.celebrate > 0 && w.winner) {
      this.celebrate -= dt;
      const cols = ['#ff4d6d', '#ffd23f', '#4dd2ff', '#7bed9f', '#c06bff', '#ffffff'];
      for (let i = 0; i < 4; i++) this.add({ type: 'confetti', x: w.winner.x + this.rnd(4), y: w.winner.y + this.rnd(4), z: 90 + Math.random() * 40, vx: this.rnd(0.6), vy: this.rnd(0.6), vz: -20 - Math.random() * 25, life: 2.5, size: 2, color: cols[Math.floor(Math.random() * cols.length)], rot: Math.random() * 6, vr: this.rnd(9), g: 0, floor: -999 });
    }

    // تأثيرات مستمرة
    const lo = this.quality === 'low' ? 0.5 : 1;
    for (const p of w.players) {
      if (!p.alive) continue;
      const sp = p.speed;
      const c = Math.cos(p.heading), s = Math.sin(p.heading);
      if (sp > 0.6 && p.frozen <= 0) {
        let acc = (this.trailAcc.get(p.id) ?? 0) + dt * sp * 9 * lo;
        while (acc > 1) {
          acc -= 1;
          this.add({ type: 'puff', x: p.x - c * 0.5 + this.rnd(0.15), y: p.y - s * 0.5 + this.rnd(0.15), z: 3, vx: -c * 0.7 + this.rnd(0.5), vy: -s * 0.7 + this.rnd(0.5), vz: 14 + Math.random() * 16, life: 0.45 + Math.random() * 0.3, size: 1.5 + Math.random() * 2, grow: 1.5, color: '#ffffff' });
          this.addTrail(p, c, s);
        }
        this.trailAcc.set(p.id, acc);
        // آثار المركبة
        if (Math.random() < dt * 14 && this.world.supported(p.x, p.y)) {
          for (const d of [-0.2, 0.2]) {
            this.add({ type: 'track', x: p.x - c * 0.35 - s * d, y: p.y - s * 0.35 + c * d, z: 0, life: 2.2, size: 1, color: '#9fbddb' });
          }
        }
      }
      // رذاذ المجراف أثناء التجميع
      if (p.charging && sp > 0.6 && Math.random() < dt * 30 * lo) {
        this.add({ type: 'dot', x: p.x + c * 0.55 - s * this.rnd(0.35), y: p.y + s * 0.55 + c * this.rnd(0.35), z: 2, vx: c * 0.6, vy: s * 0.6, vz: 40 + Math.random() * 40, life: 0.5, size: 1.4, color: '#ffffff', g: 220 });
      }
      if (p.frozen > 0 && Math.random() < dt * 10) {
        this.add({ type: 'star', x: p.x + this.rnd(0.5), y: p.y + this.rnd(0.5), z: 6 + Math.random() * 30, vz: 8, life: 0.5, size: 2.5, color: '#e8fbff' });
      }
      // مظهر خاص (أثر)
      if (p.skin.trail !== 'none' && p.speed > 0.5 && Math.random() < dt * 22 * lo) this.addSkinTrail(p, c, s);
    }
    // كرات الثلج المتدحرجة
    for (const b of w.balls) {
      if (!b.alive || b.falling) continue;
      if (Math.random() < dt * 40 * lo) {
        this.add({ type: 'puff', x: b.x - b.dx * 0.2 + this.rnd(0.1), y: b.y - b.dy * 0.2 + this.rnd(0.1), z: 2 + b.size * 5, vx: -b.dx * 0.5 + this.rnd(0.4), vy: -b.dy * 0.5 + this.rnd(0.4), vz: 8 + Math.random() * 14, life: 0.4, size: 1.5 + b.size * 2.5, grow: 1.3, color: '#ffffff' });
      }
      if (Math.random() < dt * 30 * lo) {
        this.add({ type: 'dot', x: b.x, y: b.y, z: 1, vx: this.rnd(0.8), vy: this.rnd(0.8), vz: 30 + Math.random() * 30, life: 0.4, size: 1.2, color: '#d9f0ff', g: 240 });
      }
    }
    // غبار البلاط المتشقق
    for (const t of w.tiles) {
      if (t.state === 1 && Math.random() < dt * 5 * lo) {
        this.add({ type: 'dot', x: t.i + Math.random(), y: t.j + Math.random(), z: 1, vz: 20 + Math.random() * 25, life: 0.5, size: 1.2, color: '#eaf6ff', g: 20 });
      }
    }
    // ندف الثلج
    for (const fl of this.flakes) {
      fl.p += dt * fl.s * 1.3;
      fl.y += (18 + fl.s * 26) * dt * (fl.l === 2 ? 1.4 : 1);
      fl.x += Math.sin(fl.p) * 8 * dt + 6 * dt;
      if (fl.y > this.H + 2) { fl.y = -3; fl.x = Math.random() * this.W; }
      if (fl.x > this.W + 2) fl.x = -2;
    }
  }

  private addTrail(_p: Player, _c: number, _s: number) { void _p; void _c; void _s; }

  private addSkinTrail(p: Player, c: number, s: number) {
    const x = p.x - c * 0.55, y = p.y - s * 0.55;
    switch (p.skin.trail) {
      case 'sparkle': this.add({ type: 'star', x: x + this.rnd(0.3), y: y + this.rnd(0.3), z: 4 + Math.random() * 20, vz: 10, life: 0.6, size: 3, color: Math.random() < 0.5 ? '#fff6a8' : '#ffffff' }); break;
      case 'fire': this.add({ type: 'puff', x, y, z: 4, vx: -c * 0.4 + this.rnd(0.3), vy: -s * 0.4 + this.rnd(0.3), vz: 30 + Math.random() * 30, life: 0.5, size: 2.5, grow: -2, color: Math.random() < 0.5 ? '#ff9a1f' : '#ff4a1f' }); break;
      case 'rainbow': this.add({ type: 'dot', x, y, z: 5, vz: 4, life: 0.8, size: 3, color: `hsl(${(this.time * 280) % 360},95%,60%)` }); break;
      case 'heart': this.add({ type: 'heart', x, y, z: 8, vz: 20, vx: this.rnd(0.3), vy: this.rnd(0.3), life: 0.9, size: 1, color: '#ff4d8d' }); break;
      case 'ice': this.add({ type: 'shard', x, y, z: 5, vz: 20, vx: this.rnd(0.4), vy: this.rnd(0.4), life: 0.7, size: 2, color: '#bff0ff', rot: Math.random() * 6, vr: 6, g: 80 }); break;
      case 'star': this.add({ type: 'star', x, y, z: 6, vz: 12, life: 0.7, size: 3.5, color: '#ffd23f' }); break;
      default:
    }
  }

  // ===== الرسم =====
  sx(x: number, y: number) { return (x - y) * HW - this.camX + this.W / 2 + this.shakeX; }
  sy(x: number, y: number, z = 0) { return (x + y) * HH - this.camY + this.H * 0.48 - z + this.shakeY; }
  private shakeX = 0;
  private shakeY = 0;

  draw() {
    const g = this.g;
    const w = this.world;
    const th = w.map.theme;
    this.shakeX = Math.round(this.rnd(this.shake));
    this.shakeY = Math.round(this.rnd(this.shake));
    this.drawBackground(g, th);

    // ظل الجزيرة على الماء
    g.fillStyle = 'rgba(0,10,40,0.22)';
    g.beginPath();
    const off = TD + 34;
    for (const t of w.tiles) {
      if (!t.solid || t.state >= 2) continue;
      const x = Math.round(this.sx(t.i, t.j)), y = Math.round(this.sy(t.i, t.j)) + off;
      if (x < -30 || x > this.W + 30 || y < -20 || y > this.H + 20) continue;
      g.moveTo(x, y); g.lineTo(x + HW, y + HH); g.lineTo(x, y + TH); g.lineTo(x - HW, y + HH); g.closePath();
    }
    g.fill();

    // تقسيم الكيانات على الأقطار
    const B = this.buckets;
    for (const b of B) { b.ents.length = 0; b.dec.length = 0; }
    const key = (x: number, y: number) => Math.max(0, Math.min(B.length - 1, Math.floor(x) + Math.floor(y)));
    for (const p of w.players) if (!p.gone) B[key(p.x, p.y)].ents.push({ k: 0, d: p.x + p.y, ref: p, kind: 0 });
    for (const b of w.balls) if (b.alive) B[key(b.x, b.y)].ents.push({ k: 0, d: b.x + b.y, ref: b, kind: 1 });
    for (const o of w.obstacles) B[key(o.x, o.y)].ents.push({ k: 0, d: o.x + o.y - 0.3, ref: o, kind: 2 });
    for (const q of this.parts) if (q.type === 'track') B[key(q.x, q.y)].dec.push(q);

    const sp = this.sprites;
    const N = w.N;
    for (let d = 0; d <= 2 * N - 2; d++) {
      const i0 = Math.max(0, d - N + 1), i1 = Math.min(N - 1, d);
      for (let i = i0; i <= i1; i++) {
        const j = d - i;
        const t = w.tiles[j * N + i];
        if (!t.solid || t.state === 3) continue;
        this.drawTile(g, t, sp, th);
      }
      const bk = B[d];
      if (bk.dec.length) this.drawDecals(g, bk.dec);
      if (bk.ents.length) {
        bk.ents.sort((a, b) => a.d - b.d);
        for (const e of bk.ents) {
          if (e.kind === 0) this.drawPlayer(g, e.ref as Player);
          else if (e.kind === 1) this.drawBall(g, e.ref as Ball);
          else this.drawObstacle(g, e.ref as Obstacle);
        }
      }
    }

    this.drawParticles(g);

    // ندف الثلج
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (const f of this.flakes) { const s = f.l; g.fillRect(Math.round(f.x), Math.round(f.y), s, s); }

    // تعتيم الأطراف
    if (!this.bgGrad) {
      /* no-op */
    }
    if (this.flash > 0.01) { g.fillStyle = `rgba(255,255,255,${Math.min(0.6, this.flash)})`; g.fillRect(0, 0, this.W, this.H); }
    // حواف مظلمة خفيفة
    const vg = g.createRadialGradient(this.W / 2, this.H / 2, this.H * 0.35, this.W / 2, this.H / 2, this.H * 0.75);
    vg.addColorStop(0, 'rgba(0,0,30,0)');
    vg.addColorStop(1, th.night ? 'rgba(0,0,20,0.45)' : 'rgba(0,10,50,0.28)');
    g.fillStyle = vg;
    g.fillRect(0, 0, this.W, this.H);
  }

  private drawBackground(g: CanvasRenderingContext2D, th: MapTheme) {
    if (!this.bgGrad) {
      this.bgGrad = g.createLinearGradient(0, 0, 0, this.H);
      this.bgGrad.addColorStop(0, th.night ? th.sky : th.water);
      this.bgGrad.addColorStop(0.55, th.water);
      this.bgGrad.addColorStop(1, th.deep);
    }
    g.fillStyle = this.bgGrad;
    g.fillRect(0, 0, this.W, this.H);
    const t = this.time;
    // أمواج
    const px = this.camX * 0.5, py = this.camY * 0.5;
    g.fillStyle = 'rgba(255,255,255,0.10)';
    for (let row = 0; row < this.H / 12 + 2; row++) {
      const y = Math.round(((row * 12 - py) % (this.H + 24) + this.H + 24) % (this.H + 24)) - 12;
      for (let k = 0; k < 6; k++) {
        const x = (((k * 70 + row * 37 - px + Math.sin(t * 0.6 + row) * 8) % (this.W + 80)) + this.W + 80) % (this.W + 80) - 40;
        g.fillRect(Math.round(x), y, 14 + (row % 3) * 4, 1);
      }
    }
    // قطع جليد طافية
    g.fillStyle = 'rgba(235,248,255,0.55)';
    for (const f of this.floes) {
      const x = (((f.x - this.camX * 0.7 + t * 3) % (this.W + 80)) + this.W + 80) % (this.W + 80) - 40;
      const y = (((f.y - this.camY * 0.7) % (this.H + 60)) + this.H + 60) % (this.H + 60) - 30;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + f.s, y + f.s * 0.5); g.lineTo(x, y + f.s); g.lineTo(x - f.s, y + f.s * 0.5); g.closePath(); g.fill();
    }
    if (th.aurora) {
      for (let b = 0; b < 2; b++) {
        g.fillStyle = th.aurora[b];
        g.globalAlpha = 0.13;
        for (let x = 0; x < this.W; x += 6) {
          const y0 = 30 + b * 30 + Math.sin(x * 0.03 + t * 0.6 + b * 2) * 18 + Math.sin(x * 0.011 + t * 0.3) * 20;
          g.fillRect(x, y0, 6, 70 + Math.sin(x * 0.05 + t + b) * 25);
        }
        g.globalAlpha = 1;
      }
      g.fillStyle = '#fff';
      for (let i = 0; i < 24; i++) {
        const tw = (Math.sin(t * 2 + i) + 1) * 0.5;
        g.globalAlpha = 0.3 + tw * 0.6;
        g.fillRect((i * 97) % this.W, (i * 53) % (this.H * 0.4), 1, 1);
      }
      g.globalAlpha = 1;
    }
  }

  private drawTile(g: CanvasRenderingContext2D, t: Tile, sp: Sprites, th: MapTheme) {
    const w = this.world;
    let ox = Math.round(this.sx(t.i, t.j)) - HW;
    let oy = Math.round(this.sy(t.i, t.j));
    if (ox < -TW || ox > this.W || oy < -TH - 20 || oy > this.H + 80) return;
    let alpha = 1;
    if (t.state === 2) {
      oy += Math.round(t.fallY);
      alpha = Math.max(0, 1 - t.fallY / 90);
      ox += Math.round(Math.sin(t.fallY * 0.2 + t.i) * 1.2);
    } else if (t.state === 1) {
      const f = t.t / CRACK_TIME;
      const amp = 0.4 + f * 1.2;
      ox += Math.round(Math.sin(this.time * 38 + t.i * 3) * amp);
      oy += Math.round(Math.cos(this.time * 41 + t.j * 5) * amp * 0.6);
    }
    if (alpha < 1) g.globalAlpha = alpha;
    const topC = sp.tops[th.checker ? (t.i + t.j) & 1 : t.variant];
    // الجوانب
    const needL = t.state >= 2 || !w.tile(t.i, t.j + 1) || w.tile(t.i, t.j + 1)!.state >= 2;
    const needR = t.state >= 2 || !w.tile(t.i + 1, t.j) || w.tile(t.i + 1, t.j)!.state >= 2;
    const v = (t.i * 7 + t.j * 13) & 1;
    if (needL) g.drawImage(sp.left[v], 0, 0, 12, TH + TD + 4, ox, oy, 12, TH + TD + 4);
    if (needR) g.drawImage(sp.right[v], 12, 0, 12, TH + TD + 4, ox + 12, oy, 12, TH + TD + 4);
    g.drawImage(topC, ox, oy);
    if (t.state === 1) {
      const f = t.t / CRACK_TIME;
      const pulse = 0.5 + 0.5 * Math.sin(this.time * (10 + f * 22));
      g.fillStyle = `rgba(255,80,60,${(0.1 + 0.3 * f) * (0.5 + pulse * 0.6)})`;
      g.beginPath(); g.moveTo(ox + HW, oy); g.lineTo(ox + TW, oy + HH); g.lineTo(ox + HW, oy + TH); g.lineTo(ox, oy + HH); g.closePath(); g.fill();
      // شقوق
      g.strokeStyle = 'rgba(20,50,100,0.85)';
      g.lineWidth = 1;
      const nl = 2 + Math.floor(f * 4);
      g.beginPath();
      for (let k = 0; k < nl; k++) {
        const a = hash2(t.i, t.j, k + 11) * 6.28;
        let x = ox + HW + (hash2(t.i, t.j, k) - 0.5) * 4, y = oy + HH + (hash2(t.j, t.i, k) - 0.5) * 2;
        g.moveTo(x, y);
        const len = 3 + f * 8;
        for (let s = 1; s <= 3; s++) {
          x += Math.cos(a + (hash2(k, s, t.i) - 0.5) * 1.5) * len / 3 * 1.6;
          y += Math.sin(a + (hash2(k, s, t.j) - 0.5) * 1.5) * len / 3 * 0.8;
          g.lineTo(Math.round(x), Math.round(y));
        }
      }
      g.stroke();
    }
    if (alpha < 1) g.globalAlpha = 1;
  }

  private drawDecals(g: CanvasRenderingContext2D, list: Particle[]) {
    for (const p of list) {
      const a = Math.min(1, p.life / p.max) * 0.5;
      g.fillStyle = `rgba(120,160,205,${a})`;
      const x = Math.round(this.sx(p.x, p.y)), y = Math.round(this.sy(p.x, p.y));
      g.fillRect(x - 1, y, 3, 1);
    }
  }

  private drawPlayer(g: CanvasRenderingContext2D, p: Player) {
    const x = Math.round(this.sx(p.x, p.y)), y = Math.round(this.sy(p.x, p.y));
    if (x < -50 || x > this.W + 50 || y < -50 || y > this.H + 90) return;
    const view: VehicleView = {
      skin: p.skin, heading: p.heading, t: p.phase, speed01: Math.min(1, p.speed / 3.7),
      size: p.size, frozen: p.frozen > 0 ? Math.min(1, p.frozen / 1.2) : 0, recoil: p.recoil, roll: p.roll,
    };
    if (p.falling) {
      if (p.fz < -125) return;
      g.save();
      g.translate(x, y - Math.round(p.fz));
      g.rotate(p.spin * (-p.fz) / 70);
      const sc = Math.max(0.35, 1 + p.fz / 220);
      g.scale(sc, sc);
      g.globalAlpha = Math.max(0, Math.min(1, 1 + (p.fz + 60) / 70));
      drawVehicle(g, 0, 0, view);
      g.restore();
      return;
    }
    // الظل
    g.fillStyle = 'rgba(0,25,70,0.28)';
    g.beginPath(); g.ellipse(x, y + 1, 15, 7.5, 0, 0, 6.2832); g.fill();
    const hurt = p.hitFlash > 0 ? Math.round(this.time * 40) % 2 === 0 : false;
    if (hurt) g.globalAlpha = 0.7;
    drawVehicle(g, x, y, view);
    g.globalAlpha = 1;
    // مؤشر اللاعب الحقيقي
    if (p.human) {
      const by = y - 52 + Math.round(Math.sin(this.time * 5) * 2);
      poly(g, [x - 4, by, x + 4, by, x, by + 5], '#ffd23f', '#3a2a00');
    }
    if (p.charging && p.size > 0.97) {
      g.fillStyle = '#fff6a8';
      g.fillRect(x - 1, y - 46, 2, 2);
    }
  }

  private drawBall(g: CanvasRenderingContext2D, b: Ball) {
    const R = 3 + b.size * 9;
    const x = Math.round(this.sx(b.x, b.y)), y0 = Math.round(this.sy(b.x, b.y));
    if (x < -30 || x > this.W + 30) return;
    if (!b.falling) {
      g.fillStyle = 'rgba(0,25,70,0.28)';
      g.beginPath(); g.ellipse(x, y0 + 1, R * 1.1, R * 0.55, 0, 0, 6.2832); g.fill();
    }
    const hop = b.falling ? b.fz : Math.abs(Math.sin(b.roll * 1.5)) * 1.8;
    const y = y0 - Math.round(R * 0.9 + hop);
    g.globalAlpha = b.falling ? Math.max(0, 1 + b.fz / 40) : 1;
    blob(g, x, y, R, '#f7fcff');
    // نقوش التدحرج
    const mx = (b.dx - b.dy), my = (b.dx + b.dy) * 0.5;
    const ml = Math.hypot(mx, my) || 1;
    g.fillStyle = 'rgba(110,160,215,0.75)';
    for (let k = 0; k < 3; k++) {
      const a = b.roll * 1.6 + k * 2.1;
      if (Math.cos(a) < -0.2) continue;
      const along = Math.sin(a) * R * 0.62, up = Math.cos(a) * R * 0.45;
      g.fillRect(Math.round(x + (mx / ml) * along - 1), Math.round(y + (my / ml) * along - up * 0.5 - 1), 2, 2);
    }
    g.globalAlpha = 1;
  }

  private drawObstacle(g: CanvasRenderingContext2D, o: Obstacle) {
    const t = o.tile;
    if (t.state === 3) return;
    let x = Math.round(this.sx(o.x, o.y)), y = Math.round(this.sy(o.x, o.y));
    if (x < -40 || x > this.W + 40 || y < -40 || y > this.H + 80) return;
    if (t.state === 2) { y += Math.round(t.fallY); g.globalAlpha = Math.max(0, 1 - t.fallY / 90); }
    else if (t.state === 1) x += Math.round(Math.sin(this.time * 38 + t.i * 3) * (0.4 + (t.t / CRACK_TIME) * 1.2));
    g.fillStyle = 'rgba(0,25,70,0.25)';
    g.beginPath(); g.ellipse(x + 2, y + 1, 11, 5.5, 0, 0, 6.2832); g.fill();
    const ol = 'rgba(15,35,70,0.8)';
    switch (o.type) {
      case 'pine': {
        const sc = 0.9 + o.seed * 0.3;
        g.fillStyle = '#5b3a1e'; g.fillRect(x - 1, y - 6, 3, 6);
        const tiers = [[13, 0], [10, -9], [7, -17]];
        tiers.forEach(([hw, dy], idx) => {
          const yy = y - 6 + dy * sc;
          poly(g, [x - hw * sc, yy, x + hw * sc, yy, x, yy - 14 * sc], idx % 2 ? '#2f8f55' : '#267a49', ol);
          poly(g, [x - hw * sc * 0.7, yy - 4 * sc, x + hw * sc * 0.7, yy - 4 * sc, x, yy - 14 * sc], '#f4fbff');
          g.fillStyle = '#d6ecff';
          g.fillRect(x - hw * sc * 0.55, yy - 4 * sc, hw * sc * 1.1, 1);
        });
        break;
      }
      case 'rock':
        poly(g, [x - 11, y, x - 9, y - 9, x - 3, y - 14, x + 5, y - 12, x + 11, y - 5, x + 10, y], '#8d97a6', ol);
        poly(g, [x - 3, y - 14, x + 5, y - 12, x + 7, y - 8, x - 2, y - 8, x - 7, y - 10], '#f4fbff');
        poly(g, [x + 3, y - 3, x + 10, y, x - 4, y, x - 1, y - 6], '#6c7685');
        break;
      case 'crystal': {
        const cs = ['#7ee8fa', '#b8f3ff', '#5ad0ee'];
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 2 + o.seed * 9);
        g.fillStyle = `rgba(120,230,255,${0.12 + pulse * 0.12})`;
        g.beginPath(); g.arc(x, y - 10, 15, 0, 6.2832); g.fill();
        poly(g, [x - 8, y, x - 6, y - 12, x - 2, y - 18, x, y], cs[0], ol);
        poly(g, [x - 1, y, x + 2, y - 22, x + 6, y - 14, x + 7, y], cs[1], ol);
        poly(g, [x + 5, y, x + 8, y - 10, x + 12, y - 4, x + 11, y], cs[2], ol);
        g.fillStyle = '#ffffff'; g.fillRect(x + 2, y - 18, 1, 6); g.fillRect(x - 5, y - 11, 1, 4);
        break;
      }
      case 'igloo': {
        g.beginPath(); g.arc(x, y - 1, 13, Math.PI, 0); g.closePath();
        g.fillStyle = '#e8f5ff'; g.fill(); g.strokeStyle = ol; g.lineWidth = 1; g.stroke();
        g.strokeStyle = 'rgba(120,170,220,0.9)';
        for (let r = 1; r <= 2; r++) { g.beginPath(); g.moveTo(x - 13 + r * 3, y - r * 4.2); g.lineTo(x + 13 - r * 3, y - r * 4.2); g.stroke(); }
        for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + k * 4, y - 1); g.lineTo(x + k * 4 + (k > 0 ? 1 : -1), y - 6); g.stroke(); }
        g.fillStyle = '#243656'; g.beginPath(); g.arc(x, y - 1, 4.5, Math.PI, 0); g.fill(); g.fillRect(x - 4, y - 1, 9, 1);
        break;
      }
      case 'pile':
        g.beginPath(); g.ellipse(x, y - 2, 11, 6, 0, 0, 6.2832); g.fillStyle = '#d6ecff'; g.fill();
        g.beginPath(); g.ellipse(x - 1, y - 5, 8, 5, 0, 0, 6.2832); g.fillStyle = '#ffffff'; g.fill();
        g.strokeStyle = ol; g.beginPath(); g.ellipse(x, y - 2, 11, 6, 0, 0, 6.2832); g.stroke();
        break;
      case 'lamp': {
        g.fillStyle = '#39465e'; g.fillRect(x - 1, y - 22, 3, 22); g.fillRect(x - 3, y - 2, 7, 2);
        const gl = 0.6 + 0.4 * Math.sin(this.time * 3 + o.seed * 7);
        g.fillStyle = `rgba(255,230,140,${0.18 * gl})`;
        g.beginPath(); g.arc(x, y - 24, 14, 0, 6.2832); g.fill();
        g.fillStyle = '#ffe58a'; g.fillRect(x - 3, y - 27, 7, 6);
        g.fillStyle = '#fff'; g.fillRect(x - 1, y - 26, 2, 2);
        g.fillStyle = '#39465e'; g.fillRect(x - 4, y - 28, 9, 2);
        break;
      }
    }
    g.globalAlpha = 1;
  }

  private drawParticles(g: CanvasRenderingContext2D) {
    for (const p of this.parts) {
      if (p.type === 'track') continue;
      const x = this.sx(p.x, p.y), y = this.sy(p.x, p.y, p.z);
      if (x < -40 || x > this.W + 40 || y < -40 || y > this.H + 40) continue;
      const lf = Math.max(0, p.life / p.max);
      switch (p.type) {
        case 'dot':
          g.globalAlpha = Math.min(1, lf * 1.6);
          g.fillStyle = p.color;
          g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(p.size)), Math.max(1, Math.round(p.size)));
          break;
        case 'puff':
          g.globalAlpha = lf * 0.75;
          g.fillStyle = p.color;
          g.beginPath(); g.arc(x, y, Math.max(0.5, p.size), 0, 6.2832); g.fill();
          break;
        case 'shard': {
          g.globalAlpha = Math.min(1, lf * 2);
          const c = Math.cos(p.rot) * p.size, s = Math.sin(p.rot) * p.size;
          poly(g, [x + c, y + s, x - s * 0.6, y + c * 0.6, x - c, y - s], p.color, 'rgba(60,110,170,0.7)');
          break;
        }
        case 'ring':
          g.globalAlpha = lf * 0.9;
          g.strokeStyle = p.color; g.lineWidth = lf > 0.5 ? 2 : 1;
          g.beginPath(); g.ellipse(x, y, Math.max(1, p.size), Math.max(1, p.size * 0.5), 0, 0, 6.2832); g.stroke();
          break;
        case 'flash':
          g.globalAlpha = lf * 0.9;
          g.fillStyle = p.color;
          g.beginPath(); g.arc(x, y, p.size * (1.2 - lf * 0.5), 0, 6.2832); g.fill();
          break;
        case 'star': {
          g.globalAlpha = Math.min(1, lf * 2);
          g.fillStyle = p.color;
          const s = Math.max(1, Math.round(p.size * (0.5 + lf * 0.5)));
          g.fillRect(Math.round(x - s), Math.round(y), s * 2 + 1, 1);
          g.fillRect(Math.round(x), Math.round(y - s), 1, s * 2 + 1);
          break;
        }
        case 'heart':
          g.globalAlpha = Math.min(1, lf * 2);
          g.fillStyle = p.color;
          g.fillRect(Math.round(x - 2), Math.round(y - 1), 2, 2); g.fillRect(Math.round(x + 1), Math.round(y - 1), 2, 2);
          g.fillRect(Math.round(x - 2), Math.round(y), 5, 1); g.fillRect(Math.round(x - 1), Math.round(y + 1), 3, 1); g.fillRect(Math.round(x), Math.round(y + 2), 1, 1);
          break;
        case 'confetti':
          g.globalAlpha = Math.min(1, lf * 2);
          g.fillStyle = p.color;
          g.fillRect(Math.round(x), Math.round(y), 2, Math.abs(Math.sin(p.rot)) > 0.5 ? 3 : 1);
          break;
        default:
      }
    }
    g.globalAlpha = 1;
  }
}

// ===== معاينات =====
export function drawSkinPreview(canvas: HTMLCanvasElement, skin: Skin, heading: number, t: number, scale = 1.5, size = 0) {
  const g = canvas.getContext('2d')!;
  const w = canvas.width, h = canvas.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,30,80,0.25)';
  g.beginPath(); g.ellipse(w / 2, h * 0.74, 17 * scale, 8.5 * scale, 0, 0, 6.2832); g.fill();
  drawVehicle(g, Math.round(w / 2), Math.round(h * 0.73), {
    skin, heading, t, speed01: 0.15, size, frozen: 0, recoil: 0, roll: t, scale,
  });
}

export function drawMapPreview(canvas: HTMLCanvasElement, map: MapDef) {
  const g = canvas.getContext('2d')!;
  const w = canvas.width, h = canvas.height;
  const th = map.theme;
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, th.night ? th.sky : th.water);
  grad.addColorStop(1, th.deep);
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  const N = map.size;
  const s = (w - 8) / (2 * N);
  const hw = s, hh = s / 2;
  const cx = w / 2, cy = (h - N * s) / 2 - 3;
  for (let d = 0; d <= 2 * N - 2; d++) {
    for (let i = Math.max(0, d - N + 1); i <= Math.min(N - 1, d); i++) {
      const j = d - i;
      const u = ((i + 0.5) / N) * 2 - 1, v = ((j + 0.5) / N) * 2 - 1;
      if (!shapeSolidSafe(map, u, v)) continue;
      const x = cx + (i - j) * hw, y = cy + (i + j) * hh;
      g.fillStyle = th.side;
      g.beginPath(); g.moveTo(x - hw - 0.3, y + hh); g.lineTo(x, y + 2 * hh + 0.3); g.lineTo(x + hw + 0.3, y + hh); g.lineTo(x + hw + 0.3, y + hh + 3); g.lineTo(x, y + 2 * hh + 3); g.lineTo(x - hw - 0.3, y + hh + 3); g.fill();
      g.fillStyle = th.checker ? ((i + j) & 1 ? th.top1 : th.top2) : ((i * 3 + j * 5) % 3 === 0 ? th.top2 : th.top1);
      g.beginPath(); g.moveTo(x, y - 0.3); g.lineTo(x + hw + 0.3, y + hh); g.lineTo(x, y + 2 * hh + 0.3); g.lineTo(x - hw - 0.3, y + hh); g.closePath(); g.fill();
    }
  }
}

const shapeSolidSafe = (m: MapDef, u: number, v: number) => shapeSolid(m.shape, u, v);

export function drawMinimap(canvas: HTMLCanvasElement, w: World) {
  const g = canvas.getContext('2d')!;
  const cw = canvas.width, ch = canvas.height;
  g.clearRect(0, 0, cw, ch);
  const N = w.N;
  const s = Math.min((cw - 2) / (N * 2), (ch - 6) / N);
  const cx = cw / 2, cy = 3;
  for (const t of w.tiles) {
    if (!t.solid || t.state >= 2) continue;
    const x = cx + (t.i - t.j) * s, y = cy + (t.i + t.j) * s * 0.5;
    g.fillStyle = t.state === 1 ? '#ff7a59' : 'rgba(230,246,255,0.85)';
    g.fillRect(Math.floor(x - s * 0.5), Math.floor(y), Math.ceil(s) + 1, Math.ceil(s * 0.5) + 1);
  }
  for (const p of w.players) {
    if (!p.alive) continue;
    const x = cx + (p.x - p.y) * s, y = cy + (p.x + p.y) * s * 0.5;
    if (p.human) {
      g.fillStyle = '#000'; g.fillRect(Math.round(x) - 2, Math.round(y) - 2, 5, 5);
      g.fillStyle = '#ffd23f'; g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
    } else {
      g.fillStyle = p.frozen > 0 ? '#59d6ff' : '#ff4d5a';
      g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
    }
  }
}
