import { AI_NAMES, DecoType, MapDef, Skin, SKINS, hash2, mulberry32, shapeSolid } from './data';

export const MAXV = 3.7; // أقصى سرعة (بلاط/ثانية)
export const BALL_MIN = 0.1;
export const FREEZE_TIME = 2.0;
export const CRACK_TIME = 1.7;
export const BODY_R = 0.5; // نصف قطر جسم اللاعب (لا يمكن اختراقه)
export const CLASH_PUSH = 5; // قوة الارتداد عند تصادم كرتين من الأمام
export const STUN_TIME = 0.3; // مدة فقدان التحكم أثناء الارتداد

// نصف قطر كرة الثلج (مطابق تقريباً لحجمها المرسوم)
const ballR = (size: number) => 0.15 + size * 0.4;
// موقع الكرة المحمولة أمام المجراف
const heldBall = (p: Player) => {
  const f = 0.62 + (3 + p.size * 9) / 21;
  return { x: p.x + Math.cos(p.heading) * f, y: p.y + Math.sin(p.heading) * f };
};

export interface Tile {
  i: number;
  j: number;
  solid: boolean;
  state: 0 | 1 | 2 | 3; // سليم، يتشقق، يسقط، اختفى
  t: number;
  fallY: number;
  fallV: number;
  crackAt: number;
  variant: number;
  core: boolean;
}

export interface Obstacle {
  x: number;
  y: number;
  r: number;
  type: DecoType;
  seed: number;
  tile: Tile;
}

export interface AIState {
  timer: number;
  release: number;
  want: number;
  skill: number;
  lastAng: number;
  tgt: Player | null;
  err: number;
  collectT: number;
  speedMul: number;
  cool: number;
  hostileAt: number;
  wander: number;
  wanderT: number;
}

export interface Player {
  id: number;
  name: string;
  skin: Skin;
  human: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  heading: number;
  size: number;
  charging: boolean;
  frozen: number;
  stun: number;
  alive: boolean;
  falling: boolean;
  gone: boolean;
  fz: number;
  fv: number;
  spin: number;
  kills: number;
  rank: number;
  lastHitBy: Player | null;
  lastHitT: number;
  inX: number;
  inY: number;
  inM: number;
  hitFlash: number;
  recoil: number;
  speed: number;
  roll: number;
  unsup: number;
  ai: AIState | null;
  phase: number;
}

export interface Ball {
  owner: Player;
  x: number;
  y: number;
  dx: number;
  dy: number;
  speed: number;
  size: number;
  dist: number;
  maxDist: number;
  roll: number;
  fz: number;
  falling: boolean;
  alive: boolean;
  age: number;
}

export interface Ev {
  k: 'fire' | 'hit' | 'burst' | 'splat' | 'crack' | 'tilefall' | 'splash' | 'fall' | 'die' | 'go' | 'count' | 'win' | 'tilesplash' | 'freezeEnd';
  x: number;
  y: number;
  s?: number;
  dx?: number;
  dy?: number;
  p?: Player;
  q?: Player | null;
  tile?: Tile;
}

export interface WorldOpts {
  map: MapDef;
  skin: Skin;
  demo?: boolean;
  seed?: number;
  name?: string;
  aiCount?: number;
}

