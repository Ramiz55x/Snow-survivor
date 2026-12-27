// ===== بيانات اللعبة: المظاهر والخرائط =====

export type HatType =
  | 'none' | 'beanie' | 'top' | 'crown' | 'helmet' | 'horns' | 'party' | 'cap'
  | 'pirate' | 'ears' | 'halo' | 'headphones' | 'cowboy' | 'wizard' | 'chef' | 'santa';

export type TrailType = 'none' | 'sparkle' | 'fire' | 'rainbow' | 'heart' | 'ice' | 'star';

export interface Skin {
  id: string;
  name: string;
  price: number;
  rarity: 0 | 1 | 2 | 3;
  body: string;
  accent: string;
  hat: HatType;
  hatColor: string;
  scarf: string;
  trail: TrailType;
  snow: string;
}

type Row = [string, number, string, string, HatType, string, string, TrailType?, string?];

const rows: Row[] = [
  ['الكلاسيكي', 0, '#e0453a', '#ffd23f', 'beanie', '#2e86de', '#e0453a'],
  ['الأزرق الجليدي', 60, '#2e9bff', '#bff3ff', 'beanie', '#ffffff', '#2e9bff'],
  ['الصنوبري', 60, '#2fa35b', '#c8f7c5', 'cap', '#1e7a43', '#ffd23f'],
  ['البرتقالي', 80, '#ff8a1f', '#fff3b0', 'beanie', '#7a3b00', '#ff8a1f'],
  ['الوردي', 80, '#ff6fae', '#ffe0ef', 'ears', '#ff6fae', '#ffffff'],
  ['البنفسجي', 100, '#8e5bff', '#e3d6ff', 'beanie', '#4b2bb3', '#ffd23f'],
  ['الأسود الأنيق', 120, '#2b2f3a', '#ff4757', 'top', '#14161c', '#ff4757'],
  ['الذهبي', 140, '#e6b422', '#fff2a8', 'cap', '#8a6a00', '#e6b422'],
  ['الشيف', 150, '#f5f6fa', '#e55039', 'chef', '#ffffff', '#e55039'],
  ['الحفلة', 130, '#00b894', '#fdcb6e', 'party', '#fd79a8', '#fdcb6e'],
  ['الدي جي', 170, '#6c5ce7', '#81ecec', 'headphones', '#2d3436', '#81ecec'],
  ['الخوذة الحمراء', 190, '#d63031', '#2d3436', 'helmet', '#d63031', '#fdcb6e'],
  ['الكاوبوي', 200, '#a0522d', '#f5deb3', 'cowboy', '#6b3e1f', '#c0392b'],
  ['الجندي', 210, '#556b2f', '#8b9a46', 'helmet', '#4b5d23', '#d2b48c'],
  ['الفايكنج', 220, '#8b5a2b', '#d9d9d9', 'horns', '#e8dcc0', '#8b5a2b'],
  ['القرصان', 220, '#222831', '#c0392b', 'pirate', '#15171c', '#c0392b'],
  ['سانتا', 250, '#c0392b', '#ffffff', 'santa', '#c0392b', '#ffffff'],
  ['الساحر', 280, '#3b3b98', '#f8c291', 'wizard', '#1e1e6e', '#f8c291'],
  ['الملكي', 300, '#7b2cbf', '#ffd700', 'crown', '#ffd700', '#e0245e', 'sparkle'],
  ['الملاك', 350, '#f1f2f6', '#ffe58a', 'halo', '#ffe58a', '#ffffff', 'sparkle'],
  ['القط الأسود', 160, '#1e272e', '#ffa801', 'ears', '#1e272e', '#ffa801'],
  ['الدب القطبي', 170, '#dfe6e9', '#74b9ff', 'ears', '#dfe6e9', '#74b9ff'],
  ['النعناع', 110, '#55efc4', '#ffffff', 'beanie', '#00b894', '#ffffff'],
  ['الليموني', 110, '#f6e58d', '#f0932b', 'cap', '#f9ca24', '#f0932b'],
  ['التوت', 120, '#b33771', '#fd7272', 'beanie', '#6d214f', '#fd7272'],
  ['البحري', 120, '#182c61', '#dff9fb', 'cap', '#0a1a45', '#dff9fb'],
  ['الكرز', 130, '#eb2f64', '#ffd1dc', 'party', '#ffffff', '#eb2f64'],
  ['الصحراء', 140, '#e1b12c', '#a05c00', 'cowboy', '#c28b1b', '#e84118'],
  ['الغابة', 150, '#218c74', '#b8e994', 'cap', '#33d9b2', '#b8e994'],
  ['المحيط', 160, '#0abde3', '#c8f4ff', 'beanie', '#0652dd', '#c8f4ff'],
  ['الغروب', 240, '#ff6b6b', '#feca57', 'beanie', '#ee5253', '#feca57', 'fire'],
  ['النار', 420, '#ff4500', '#ffd32a', 'horns', '#2d1b00', '#ffd32a', 'fire', '#fff1d0'],
  ['البركان', 480, '#3d1c12', '#ff5e00', 'helmet', '#ff5e00', '#ffb142', 'fire'],
  ['قوس قزح', 520, '#ffffff', '#ff6bd6', 'party', '#48dbfb', '#feca57', 'rainbow'],
  ['القلب', 460, '#ff5c8a', '#ffd6e0', 'ears', '#ff9ebb', '#ffffff', 'heart'],
  ['الكريستال', 540, '#7ee8fa', '#e8fcff', 'crown', '#c8f4ff', '#7ee8fa', 'ice', '#e6fbff'],
  ['الجليد الأزلي', 600, '#4cc9f0', '#ffffff', 'helmet', '#a0e7ff', '#4cc9f0', 'ice', '#dff6ff'],
  ['النجمة', 560, '#341f97', '#feca57', 'wizard', '#5f27cd', '#feca57', 'star'],
  ['الفضائي', 640, '#576574', '#00d2d3', 'helmet', '#dfe6e9', '#00d2d3', 'star'],
  ['النينجا', 380, '#10151a', '#ff3838', 'headphones', '#ff3838', '#ff3838'],
  ['الروبوت', 400, '#8395a7', '#00e5ff', 'helmet', '#c8d6e5', '#00e5ff'],
  ['الذهب الملكي', 900, '#ffc312', '#fff200', 'crown', '#ffd700', '#c0392b', 'sparkle', '#fff3b8'],
  ['الماسي', 1000, '#18dcff', '#ffffff', 'crown', '#7efff5', '#18dcff', 'ice', '#e0ffff'],
  ['الشبح', 700, '#dfe4ea', '#a4b0be', 'wizard', '#ced6e0', '#a4b0be', 'ice', '#f1f2f6'],
  ['التنين', 1100, '#10ac84', '#ff9f43', 'horns', '#ff6b00', '#ff9f43', 'fire', '#d6ffe9'],
  ['الشتاء السحري', 850, '#5352ed', '#7bed9f', 'santa', '#2ed573', '#ffffff', 'sparkle'],
  ['الأرنب', 330, '#fab1a0', '#ffffff', 'ears', '#ffeaa7', '#ffffff'],
  ['السماوي', 360, '#00cec9', '#ffeaa7', 'halo', '#ffeaa7', '#00cec9', 'sparkle'],
  ['الشوكولاتة', 310, '#6f4e37', '#f5d0a9', 'chef', '#f5f0e6', '#c8a27a'],
  ['الفراولة', 320, '#ff3f6c', '#7bed9f', 'party', '#7bed9f', '#ffffff', 'heart'],
  ['القمر', 780, '#2f3640', '#f5f6fa', 'top', '#f5f6fa', '#fbc531', 'star', '#f4f1ff'],
  ['الأسطورة', 1500, '#ff0080', '#00f5ff', 'crown', '#ffe600', '#00f5ff', 'rainbow', '#fff0fa'],
  ['الإمبراطور', 1800, '#1b1464', '#ffd700', 'crown', '#ffd700', '#ff4757', 'star', '#fff6cf'],
  ['سيد الثلج', 2000, '#e8f8ff', '#00b0ff', 'wizard', '#00b0ff', '#ffffff', 'ice', '#ffffff'],
  ['الفحم', 90, '#353b48', '#dcdde1', 'top', '#2f3640', '#dcdde1'],
];

