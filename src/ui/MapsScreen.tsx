import { useEffect, useRef } from 'react';
import { MAPS, MapDef } from '../game/data';
import { drawMapPreview } from '../game/render';
import { audio } from '../game/audio';
import { Btn, TopBar } from './common';

function MapThumb({ map }: { map: MapDef }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    drawMapPreview(ref.current!, map);
  }, [map]);
  return <canvas ref={ref} width={150} height={96} className="h-[96px] w-full rounded-xl" style={{ imageRendering: 'pixelated' }} />;
}

export default function MapsScreen({
  selected, onSelect, onBack, onPlay,
}: { selected: string; onSelect: (id: string) => void; onBack: () => void; onPlay: () => void }) {
  const cur = MAPS.find((m) => m.id === selected) ?? MAPS[0];
  return (
    <div className="absolute inset-0 flex flex-col bg-gradient-to-b from-[#1b6bc4] to-[#07264f]">
      <TopBar title="اختر الخريطة" onBack={onBack} />
      <div className="scroll-y grid flex-1 grid-cols-2 content-start gap-3 px-3 pb-28 pt-1">
        {MAPS.map((m, i) => (
          <button
            key={m.id}
            onClick={() => { audio.play('click'); onSelect(m.id); }}
            className={'rounded-2xl border-[3px] p-1.5 text-right transition-transform active:scale-95 ' + (selected === m.id ? 'scale-[1.02] border-amber-300 bg-white/25 shadow-[0_0_20px_rgba(255,210,63,.5)]' : 'border-white/25 bg-white/10')}
          >
            <div className="relative">
              <MapThumb map={m} />
              <div className="absolute right-1.5 top-1.5 rounded-full bg-black/55 px-2 text-[11px] font-black text-white">{i + 1}</div>
              {m.theme.night && <div className="absolute left-1.5 top-1.5 text-sm">🌌</div>}
            </div>
            <div className="mt-1 truncate px-1 text-sm font-black text-white">{m.name}</div>
            <div className="truncate px-1 text-[11px] text-sky-200">{m.desc}</div>
          </button>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#041a3a] via-[#041a3a]/90 to-transparent px-4 pb-5 pt-8" style={{ paddingBottom: 'max(env(safe-area-inset-bottom), 20px)' }}>
        <Btn color="green" className="w-full !text-2xl" onClick={onPlay}>▶ العب في «{cur.name}»</Btn>
      </div>
    </div>
  );
}