const angDiff = (a: number, b: number) => {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

export class World {
  map: MapDef;
  N: number;
  tiles: Tile[] = [];
  players: Player[] = [];
  balls: Ball[] = [];
  obstacles: Obstacle[] = [];
  events: Ev[] = [];
  time = 0;
  countdown: number;
  anchor = { x: 0, y: 0 };
  human: Player | null = null;
  over = false;
  overT = 0;
  winner: Player | null = null;
  demo: boolean;
  rng: () => number;
  solidCount = 0;
  aliveTiles = 0;

  constructor(opts: WorldOpts) {
    this.map = opts.map;
    this.N = opts.map.size;
    this.demo = !!opts.demo;
    this.rng = mulberry32(opts.seed ?? ((Math.random() * 1e9) | 0));
    this.countdown = this.demo ? 0 : 3.2;
    this.buildTiles();
    this.buildSchedule();
    this.spawnPlayers(opts);
    this.buildObstacles();
  }

  tile(i: number, j: number): Tile | null {
    if (i < 0 || j < 0 || i >= this.N || j >= this.N) return null;
    const t = this.tiles[j * this.N + i];
    return t.solid ? t : null;
  }

  tileAt(x: number, y: number) {
    return this.tile(Math.floor(x), Math.floor(y));
  }

  supported(x: number, y: number) {
    const t = this.tileAt(x, y);
    return !!t && t.state < 2;
  }

  tileSafe(x: number, y: number) {
    const t = this.tileAt(x, y);
    return !!t && t.state === 0;
  }

  private buildTiles() {
    const N = this.N;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const u = ((i + 0.5) / N) * 2 - 1;
        const v = ((j + 0.5) / N) * 2 - 1;
        const solid = shapeSolid(this.map.shape, u, v);
        if (solid) this.solidCount++;
        this.tiles.push({
          i, j, solid, state: 0, t: 0, fallY: 0, fallV: 0, crackAt: Infinity,
          variant: Math.floor(hash2(i, j, 7) * 4), core: false,
        });
      }
    }
    this.aliveTiles = this.solidCount;
    // مرساة المنطقة النهائية
    const [au, av] = this.map.anchor ?? [0, 0];
    const ax = ((au + 1) / 2) * N, ay = ((av + 1) / 2) * N;
    let best = 1e9;
    for (const t of this.tiles) {
      if (!t.solid) continue;
      const d = Math.hypot(t.i + 0.5 - ax, t.j + 0.5 - ay);
      if (d < best) { best = d; this.anchor = { x: t.i + 0.5, y: t.j + 0.5 }; }
    }
  }

  private buildSchedule() {
    const scale = this.demo ? 0.3 : 1;
    const list = this.tiles.filter((t) => t.solid).map((t) => ({
      t,
      d: Math.hypot(t.i + 0.5 - this.anchor.x, t.j + 0.5 - this.anchor.y),
    }));
    const outer = list.filter((o) => o.d >= 2.1).map((o) => ({ ...o, key: o.d + hash2(o.t.i, o.t.j, 3) * 1.8 }));
    const core = list.filter((o) => o.d < 2.1).sort((a, b) => b.d - a.d);
    for (const o of list) if (o.d < 2.1) o.t.core = true;
    outer.sort((a, b) => b.key - a.key);
    const M = Math.max(1, outer.length - 1);
    outer.forEach((o, k) => {
      o.t.crackAt = (12 + Math.pow(k / M, 0.92) * 158) * scale;
    });
    // مرحلة الموت المفاجئ: المنطقة النهائية تتقلص ببطء حتى 4 بلاطات
    core.forEach((o, k) => {
      if (k < core.length - 4) o.t.crackAt = (186 + k * 2.6) * scale;
    });
  }

  private spawnPlayers(opts: WorldOpts) {
    const N = this.N;
    const rng = this.rng;
    const cand = this.tiles.filter((t) => {
      if (!t.solid) return false;
      let n = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (this.tile(t.i + di, t.j + dj)) n++;
      return n >= 8 && Math.hypot(t.i + 0.5 - this.anchor.x, t.j + 0.5 - this.anchor.y) > 2.8;
    });
    const total = (opts.aiCount ?? 14) + 1;
    const spots: { x: number; y: number }[] = [];
    let minD = 6;
    let guard = 0;
    while (spots.length < total && guard++ < 4000) {
      const t = cand[Math.floor(rng() * cand.length)];
      if (!t) break;
      const x = t.i + 0.5, y = t.j + 0.5;
      if (spots.every((s) => Math.hypot(s.x - x, s.y - y) >= minD)) spots.push({ x, y });
      if (guard % 200 === 0) minD = Math.max(1.8, minD - 0.3);
    }
    while (spots.length < total) spots.push({ x: this.anchor.x + rng() * 2 - 1, y: this.anchor.y + rng() * 2 - 1 });
    // ترتيب عشوائي
    for (let i = spots.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [spots[i], spots[j]] = [spots[j], spots[i]];
    }
    const names = [...AI_NAMES].sort(() => rng() - 0.5);
    const others = SKINS.filter((s) => s.id !== opts.skin.id).sort(() => rng() - 0.5);
    void N;
    for (let k = 0; k < total; k++) {
      const s = spots[k];
      const human = k === 0 && !this.demo;
      const p = this.makePlayer(k, human ? (opts.name ?? 'أنت') : names[k % names.length], human ? opts.skin : (this.demo && k === 0 ? opts.skin : others[k % others.length]), human, s.x, s.y);
      this.players.push(p);
      if (human) this.human = p;
    }
  }

  private makePlayer(id: number, name: string, skin: Skin, human: boolean, x: number, y: number): Player {
    const rng = this.rng;
    return {
      id, name, skin, human, x, y, vx: 0, vy: 0,
      heading: Math.atan2(this.anchor.y - y, this.anchor.x - x),
      size: 0, charging: false, frozen: 0, stun: 0, alive: true, falling: false, gone: false, fz: 0, fv: 0, spin: 0,
      kills: 0, rank: 0, lastHitBy: null, lastHitT: -99, inX: 0, inY: 0, inM: 0, hitFlash: 0, recoil: 0,
      speed: 0, roll: 0, unsup: 0, phase: rng() * 6.28,
      ai: human ? null : {
        timer: rng() * 0.3, release: 0, want: 0.22 + rng() * 0.65, skill: 0.5 + rng() * 0.5,
        lastAng: rng() * 6.28, tgt: null, err: 0, collectT: 0, speedMul: 0.84 + rng() * 0.12,
        cool: 0, hostileAt: 10 + rng() * 30, wander: rng() * 6.28, wanderT: rng() * 3,
      },
    };
  }

  private buildObstacles() {
    const rng = this.rng;
    const cand = this.tiles.filter((t) => {
      if (!t.solid) return false;
      if (!this.tile(t.i + 1, t.j) || !this.tile(t.i - 1, t.j) || !this.tile(t.i, t.j + 1) || !this.tile(t.i, t.j - 1)) return false;
      if (Math.hypot(t.i + 0.5 - this.anchor.x, t.j + 0.5 - this.anchor.y) < 3) return false;
      for (const p of this.players) if (Math.hypot(p.x - t.i - 0.5, p.y - t.j - 0.5) < 2.2) return false;
      return true;
    });
    let guard = 0;
    while (this.obstacles.length < this.map.obstacles && guard++ < 600 && cand.length) {
      const t = cand[Math.floor(rng() * cand.length)];
      const x = t.i + 0.5, y = t.j + 0.5;
      if (this.obstacles.some((o) => Math.hypot(o.x - x, o.y - y) < 2.4)) continue;
      const type = this.map.deco[Math.floor(rng() * this.map.deco.length)];
      this.obstacles.push({ x, y, r: type === 'pile' ? 0.3 : 0.38, type, seed: rng(), tile: t });
    }
  }

  aliveCount() {
    let n = 0;
    for (const p of this.players) if (p.alive) n++;
    return n;
  }

  emit(e: Ev) {
    this.events.push(e);
  }

  // ===== التحديث =====
  update(dt: number, inp: { x: number; y: number; m: number }) {
    if (this.countdown > 0) {
      const prev = Math.ceil(this.countdown);
      this.countdown -= dt;
      const now = Math.ceil(this.countdown);
      if (now !== prev && now > 0 && now <= 3) this.emit({ k: 'count', x: 0, y: 0, s: now });
      if (this.countdown <= 0) this.emit({ k: 'go', x: 0, y: 0 });
      // حركة بسيطة أثناء العد
      for (const p of this.players) p.phase += dt * 2;
      return;
    }
    this.time += dt;
    this.updateTiles(dt);
    for (const p of this.players) this.updatePlayer(p, dt, inp);
    this.collideBalls(dt);
    this.updateBalls(dt);
    this.collide();
    if (!this.over) {
      const alive = this.aliveCount();
      if (alive <= 1 && (this.time > 4 || this.demo)) {
        this.overT += dt;
        if (this.overT > 1.3) {
          this.over = true;
          this.winner = this.players.find((p) => p.alive) ?? null;
          if (this.winner) {
            this.winner.rank = 1;
            this.emit({ k: 'win', x: this.winner.x, y: this.winner.y, p: this.winner });
          }
        }
      }
    }
  }

  private updateTiles(dt: number) {
    for (const t of this.tiles) {
      if (!t.solid || t.state === 3) continue;
      if (t.state === 0) {
        if (this.time >= t.crackAt) {
          t.state = 1; t.t = 0;
          this.emit({ k: 'crack', x: t.i + 0.5, y: t.j + 0.5, tile: t });
        }
      } else if (t.state === 1) {
        t.t += dt;
        if (t.t >= CRACK_TIME) {
          t.state = 2; t.fallV = 0; t.fallY = 0;
          this.aliveTiles--;
          this.emit({ k: 'tilefall', x: t.i + 0.5, y: t.j + 0.5, tile: t });
        }
      } else if (t.state === 2) {
        t.fallV += 300 * dt;
        t.fallY += t.fallV * dt;
        if (t.fallY > 95) {
          t.state = 3;
          this.emit({ k: 'tilesplash', x: t.i + 0.5, y: t.j + 0.5, tile: t });
        }
      }
    }
  }

  private updatePlayer(p: Player, dt: number, inp: { x: number; y: number; m: number }) {
    p.phase += dt * (3 + p.speed * 2);
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 4);
    if (p.falling) {
      p.fv += 340 * dt;
      p.fz -= p.fv * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.99; p.vy *= 0.99;
      if (p.fz < -130 && !p.gone) {
        p.gone = true;
        this.emit({ k: 'splash', x: p.x, y: p.y, s: 1, p });
      }
      return;
    }
    if (!p.alive) return;

    if (p.ai) this.aiThink(p, dt);
    else { p.inX = inp.x; p.inY = inp.y; p.inM = inp.m; }

    const frozen = p.frozen > 0;
    if (frozen) {
      p.frozen -= dt;
      if (p.frozen <= 0) this.emit({ k: 'freezeEnd', x: p.x, y: p.y, p });
    }
    const stunned = p.stun > 0;
    if (stunned) p.stun -= dt;
    const mag = frozen || this.over ? 0 : p.inM;
    const sm = p.ai ? p.ai.speedMul : 1;
    const tx = p.inX * mag * MAXV * sm, ty = p.inY * mag * MAXV * sm;
    if (frozen || stunned) {
      const f = Math.exp((frozen ? -1.7 : -3) * dt);
      p.vx *= f; p.vy *= f;
    } else {
      const k = Math.min(1, (mag > 0.05 ? 5.2 : 2.4) * dt);
      p.vx += (tx - p.vx) * k;
      p.vy += (ty - p.vy) * k;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.speed = Math.hypot(p.vx, p.vy);
    p.roll += p.speed * dt;

    if (mag > 0.15) {
      const target = Math.atan2(p.inY, p.inX);
      const d = angDiff(target, p.heading);
      const step = 9.5 * dt;
      p.heading += Math.abs(d) < step ? d : Math.sign(d) * step;
    }

    // تجميع الثلج / الإطلاق
    const charging = mag > 0.2 && !frozen && !stunned;
    if (charging) {
      p.size = Math.min(1, p.size + (0.12 + 0.32 * (p.speed / MAXV)) * dt);
    } else if (p.charging && !frozen) {
      if (p.size >= BALL_MIN) this.fire(p);
      else p.size = 0;
    }
    p.charging = charging;

    // عقبات
    for (const o of this.obstacles) {
      if (o.tile.state >= 2) continue;
      const dx = p.x - o.x, dy = p.y - o.y;
      const d = Math.hypot(dx, dy);
      const min = o.r + 0.4;
      if (d < min && d > 0.0001) {
        const nx = dx / d, ny = dy / d;
        p.x = o.x + nx * min; p.y = o.y + ny * min;
        const vn = p.vx * nx + p.vy * ny;
        if (vn < 0) { p.vx -= vn * nx * 1.4; p.vy -= vn * ny * 1.4; }
      }
    }

    // السقوط
    if (!this.supported(p.x, p.y)) {
      p.unsup += dt;
      if (p.unsup > 0.14) this.startFall(p);
    } else p.unsup = 0;
  }

  private startFall(p: Player) {
    const rank = this.aliveCount();
    p.alive = false;
    p.falling = true;
    p.fz = 0; p.fv = -60;
    p.spin = (this.rng() - 0.5) * 7;
    p.rank = rank;
    p.size = 0; p.charging = false; p.frozen = 0;
    let killer: Player | null = null;
    if (p.lastHitBy && p.lastHitBy !== p && this.time - p.lastHitT < 7) {
      killer = p.lastHitBy;
      killer.kills++;
    }
    this.emit({ k: 'fall', x: p.x, y: p.y, p, q: killer });
    this.emit({ k: 'die', x: p.x, y: p.y, p, q: killer });
  }

  private fire(p: Player) {
    const size = p.size;
    const dx = Math.cos(p.heading), dy = Math.sin(p.heading);
    const b: Ball = {
      owner: p, x: p.x + dx * 0.75, y: p.y + dy * 0.75, dx, dy,
      speed: 11 - 3 * size, size, dist: 0, maxDist: 8 + 7 * size, roll: 0, fz: 0, falling: false, alive: true, age: 0,
    };
    this.balls.push(b);
    p.size = 0;
    p.recoil = 1;
    p.vx -= dx * 0.8; p.vy -= dy * 0.8;
    this.emit({ k: 'fire', x: b.x, y: b.y, s: size, dx, dy, p });
    if (p.ai) { p.ai.want = 0.22 + this.rng() * 0.65; p.ai.collectT = 0; p.ai.cool = 5 + this.rng() * 6; }
  }

  private updateBalls(dt: number) {
    for (const b of this.balls) {
      if (!b.alive) continue;
      b.age += dt;
      const step = b.speed * dt;
      b.x += b.dx * step; b.y += b.dy * step;
      b.dist += step;
      b.roll += step * 2.2;
      if (b.falling) {
        b.fz -= 180 * dt * (1 + b.age);
        if (b.fz < -40) { b.alive = false; this.emit({ k: 'splash', x: b.x, y: b.y, s: 0.4 }); }
        continue;
      }
      if (!this.supported(b.x, b.y)) { b.falling = true; continue; }
      // عقبات
      let dead = false;
      for (const o of this.obstacles) {
        if (o.tile.state >= 2) continue;
        if (Math.hypot(o.x - b.x, o.y - b.y) < o.r + 0.1 + b.size * 0.25) {
          this.emit({ k: 'splat', x: b.x, y: b.y, s: b.size });
          b.alive = false; dead = true; break;
        }
      }
      if (dead) continue;
      // لاعبون
      const br = 0.1 + b.size * 0.3;
      for (const p of this.players) {
        if (!p.alive || p === b.owner) continue;
        if (b.age < 0.04) continue;
        if (Math.hypot(p.x - b.x, p.y - b.y) < br + 0.42) {
          this.hit(p, b);
          dead = true; break;
        }
      }
      if (dead) continue;
      if (b.dist >= b.maxDist) {
        b.alive = false;
        this.emit({ k: 'splat', x: b.x, y: b.y, s: b.size });
      }
    }
    if (this.balls.length > 30) this.balls = this.balls.filter((b) => b.alive);
    else if (this.balls.some((b) => !b.alive)) this.balls = this.balls.filter((b) => b.alive);
  }

  private hit(p: Player, b: Ball) {
    b.alive = false;
    this.freezeHit(p, b.owner, b.size, b.dx, b.dy, b.x, b.y);
  }

  // تجميد ودفع حسب حجم الكرة (للكرة المقذوفة وللضربة من الخلف)
  private freezeHit(p: Player, by: Player, size: number, dx: number, dy: number, x: number, y: number) {
    const pow = 4.2 + 7.5 * size;
    p.vx = dx * pow;
    p.vy = dy * pow;
    p.frozen = FREEZE_TIME;
    p.stun = 0;
    if (p.size > 0.04 || p.charging) {
      this.emit({ k: 'burst', x: p.x + Math.cos(p.heading) * 0.8, y: p.y + Math.sin(p.heading) * 0.8, s: Math.max(0.3, p.size), p });
    }
    p.size = 0;
    p.charging = false;
    p.lastHitBy = by;
    p.lastHitT = this.time;
    p.hitFlash = 0.35;
    this.emit({ k: 'hit', x, y, s: size, dx, dy, p, q: by });
    if (p.ai) p.ai.release = 0;
  }

  // تصادم كرتين ثلج أثناء الانطلاق (فحص المسار كاملاً حتى لا تعبر إحداهما الأخرى)
  private collideBalls(dt: number) {
    const bs = this.balls;
    for (let a = 0; a < bs.length; a++) {
      const b = bs[a];
      if (!b.alive || b.falling) continue;
      for (let c = a + 1; c < bs.length; c++) {
        const o = bs[c];
        if (!o.alive || o.falling || o.owner === b.owner) continue;
        const rx = o.x - b.x, ry = o.y - b.y;
        const mx = (o.dx * o.speed - b.dx * b.speed) * dt, my = (o.dy * o.speed - b.dy * b.speed) * dt;
        const len = mx * mx + my * my;
        const t = len > 0 ? Math.max(0, Math.min(1, -(rx * mx + ry * my) / len)) : 0;
        if (Math.hypot(rx + mx * t, ry + my * t) >= ballR(b.size) + ballR(o.size)) continue;
        b.alive = false;
        o.alive = false;
        this.emit({ k: 'burst', x: (b.x + o.x) / 2, y: (b.y + o.y) / 2, s: (b.size + o.size) / 2 });
        break;
      }
    }
  }

  // ضربات التلامس: من الأمام بكرتين، أو من الخلف بكرة
  private contact(p: Player, q: Player, nx: number, ny: number, d: number) {
    // الاتجاه (nx, ny) من p إلى q
    const fp = Math.cos(p.heading) * nx + Math.sin(p.heading) * ny;
    const fq = -(Math.cos(q.heading) * nx + Math.sin(q.heading) * ny);
    const pArmed = p.size >= BALL_MIN && p.frozen <= 0 && fp > 0.5;
    const qArmed = q.size >= BALL_MIN && q.frozen <= 0 && fq > 0.5;
    if (!pArmed && !qArmed) return;
    const touching = d < BODY_R * 2 + 0.05;
    const reaches = (a: Player, b: Player) => {
      const h = heldBall(a);
      return Math.hypot(h.x - b.x, h.y - b.y) < ballR(a.size) + BODY_R;
    };

    if (pArmed && qArmed) {
      const a = heldBall(p), b = heldBall(q);
      if (!touching && Math.hypot(a.x - b.x, a.y - b.y) >= ballR(p.size) + ballR(q.size)) return;
      this.emit({ k: 'burst', x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, s: (p.size + q.size) / 2, p: q.human ? q : p });
      for (const [pl, s] of [[p, -1], [q, 1]] as const) {
        pl.size = 0;
        pl.charging = false;
        pl.vx = nx * s * CLASH_PUSH;
        pl.vy = ny * s * CLASH_PUSH;
        pl.stun = STUN_TIME;
        if (pl.ai) pl.ai.release = 0;
      }
      return;
    }

    const att = pArmed ? p : q, vic = pArmed ? q : p;
    const s = pArmed ? 1 : -1;
    const dx = nx * s, dy = ny * s; // من المهاجم إلى الضحية
    const behind = Math.cos(vic.heading) * dx + Math.sin(vic.heading) * dy > 0.35;
    if (!behind || (!touching && !reaches(att, vic))) return;
    const size = att.size;
    att.size = 0;
    att.charging = false;
    att.recoil = 1;
    att.vx *= 0.3;
    att.vy *= 0.3;
    if (att.ai) { att.ai.release = 0; att.ai.collectT = 0; att.ai.cool = 5 + this.rng() * 6; }
    this.freezeHit(vic, att, size, dx, dy, vic.x - dx * BODY_R, vic.y - dy * BODY_R);
  }

  private collide() {
    const ps = this.players;
    const min = BODY_R * 2;
    // عدة تمريرات حتى لا يبقى أي تداخل عند تزاحم أكثر من لاعبين
    for (let pass = 0; pass < 4; pass++) {
      for (let a = 0; a < ps.length; a++) {
        const p = ps[a];
        if (!p.alive) continue;
        for (let c = a + 1; c < ps.length; c++) {
          const q = ps[c];
          if (!q.alive) continue;
          const dx = q.x - p.x, dy = q.y - p.y;
          let d = Math.hypot(dx, dy);
          if (d > 3.2) continue;
          let nx = 1, ny = 0;
          if (d > 0.0001) { nx = dx / d; ny = dy / d; } else d = 0;
          if (pass === 0) this.contact(p, q, nx, ny, d);
          if (d >= min) continue;
          const mp = p.frozen > 0 ? 3 : 1, mq = q.frozen > 0 ? 3 : 1;
          const push = min - d;
          p.x -= nx * push * (mq / (mp + mq)); p.y -= ny * push * (mq / (mp + mq));
          q.x += nx * push * (mp / (mp + mq)); q.y += ny * push * (mp / (mp + mq));
          const rv = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
          if (rv < 0) {
            const j = -(1.4) * rv / (1 / mp + 1 / mq);
            p.vx -= (j / mp) * nx; p.vy -= (j / mp) * ny;
            q.vx += (j / mq) * nx; q.vy += (j / mq) * ny;
          }
        }
      }
    }
  }

  // ===== الذكاء الاصطناعي =====
  private aiThink(p: Player, dt: number) {
    const ai = p.ai!;
    if (p.frozen > 0) { p.inM = 0; return; }
    if (ai.release > 0) {
      ai.release -= dt;
      p.inM = 0;
      if (ai.release <= 0) ai.timer = 0;
      return;
    }
    // قرار الإطلاق (كل إطار)
    const tg = ai.tgt;
    ai.collectT += dt;
    if (ai.cool > 0) ai.cool -= dt * (1 + Math.max(0, (this.time - 100) / 40));
    if (tg && tg.alive && p.size >= BALL_MIN && ai.cool <= 0 && this.time > ai.hostileAt) {
      const dx = tg.x - p.x, dy = tg.y - p.y;
      const d = Math.hypot(dx, dy);
      const range = 6.5 + 6 * p.size;
      const want = p.size >= ai.want || (d < 3 && p.size >= 0.2) || ai.collectT > 5;
      if (want && d < range && d > 0.5) {
        const lead = d / (11 - 3 * p.size) * 0.8 * ai.skill;
        const aim = Math.atan2(dy + tg.vy * lead, dx + tg.vx * lead);
        const tol = 0.04 + (1 - ai.skill) * 0.1 + 0.22 / d;
        if (Math.abs(angDiff(p.heading, aim + ai.err)) < tol && p.speed > 0.5) {
          ai.release = 0.14;
          ai.err = (this.rng() - 0.5) * (1 - ai.skill) * 0.5;
          p.inM = 0;
          return;
        }
      }
    }
    ai.timer -= dt;
    if (ai.timer > 0) return;
    ai.timer = 0.09 + this.rng() * 0.1;

    // اختيار الهدف
    let best = 1e9;
    let tgt: Player | null = null;
    for (const q of this.players) {
      if (q === p || !q.alive) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      const sc = d - (q.frozen > 0 ? 1.5 : 0) - (q.human ? 1.0 : 0);
      if (sc < best && d < 24) { best = sc; tgt = q; }
    }
    if (this.time < ai.hostileAt) tgt = null;
    ai.wanderT -= 0.12;
    if (ai.wanderT <= 0) { ai.wanderT = 1.5 + this.rng() * 3; ai.wander = this.rng() * 6.28; }
    // كرات قادمة نحوي
    let dodge = 0, dodgeAng = 0;
    for (const b of this.balls) {
      if (!b.alive || b.owner === p) continue;
      const rx = p.x - b.x, ry = p.y - b.y;
      const along = rx * b.dx + ry * b.dy;
      const cross = rx * b.dy - ry * b.dx;
      if (along > 0 && along < 6.5 && Math.abs(cross) < 1.0 && this.rng() < ai.skill * 0.85) {
        dodge = 1;
        const side = cross >= 0 ? -1 : 1;
        dodgeAng = Math.atan2(b.dx, -b.dy) + (side > 0 ? 0 : Math.PI);
      }
    }
    // قرب الحافة
    let edge = 0;
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      if (!this.tileSafe(p.x + Math.cos(a) * 2.6, p.y + Math.sin(a) * 2.6)) edge++;
    }
    ai.tgt = tgt;
    let aimAng = 0;
    let td = 0;
    if (tgt) {
      const dx = tgt.x - p.x, dy = tgt.y - p.y;
      td = Math.hypot(dx, dy);
      const lead = td / 10 * 0.8 * ai.skill;
      aimAng = Math.atan2(dy + tgt.vy * lead, dx + tgt.vx * lead) + ai.err;
    }
    const toAnchor = Math.atan2(this.anchor.y - p.y, this.anchor.x - p.x);
    const anchorD = Math.hypot(this.anchor.y - p.y, this.anchor.x - p.x);
    const here = this.tileSafe(p.x, p.y);
    let flee = toAnchor;
    if (!here) {
      let bd = 1e9;
      for (let dj = -5; dj <= 5; dj++) for (let di = -5; di <= 5; di++) {
        const t = this.tile(Math.floor(p.x) + di, Math.floor(p.y) + dj);
        if (!t || t.state !== 0) continue;
        const d = Math.hypot(t.i + 0.5 - p.x, t.j + 0.5 - p.y);
        if (d < bd) { bd = d; flee = Math.atan2(t.j + 0.5 - p.y, t.i + 0.5 - p.x); }
      }
    }
    let bestS = -1e9, bestA = ai.lastAng;
    const probes = [1.0, 2.0, 3.3];
    const pw = [12, 7, 4];
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      const dx = Math.cos(a), dy = Math.sin(a);
      let s = 0;
      for (let m = 0; m < 3; m++) {
        const px = p.x + dx * probes[m], py = p.y + dy * probes[m];
        if (!this.tileSafe(px, py)) s -= pw[m] * (this.supported(px, py) ? 0.6 : 1);
        else {
          for (const o of this.obstacles) {
            if (o.tile.state < 2 && Math.hypot(o.x - px, o.y - py) < o.r + 0.55) { s -= 3; break; }
          }
        }
      }
      if (tgt) {
        let w = 2.4;
        if (td < 1.9 && Math.abs(angDiff(p.heading, aimAng)) > 0.5) w = -1.6;
        s += w * Math.cos(a - aimAng);
      } else s += 1.0 * Math.cos(a - ai.wander);
      s += (0.25 * Math.min(2, anchorD / 6) + (edge >= 2 ? 1.6 : 0)) * Math.cos(a - toAnchor);
      if (dodge) s += 5 * Math.cos(a - dodgeAng);
      s += 0.5 * Math.cos(a - ai.lastAng);
      if (!here) s += 7 * Math.cos(a - flee);
      s += (this.rng() - 0.5) * 0.5;
      if (s > bestS) { bestS = s; bestA = a; }
    }
    ai.lastAng = bestA;
    p.inX = Math.cos(bestA);
    p.inY = Math.sin(bestA);
    p.inM = 1;
  }
}