export const SKINS: Skin[] = rows.map((r, i) => ({
  id: 's' + i,
  name: r[0],
  price: r[1],
  rarity: r[1] < 150 ? 0 : r[1] < 400 ? 1 : r[1] < 800 ? 2 : 3,
  body: r[2],
  accent: r[3],
  hat: r[4],
  hatColor: r[5],
  scarf: r[6],
  trail: r[7] ?? 'none',
  snow: r[8] ?? '#f4fbff',
}));

export const RARITY_NAMES = ['عادي', 'نادر', 'أسطوري', 'خرافي'];
export const RARITY_COLORS = ['#9fb4c7', '#4ea8ff', '#c06bff', '#ffb521'];

// ===== الخرائط =====
export type ShapeName =
  | 'circle' | 'square' | 'diamond' | 'plus' | 'ring' | 'star' | 'heart' | 'islands' | 'hexagon'
  | 'crescent' | 'xshape' | 'blob' | 'twin' | 'triangle' | 'grid' | 'hshape' | 'cring' | 'rink'
  | 'bridges' | 'peak';

export type DecoType = 'pine' | 'rock' | 'crystal' | 'igloo' | 'pile' | 'lamp';

export interface MapTheme {
  top1: string;
  top2: string;
  side: string;
  deep: string; // لون الماء/الهاوية السفلي
  water: string; // لون الماء العلوي
  sky: string;
  accent: string;
  night?: boolean;
  checker?: boolean;
  grid?: boolean;
  aurora?: [string, string];
}

