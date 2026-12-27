import { useEffect, useRef, useState } from 'react';
import { MapDef, SKINS } from './data';
import { Renderer, drawMinimap } from './render';
import { World } from './sim';
import { Save } from './storage';
import { audio, vibrate } from './audio';

export interface GameResult {
  rank: number;
  kills: number;
  coins: number;
  win: boolean;
}

interface Props {
  save: Save;
  map: MapDef;
  onExit: () => void;
  onFinish: (r: GameResult) => void;
  onAgain: () => void;
}

const coinsFor = (rank: number, kills: number) => {
  const base = rank === 1 ? 100 : rank === 2 ? 50 : rank === 3 ? 30 : rank <= 5 ? 20 : rank <= 8 ? 10 : 5;
  return base + kills * 10;
};

export default function GameScreen({ save, map, onExit, onFinish, onAgain }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const miniRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const knobRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const [hud, setHud] = useState({ alive: 15, kills: 0 });
  const [feed, setFeed] = useState<{ id: number; text: string; me: boolean }[]>([]);
  const [banner, setBanner] = useState<string | null>(null);
  const [hint, setHint] = useState(true);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<(GameResult & { over: boolean }) | null>(null);
  const [hideResult, setHideResult] = useState(false);
  const [spectating, setSpectating] = useState(false);
  const finishedRef = useRef(false);
  const st = save.settings;

  useEffect(() => {
    const root = rootRef.current!;
    const canvas = canvasRef.current!;
    const r = new Renderer(canvas);
    r.quality = st.quality;
    const skin = SKINS.find((s) => s.id === save.skin) ?? SKINS[0];
    const world = new World({ map, skin, name: 'أنت' });
    const resize = () => {
      const rect = root.getBoundingClientRect();
      const W = 300;
      const H = Math.max(420, Math.min(780, Math.round((W * rect.height) / Math.max(1, rect.width))));
      r.resize(W, H);
    };
    resize();
    r.setWorld(world);
    window.addEventListener('resize', resize);

    audio.init();
    audio.setVolumes(st.master, st.sfx, st.music);
    audio.engineStart();
    audio.startMusic('game');

    // ===== المدخلات =====
    const inp = { jx: 0, jy: 0, m: 0, pid: -1, bx: 0, by: 0 };
    const keys = new Set<string>();
    const R = 48 * st.joySize;
    const base = baseRef.current!, knob = knobRef.current!;
    const showJoy = (x: number, y: number) => {
      base.style.display = 'block';
      base.style.left = x - R + 'px';
      base.style.top = y - R + 'px';
      knob.style.left = R - R * 0.42 + 'px';
      knob.style.top = R - R * 0.42 + 'px';
    };
    const fixedPos = () => {
      const rect = root.getBoundingClientRect();
      return { x: st.joySide === 'left' ? rect.left + 90 + R * 0.3 : rect.right - 90 - R * 0.3, y: rect.bottom - 120 - R * 0.3 };
    };
    if (st.joyType === 'fixed') {
      const rect = root.getBoundingClientRect();
      const fp = fixedPos();
      showJoy(fp.x - rect.left, fp.y - rect.top);
    } else base.style.display = 'none';
    base.style.opacity = String(st.joyOpacity * (st.joyType === 'fixed' ? 0.7 : 1));

    const onDown = (e: PointerEvent) => {
      if (inp.pid !== -1 || pausedRef.current) return;
      const rect = root.getBoundingClientRect();
      if (st.joyType === 'fixed') {
        const fp = fixedPos();
        if (Math.hypot(e.clientX - fp.x, e.clientY - fp.y) > R * 2.2) return;
        inp.bx = fp.x; inp.by = fp.y;
      } else {
        inp.bx = e.clientX; inp.by = e.clientY;
        showJoy(e.clientX - rect.left, e.clientY - rect.top);
      }
      inp.pid = e.pointerId;
      try { root.setPointerCapture(e.pointerId); } catch { /* */ }
      onMove(e);
      setHint(false);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== inp.pid) return;
      let dx = e.clientX - inp.bx, dy = e.clientY - inp.by;
      const len = Math.hypot(dx, dy);
      if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      const l = Math.min(len, R);
      if (l < R * 0.14) { inp.m = 0; return; }
      inp.jx = dx / R; inp.jy = dy / R;
      inp.m = Math.min(1, l / (R * 0.8));
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== inp.pid) return;
      inp.pid = -1; inp.m = 0;
      knob.style.transform = 'translate(0,0)';
      if (st.joyType !== 'fixed') base.style.display = 'none';
    };
    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerup', onUp);
    root.addEventListener('pointercancel', onUp);
    const kd = (e: KeyboardEvent) => { keys.add(e.key.toLowerCase()); };
    const ku = (e: KeyboardEvent) => { keys.delete(e.key.toLowerCase()); };
    window.addEventListener('keydown', kd);
    window.addEventListener('keyup', ku);

    // ===== الحلقة =====
    let raf = 0, last = performance.now(), acc = 0, frame = 0;
    let lastCrack = 0;
    let bannerT: number | undefined;
    let deadAt = -1, winAt = -1;
    let hudAlive = -1, hudKills = -1;
    let feedId = 0;
    const timers: number[] = [];
    const showBanner = (t: string, ms = 900) => {
      setBanner(t);
      clearTimeout(bannerT);
      bannerT = window.setTimeout(() => setBanner(null), ms);
    };
    const near = (x: number, y: number, d = 11) => {
      const f = r.follow ?? world.human;
      if (!f) return true;
      return Math.hypot(f.x - x, f.y - y) < d;
    };
    const pushFeed = (text: string, me: boolean) => {
      const id = ++feedId;
      setFeed((f) => [...f.slice(-2), { id, text, me }]);
      timers.push(window.setTimeout(() => setFeed((f) => f.filter((x) => x.id !== id)), 4200));
    };
    const finish = (rank: number, win: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const h = world.human!;
      const res = { rank, kills: h.kills, coins: coinsFor(rank, h.kills), win };
      onFinish(res);
      setResult({ ...res, over: world.over });
      audio.play(win ? 'win' : 'lose');
    };

    const handle = () => {
      const evs = world.events.splice(0);
      for (const e of evs) {
        r.fx(e);
        const hum = e.p?.human || e.q?.human;
        switch (e.k) {
          case 'count': audio.play('count'); showBanner(String(e.s), 800); break;
          case 'go': audio.play('go'); showBanner('انطلق!', 900); break;
          case 'fire': if (near(e.x, e.y, 14)) audio.play('fire', 1 - (e.s ?? 0) * 0.7); break;
          case 'hit':
            if (near(e.x, e.y, 14)) { audio.play('hit'); audio.play('freeze'); }
            if (e.p?.human) vibrate([40, 30, 80], st.vibration);
            break;
          case 'burst': if (near(e.x, e.y, 14)) audio.play('burst'); if (hum) vibrate(30, st.vibration); break;
          case 'splat': if (near(e.x, e.y, 10)) audio.play('splat'); break;
          case 'crack': if (performance.now() - lastCrack > 140 && near(e.x, e.y, 12)) { audio.play('crack'); lastCrack = performance.now(); } break;
          case 'tilefall': if (performance.now() - lastCrack > 90 && near(e.x, e.y, 12)) { audio.play('tilefall'); lastCrack = performance.now(); } break;
          case 'splash': if (near(e.x, e.y, 14)) audio.play('splash', Math.min(1, e.s ?? 1)); break;
          case 'fall':
            if (e.p?.human) { audio.play('fall'); vibrate([60, 40, 120], st.vibration); }
            break;
          case 'die': {
            const v = e.p!, k = e.q;
            const text = k ? `${k.name} أسقط ${v.name}` : `${v.name} سقط`;
            pushFeed(text, !!(v.human || k?.human));
            if (v.human) { deadAt = performance.now(); finish(v.rank, false); }
            break;
          }
          case 'win':
            if (e.p?.human) { winAt = performance.now(); }
            break;
          default:
        }
      }
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      let dt = (now - last) / 1000;
      last = now;
      if (dt > 0.1) dt = 0.1;
      frame++;
      if (!pausedRef.current) {
        // لوحة المفاتيح (للتجربة على الحاسوب)
        let jx = inp.jx, jy = inp.jy, m = inp.m;
        if (keys.size) {
          const kx = (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
          const ky = (keys.has('arrowdown') || keys.has('s') ? 1 : 0) - (keys.has('arrowup') || keys.has('w') ? 1 : 0);
          if (kx || ky) { jx = kx; jy = ky; m = 1; }
        }
        // تحويل اتجاه الشاشة إلى اتجاه العالم (إيزومتري)
        let wx = jx / 16 + jy / 8, wy = jy / 8 - jx / 16;
        const wl = Math.hypot(wx, wy) || 1;
        wx /= wl; wy /= wl;
        acc += dt;
        let steps = 0;
        while (acc >= 1 / 60 && steps < 4) {
          world.update(1 / 60, { x: wx, y: wy, m });
          handle();
          acc -= 1 / 60;
          steps++;
        }
        if (acc > 0.1) acc = 0;
        r.update(dt);
        // المتابعة بعد الموت
        const h = world.human!;
        if (!h.alive && r.follow === h && performance.now() - deadAt > 1200) {
          const cand = h.lastHitBy && h.lastHitBy.alive ? h.lastHitBy : world.players.find((p) => p.alive);
          r.follow = cand ?? null;
          setSpectating(true);
        }
        if (r.follow && !r.follow.alive && r.follow !== h) {
          r.follow = world.players.find((p) => p.alive) ?? null;
        }
        if (h.alive && world.over && winAt > 0 && performance.now() - winAt > 1600) { winAt = -1; finish(1, true); }
        const sp = h.alive ? Math.min(1, h.speed / 3.7) : 0;
        audio.engineSet(sp, h.charging);
      }
      r.draw();
      if (frame % 6 === 0 && miniRef.current) drawMinimap(miniRef.current, world);
      if (frame % 5 === 0) {
        const alive = world.aliveCount(), kills = world.human!.kills;
        if (alive !== hudAlive || kills !== hudKills) { hudAlive = alive; hudKills = kills; setHud({ alive, kills }); }
      }
    };
    raf = requestAnimationFrame(tick);
    const hintT = window.setTimeout(() => setHint(false), 7000);

    const vis = () => { if (document.hidden) { pausedRef.current = true; setPaused(true); } };
    document.addEventListener('visibilitychange', vis);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', kd);
      window.removeEventListener('keyup', ku);
      document.removeEventListener('visibilitychange', vis);
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerup', onUp);
      root.removeEventListener('pointercancel', onUp);
      clearTimeout(bannerT);
      clearTimeout(hintT);
      timers.forEach(clearTimeout);
      audio.engineStop();
      audio.startMusic('menu');
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const togglePause = (v: boolean) => {
    pausedRef.current = v;
    setPaused(v);
    audio.play('click');
  };

  return (
    <div ref={rootRef} className="relative h-full w-full overflow-hidden bg-[#0b3a73] select-none" style={{ touchAction: 'none' }}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" style={{ imageRendering: 'pixelated' }} />

      {/* الجويستيك */}
      <div ref={baseRef} className="pointer-events-none absolute rounded-full border-[3px] border-white/70 bg-white/15 backdrop-blur-[1px]" style={{ width: 96 * st.joySize, height: 96 * st.joySize, display: 'none' }}>
        <div ref={knobRef} className="absolute rounded-full border-2 border-white bg-white/70 shadow-lg" style={{ width: 96 * st.joySize * 0.42 * 2 / 2, height: 96 * st.joySize * 0.42 * 2 / 2 }} />
      </div>

      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between px-3" style={{ paddingTop: 'max(env(safe-area-inset-top), 10px)' }}>
        <canvas ref={miniRef} width={64} height={38} className="rounded-lg border-2 border-white/40 bg-black/30" style={{ width: 96, height: 57, imageRendering: 'pixelated' }} />
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-2 rounded-full border-2 border-white/60 bg-[#0b2a55]/80 px-4 py-1 text-white shadow-lg">
            <span className="text-lg">⛄</span>
            <span className="text-xl font-black tabular-nums">{hud.alive}</span>
            <span className="text-xs text-sky-200">متبقي</span>
            <span className="mx-1 h-4 w-px bg-white/30" />
            <span className="text-sm">🎯</span>
            <span className="font-black tabular-nums">{hud.kills}</span>
          </div>
          {feed.map((f) => (
            <div key={f.id} className={'animate-[feedin_.3s_ease-out] rounded-full px-3 py-0.5 text-xs font-bold shadow ' + (f.me ? 'bg-amber-400 text-[#3a2600]' : 'bg-black/55 text-white')}>
              {f.text}
            </div>
          ))}
        </div>
        <button
          className="pointer-events-auto flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/60 bg-[#0b2a55]/80 text-xl text-white shadow-lg active:scale-95"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => togglePause(true)}
          aria-label="إيقاف"
        >
          ⏸
        </button>
      </div>

      {spectating && !result && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 text-center text-sm font-bold text-white/90 drop-shadow">👁 وضع المشاهدة</div>
      )}

      {banner && (
        <div className="pointer-events-none absolute inset-x-0 top-[30%] flex justify-center">
          <div key={banner} className="animate-[pop_.5s_ease-out] text-7xl font-black text-white" style={{ textShadow: '0 4px 0 #1b4f93, 0 0 24px rgba(120,200,255,.9)' }}>
            {banner}
          </div>
        </div>
      )}

      {hint && !result && (
        <div className="pointer-events-none absolute inset-x-6 bottom-28 rounded-2xl bg-black/50 px-4 py-3 text-center text-sm font-bold leading-6 text-white backdrop-blur">
          حرّك الجويستيك لتجمع الثلج بالمجراف ❄️<br />ارفع إصبعك لتطلق الكرة للأمام! لا تسقط من الجزيرة
        </div>
      )}

      {paused && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#041a3a]/80 backdrop-blur-sm" onPointerDown={(e) => e.stopPropagation()}>
          <div className="w-[78%] max-w-xs rounded-3xl border-4 border-sky-200 bg-[#0e3a72] p-5 text-center shadow-2xl">
            <div className="mb-4 text-3xl font-black text-white">متوقفة مؤقتاً</div>
            <button className="mb-3 w-full rounded-2xl bg-emerald-400 py-3 text-xl font-black text-[#053a1d] shadow-[0_5px_0_#1e9e63] active:translate-y-1 active:shadow-none" onClick={() => togglePause(false)}>▶ متابعة</button>
            <button className="w-full rounded-2xl bg-rose-400 py-3 text-xl font-black text-[#4a0a17] shadow-[0_5px_0_#b8344f] active:translate-y-1 active:shadow-none" onClick={onExit}>🏠 خروج</button>
          </div>
        </div>
      )}

      {result && !hideResult && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#041a3a]/70 backdrop-blur-sm" onPointerDown={(e) => e.stopPropagation()}>
          <div className="w-[84%] max-w-sm animate-[pop_.5s_ease-out] rounded-3xl border-4 border-sky-200 bg-gradient-to-b from-[#1b5fae] to-[#0e3a72] p-6 text-center shadow-2xl">
            <div className="text-6xl">{result.win ? '🏆' : '❄️'}</div>
            <div className="mt-2 text-4xl font-black text-white" style={{ textShadow: '0 3px 0 #0a2a55' }}>{result.win ? 'فزت بالمباراة!' : 'تم إقصاؤك'}</div>
            <div className="mt-1 text-lg font-bold text-sky-200">المركز #{result.rank} من 15</div>
            <div className="mt-4 flex justify-center gap-3">
              <div className="flex-1 rounded-2xl bg-black/25 py-2"><div className="text-2xl">🎯</div><div className="text-xl font-black text-white">{result.kills}</div><div className="text-xs text-sky-200">إسقاطات</div></div>
              <div className="flex-1 rounded-2xl bg-amber-400/90 py-2 text-[#3a2600]"><div className="text-2xl">❄</div><div className="text-xl font-black">+{result.coins}</div><div className="text-xs font-bold">عملة ثلج</div></div>
            </div>
            <button className="mt-5 w-full rounded-2xl bg-emerald-400 py-3 text-xl font-black text-[#053a1d] shadow-[0_5px_0_#1e9e63] active:translate-y-1 active:shadow-none" onClick={onAgain}>🔄 العب مجدداً</button>
            <button className="mt-3 w-full rounded-2xl bg-sky-300 py-3 text-xl font-black text-[#07325f] shadow-[0_5px_0_#4a96cf] active:translate-y-1 active:shadow-none" onClick={onExit}>🏠 القائمة الرئيسية</button>
            {!result.win && !result.over && (
              <button className="mt-3 w-full rounded-2xl bg-white/15 py-2 text-base font-bold text-white" onClick={() => setHideResult(true)}>👁 متابعة المشاهدة</button>
            )}
          </div>
        </div>
      )}
      {result && hideResult && (
        <button className="absolute bottom-6 left-1/2 z-20 -translate-x-1/2 rounded-full bg-rose-400 px-6 py-2 font-black text-[#4a0a17] shadow-lg" onPointerDown={(e) => e.stopPropagation()} onClick={onExit}>خروج 🏠</button>
      )}
    </div>
  );
}
