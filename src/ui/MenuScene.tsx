import { useEffect, useRef } from 'react';
import { MAPS, SKINS } from '../game/data';
import { Renderer } from '../game/render';
import { World } from '../game/sim';

// مشهد حي في الخلفية: لاعبون AI يتقاتلون وتنهار الجزيرة (وضع العرض)
export default function MenuScene({ skinId, quality }: { skinId: string; quality: 'high' | 'low' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const r = new Renderer(canvas);
    r.quality = 'low';
    void quality;
    const skin = SKINS.find((s) => s.id === skinId) ?? SKINS[0];
    const make = () => {
      const map = MAPS[Math.floor(Math.random() * MAPS.length)];
      const w = new World({ map, skin, demo: true, aiCount: 7 });
      r.setWorld(w);
      return w;
    };
    const resize = () => {
      const rect = wrap.current!.getBoundingClientRect();
      const W = 300;
      r.resize(W, Math.max(420, Math.min(780, Math.round((W * rect.height) / Math.max(1, rect.width)))));
    };
    resize();
    let world = make();
    let raf = 0, last = performance.now(), acc = 0, resetT = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      let dt = (now - last) / 1000;
      last = now;
      if (dt > 0.1) dt = 0.1;
      acc += dt;
      let n = 0;
      while (acc >= 1 / 60 && n < 3) {
        world.update(1 / 60, { x: 0, y: 0, m: 0 });
        for (const e of world.events.splice(0)) r.fx(e);
        acc -= 1 / 60;
        n++;
      }
      if (acc > 0.1) acc = 0;
      if (world.over) {
        resetT += dt;
        if (resetT > 3.5) { resetT = 0; world = make(); }
      }
      r.update(dt);
      r.draw();
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [skinId, quality]);

  return (
    <div ref={wrap} className="absolute inset-0">
      <canvas ref={ref} className="h-full w-full" style={{ imageRendering: 'pixelated' }} />
    </div>
  );
}