export interface MapDef {
  id: string;
  name: string;
  desc: string;
  shape: ShapeName;
  size: number;
  anchor?: [number, number]; // (u,v) في [-1,1]
  theme: MapTheme;
  deco: DecoType[];
  obstacles: number;
}

// تكبير كل الخرائط: الطول والعرض × MAP_SCALE، والعقبات تزيد مع المساحة
export const MAP_SCALE = 1.5;

const BASE_MAPS: MapDef[] = [
  { id: 'm0', name: 'البحيرة المتجمدة', desc: 'جزيرة دائرية كلاسيكية', shape: 'circle', size: 24,
    theme: { top1: '#f2fbff', top2: '#dcf1ff', side: '#8fc4e8', water: '#2a7fc0', deep: '#0b3a73', sky: '#8fd3ff', accent: '#bfe8ff' },
    deco: ['pine', 'rock'], obstacles: 10 },
  { id: 'm1', name: 'مربع الجليد', desc: 'ساحة مربعة واسعة', shape: 'square', size: 22,
    theme: { top1: '#ecf7ff', top2: '#cfe6f7', side: '#7fb0d6', water: '#2d78b8', deep: '#0a3366', sky: '#9ad8ff', accent: '#a4d4f5', grid: true },
    deco: ['rock', 'pile'], obstacles: 9 },
  { id: 'm2', name: 'قمة الألماس', desc: 'جزيرة على شكل معيّن', shape: 'diamond', size: 26,
    theme: { top1: '#e6fbff', top2: '#c4f1fb', side: '#62c4dc', water: '#17a2b8', deep: '#06485a', sky: '#8ff0ff', accent: '#7ee8fa' },
    deco: ['crystal', 'rock'], obstacles: 12 },
  { id: 'm3', name: 'صليب الصقيع', desc: 'ممرات متقاطعة', shape: 'plus', size: 26,
    theme: { top1: '#f4f4ff', top2: '#dcdcf7', side: '#9c9ce0', water: '#4b4bb0', deep: '#16165e', sky: '#b8b8ff', accent: '#c8c8ff' },
    deco: ['pine', 'pile'], obstacles: 10 },
  { id: 'm4', name: 'الحلقة الجليدية', desc: 'حلقة حول هاوية', shape: 'ring', size: 26, anchor: [0.72, 0],
    theme: { top1: '#eefcf8', top2: '#cdf3e8', side: '#6cc9b0', water: '#12998a', deep: '#05453f', sky: '#9ff5e0', accent: '#8ae8d0' },
    deco: ['rock', 'crystal'], obstacles: 11 },
  { id: 'm5', name: 'جزيرة النجمة', desc: 'خمسة أذرع جليدية', shape: 'star', size: 28,
    theme: { top1: '#fff9e8', top2: '#ffeec2', side: '#e8b45c', water: '#d97a2b', deep: '#6b2a05', sky: '#ffd08a', accent: '#ffd98a' },
    deco: ['rock', 'lamp'], obstacles: 11 },
  { id: 'm6', name: 'قلب الحلوى', desc: 'جزيرة وردية حالمة', shape: 'heart', size: 26,
    theme: { top1: '#fff0f6', top2: '#ffd9e8', side: '#f08ab4', water: '#d6477f', deep: '#6b1238', sky: '#ffb8d6', accent: '#ffc2dc', checker: true },
    deco: ['pile', 'crystal'], obstacles: 9 },
  { id: 'm7', name: 'الجزر الأربع', desc: 'جزر يربطها جسور رفيعة', shape: 'islands', size: 28,
    theme: { top1: '#f0fff4', top2: '#d3f5df', side: '#79c796', water: '#1f9d6b', deep: '#07442c', sky: '#a8f5c9', accent: '#9deabb' },
    deco: ['pine', 'igloo'], obstacles: 9 },
  { id: 'm8', name: 'سداسي القطب', desc: 'منصة سداسية', shape: 'hexagon', size: 24,
    theme: { top1: '#eef3ff', top2: '#d0dcfa', side: '#7a93d6', water: '#2f52b8', deep: '#0b1c63', sky: '#a5bcff', accent: '#b4c6ff', grid: true },
    deco: ['crystal', 'rock'], obstacles: 9 },
  { id: 'm9', name: 'هلال الليل', desc: 'ليلة قطبية بالشفق', shape: 'crescent', size: 26, anchor: [-0.45, 0],
    theme: { top1: '#c9d8f5', top2: '#aebfe6', side: '#5c6fb0', water: '#1c2a6b', deep: '#050a2e', sky: '#0b1240', accent: '#8fa5e8', night: true, aurora: ['#3bffb0', '#8a5bff'] },
    deco: ['lamp', 'pine'], obstacles: 9 },
  { id: 'm10', name: 'ممر X', desc: 'طريقان متقاطعان', shape: 'xshape', size: 28,
    theme: { top1: '#f8f0ff', top2: '#e2cff7', side: '#a77ad6', water: '#6a2fb0', deep: '#2a0a63', sky: '#d2a8ff', accent: '#d9b8ff' },
    deco: ['crystal', 'pile'], obstacles: 11 },
  { id: 'm11', name: 'الأرخبيل', desc: 'جزيرة بحواف متعرجة', shape: 'blob', size: 26,
    theme: { top1: '#f3fdff', top2: '#d9f1f7', side: '#8ec3d1', water: '#2b8aa6', deep: '#0a3a4d', sky: '#a5e4f5', accent: '#b0e6f2' },
    deco: ['pine', 'rock', 'igloo'], obstacles: 13 },
  { id: 'm12', name: 'البحيرتان التوأم', desc: 'دائرتان متداخلتان', shape: 'twin', size: 28,
    theme: { top1: '#fff4ee', top2: '#ffe0d2', side: '#e69a78', water: '#c75a3a', deep: '#5e1e0c', sky: '#ffbfa3', accent: '#ffc9ae' },
    deco: ['rock', 'pile'], obstacles: 11 },
  { id: 'm13', name: 'مثلث الصقيع', desc: 'قمة مثلثة حادة', shape: 'triangle', size: 28,
    theme: { top1: '#eaf6ff', top2: '#cbe4f7', side: '#6fa3cf', water: '#2766a8', deep: '#082a5c', sky: '#87c6ff', accent: '#9fcfff' },
    deco: ['pine', 'rock'], obstacles: 9 },
  { id: 'm14', name: 'شبكة الجسور', desc: 'تسع جزر صغيرة', shape: 'grid', size: 28,
    theme: { top1: '#f7ffe9', top2: '#e1f5bd', side: '#9bc255', water: '#5e9421', deep: '#233f06', sky: '#c9f58a', accent: '#d2f59a', checker: true },
    deco: ['pine', 'pile'], obstacles: 8 },
  { id: 'm15', name: 'ساحة H', desc: 'برجان وجسر', shape: 'hshape', size: 26,
    theme: { top1: '#fff0f0', top2: '#ffd6d6', side: '#e58a8a', water: '#b83b3b', deep: '#5a0f0f', sky: '#ff9d9d', accent: '#ffb3b3' },
    deco: ['rock', 'lamp'], obstacles: 9 },
  { id: 'm16', name: 'الهلال المفتوح', desc: 'حلقة بفتحة', shape: 'cring', size: 26, anchor: [-0.74, 0],
    theme: { top1: '#e9fffb', top2: '#c4f5ee', side: '#55b8ae', water: '#128a86', deep: '#03423f', sky: '#06302f', accent: '#7defe4', night: true, aurora: ['#6bffcf', '#4aa8ff'] },
    deco: ['crystal', 'lamp'], obstacles: 10 },
  { id: 'm17', name: 'جبل الثلج', desc: 'قمة وعرة ضخمة', shape: 'peak', size: 28,
    theme: { top1: '#ffffff', top2: '#e8f1f7', side: '#a9c0cf', water: '#4b7a96', deep: '#13303f', sky: '#c3dcea', accent: '#d8e8f2' },
    deco: ['pine', 'rock', 'igloo'], obstacles: 15 },
  { id: 'm18', name: 'جسور الجليد', desc: 'مربعات متصلة بجسور', shape: 'bridges', size: 28,
    theme: { top1: '#fff8e1', top2: '#ffecb3', side: '#d9a93a', water: '#a8720f', deep: '#4a2e00', sky: '#ffd77a', accent: '#ffe29a', grid: true },
    deco: ['rock', 'crystal'], obstacles: 8 },
  { id: 'm19', name: 'حلبة الشفق', desc: 'الحلبة النهائية', shape: 'rink', size: 28,
    theme: { top1: '#d8c8ff', top2: '#bda8f5', side: '#7a5bd0', water: '#35208a', deep: '#0c0536', sky: '#1a0b4d', accent: '#a78bfa', night: true, checker: true, aurora: ['#ff5ecb', '#5ee0ff'] },
    deco: ['crystal', 'lamp'], obstacles: 8 },
];

