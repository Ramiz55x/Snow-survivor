import { useEffect, useMemo, useRef, useState } from 'react';
import { RARITY_COLORS, RARITY_NAMES, SKINS, Skin } from '../game/data';
import { drawSkinPreview } from '../game/render';
import { audio } from '../game/audio';
import { Save } from '../game/storage';
import { Btn, TopBar } from './common';

function Thumb({ skin }: { skin: Skin }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    drawSkinPreview(ref.current!, skin, Math.PI * 0.25 + 0.5, 0, 1.0);
  }, [skin]);
  return <canvas ref={ref} width={72} height={72} className="h-[72px] w-[72px]" style={{ imageRendering: 'pixelated' }} />;
}

export default function SkinsScreen({
  save, onBack, onBuy, onSelect,
}: { save: Save; onBack: () => void; onBuy: (s: Skin) => boolean; onSelect: (id: string) => void }) {
  const [sel, setSel] = useState(save.skin);
  const [tab, setTab] = useState(-1);
  const [msg, setMsg] = useState<string | null>(null);
  const big = useRef<HTMLCanvasElement>(null);
  const skin = SKINS.find((s) => s.id === sel)!;
  const owned = save.owned.includes(sel);
  const list = useMemo(
    () => SKINS.filter((s) => tab < 0 || s.rarity === tab).sort((a, b) => a.price - b.price),
    [tab],
  );

  useEffect(() => {
    let raf = 0, t = 0, last = performance.now(), acc = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      acc += dt;
      if (acc < 1 / 30) return;
      t += acc; acc = 0;
      drawSkinPreview(big.current!, skin, t * 0.9 + 0.4, t, 2.35, 0.5 + Math.sin(t * 1.2) * 0.3 + 0.2);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [skin]);

  const flash = (m: string) => {
    setMsg(m);
    window.setTimeout(() => setMsg(null), 1800);
  };

  const act = () => {
    if (owned) {
      onSelect(sel);
      audio.play('buy');
      flash('تم اختيار المظهر ✔');
    } else if (onBuy(skin)) {
      audio.play('buy');
      flash('تم الشراء! 🎉');
    } else {
      audio.play('deny');
      flash(`تحتاج ${skin.price - save.coins} ❄ إضافية`);
    }
  };

  return (
    <div className="absolute inset-0 flex flex-col bg-gradient-to-b from-[#1b6bc4] to-[#07264f]">
      <TopBar title="اختيار المظهر" onBack={onBack} coins={save.coins} />
      <div className="relative mx-3 overflow-hidden rounded-3xl border-4 border-sky-200/70 bg-gradient-to-b from-[#7fd0ff] to-[#2f86d6] shadow-xl">
        <div className="absolute left-3 top-3 rounded-full px-3 py-0.5 text-xs font-black text-white" style={{ background: RARITY_COLORS[skin.rarity] }}>{RARITY_NAMES[skin.rarity]}</div>
        <div className="flex justify-center"><canvas ref={big} width={220} height={150} className="h-[165px] w-[242px]" style={{ imageRendering: 'pixelated' }} /></div>
        <div className="flex items-center justify-between gap-2 bg-[#0b2a55]/70 px-3 py-2">
          <div>
            <div className="text-xl font-black text-white">{skin.name}</div>
            <div className="text-xs text-sky-200">{skin.trail !== 'none' ? '✨ أثر خاص أثناء الحركة' : 'مظهر أساسي'}</div>
          </div>
          <Btn color={owned ? (save.skin === sel ? 'gray' : 'green') : save.coins >= skin.price ? 'amber' : 'disabled'} className="!px-4 !py-2 !text-lg" onClick={act}>
            {owned ? (save.skin === sel ? '✔ مُختار' : 'اختيار') : `شراء ${skin.price} ❄`}
          </Btn>
        </div>
        {msg && <div className="absolute inset-x-0 top-14 mx-auto w-fit animate-[pop_.4s_ease-out] rounded-full bg-black/70 px-4 py-1 text-sm font-bold text-white">{msg}</div>}
      </div>

      <div className="flex gap-1.5 overflow-x-auto px-3 py-2 scroll-y" style={{ direction: 'rtl' }}>
        {[{ k: -1, n: 'الكل' }, ...RARITY_NAMES.map((n, k) => ({ k, n }))].map((t) => (
          <button key={t.k} onClick={() => { audio.play('click'); setTab(t.k); }} className={'shrink-0 rounded-full border-2 px-4 py-1 text-sm font-black ' + (tab === t.k ? 'border-white bg-white text-[#0b3a73]' : 'border-white/30 bg-white/10 text-white')}>
            {t.n}
          </button>
        ))}
        <div className="shrink-0 self-center px-2 text-xs text-sky-200">{save.owned.length}/{SKINS.length} 🔓</div>
      </div>

      <div className="scroll-y grid flex-1 grid-cols-3 content-start gap-2 px-3 pb-6">
        {list.map((s) => {
          const has = save.owned.includes(s.id);
          return (
            <button
              key={s.id}
              onClick={() => { audio.play('click'); setSel(s.id); }}
              className={'relative flex flex-col items-center rounded-2xl border-[3px] pb-1.5 pt-1 transition-transform active:scale-95 ' + (sel === s.id ? 'scale-[1.03] bg-white/30' : 'bg-white/10')}
              style={{ borderColor: sel === s.id ? '#fff' : RARITY_COLORS[s.rarity] + 'aa' }}
            >
              <Thumb skin={s} />
              <div className="w-full truncate px-1 text-center text-[11px] font-black text-white">{s.name}</div>
              <div className="text-[11px] font-black">
                {save.skin === s.id ? <span className="text-emerald-300">✔ مُختار</span> : has ? <span className="text-sky-200">مملوك</span> : <span className="text-amber-300">{s.price} ❄</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