export const MAPS: MapDef[] = BASE_MAPS.map((m) => ({
  ...m,
  size: Math.round(m.size * MAP_SCALE),
  obstacles: Math.round(m.obstacles * 2),
}));

// ===== أشكال الخرائط (u,v في [-1,1]) =====
export function shapeSolid(shape: ShapeName, u: number, v: number): boolean {
  const r = Math.hypot(u, v);
  const th = Math.atan2(v, u);
  switch (shape) {
    case 'circle': return r <= 0.98;
    case 'square': {
      const a = Math.abs(u), b = Math.abs(v);
      if (a > 0.92 || b > 0.92) return false;
      if (a > 0.72 && b > 0.72) return Math.hypot(a - 0.72, b - 0.72) < 0.2;
      return true;
    }
    case 'diamond': return Math.abs(u) + Math.abs(v) <= 1.05;
    case 'plus': return (Math.abs(u) <= 0.36 && Math.abs(v) <= 0.97) || (Math.abs(v) <= 0.36 && Math.abs(u) <= 0.97);
    case 'ring': return r <= 0.98 && r >= 0.5;
    case 'star': return r <= 0.36 + 0.62 * Math.pow(Math.abs(Math.cos(2.5 * (th + Math.PI / 2))), 1.6);
    case 'heart': {
      const x = u * 1.25, y = -v * 1.25 + 0.15;
      const a = x * x + y * y - 1;
      return a * a * a - x * x * y * y * y <= 0;
    }
    case 'islands': {
      const cs = [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]];
      for (const c of cs) if (Math.hypot(u - c[0], v - c[1]) < 0.36) return true;
      if (r < 0.3) return true;
      if ((Math.abs(u - v) < 0.1 || Math.abs(u + v) < 0.1) && r < 0.9) return true;
      return false;
    }
    case 'hexagon': return Math.max(Math.abs(u) * 0.866 + Math.abs(v) * 0.5, Math.abs(v)) <= 0.95;
    case 'crescent': return r <= 0.98 && Math.hypot(u - 0.42, v) > 0.78;
    case 'xshape': return (Math.abs(u - v) < 0.34 || Math.abs(u + v) < 0.34) && Math.abs(u) < 0.96 && Math.abs(v) < 0.96;
    case 'blob': return r <= 0.72 + 0.17 * Math.sin(3 * th + 1) + 0.1 * Math.sin(5 * th + 2) + 0.07 * Math.sin(8 * th);
    case 'twin': return Math.hypot(u - 0.42, v) < 0.56 || Math.hypot(u + 0.42, v) < 0.56;
    case 'triangle': return v >= -0.85 && v <= 0.85 && Math.abs(u) <= (v + 0.85) * 0.58;
    case 'grid': {
      const cs = [-0.68, 0, 0.68];
      for (const a of cs) for (const b of cs) if (Math.abs(u - a) < 0.25 && Math.abs(v - b) < 0.25) return true;
      for (const a of cs) if (Math.abs(u - a) < 0.07 && Math.abs(v) < 0.93) return true;
      for (const b of cs) if (Math.abs(v - b) < 0.07 && Math.abs(u) < 0.93) return true;
      return false;
    }
    case 'hshape':
      return (Math.abs(u) >= 0.6 && Math.abs(u) <= 0.95 && Math.abs(v) <= 0.95) || (Math.abs(v) <= 0.2 && Math.abs(u) <= 0.95);
    case 'cring': return r <= 0.98 && r >= 0.52 && !(th > -0.35 && th < 0.35 && u > 0);
    case 'rink': {
      const a = Math.abs(u), b = Math.abs(v);
      if (a > 0.6 || b > 0.96) return false;
      if (b > 0.68) return Math.hypot(a, b - 0.68) < 0.62;
      return true;
    }
    case 'bridges': {
      const cs = [[-0.62, -0.62], [0.62, -0.62], [-0.62, 0.62], [0.62, 0.62], [0, 0]];
      for (const c of cs) if (Math.abs(u - c[0]) < 0.3 && Math.abs(v - c[1]) < 0.3) return true;
      if (Math.abs(u) < 0.08 && Math.abs(v) < 0.9) return true;
      if (Math.abs(v) < 0.08 && Math.abs(u) < 0.9) return true;
      if (Math.abs(Math.abs(u) - 0.62) < 0.08 && Math.abs(v) < 0.64) return true;
      if (Math.abs(Math.abs(v) - 0.62) < 0.08 && Math.abs(u) < 0.64) return true;
      return false;
    }
    case 'peak':
      return r <= 0.8 + 0.14 * Math.sin(4 * th + 0.5) + 0.12 * Math.sin(7 * th + 1.7) + 0.06 * Math.sin(11 * th);
  }
  return false;
}

export const AI_NAMES = [
  'Frosty', 'Blizzard', 'ثلجي', 'Yeti', 'Olaf', 'Icy', 'Polar', 'جليد', 'Snowy', 'Glacier', 'صقيع', 'Mr.Freeze', 'Aurora', 'Nuqta',
];

// ===== أدوات =====
export function mulberry32(a: number) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(i: number, j: number, s = 0) {
  let h = (i * 374761393 + j * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
