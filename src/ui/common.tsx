import { ReactNode } from 'react';
import { audio } from '../game/audio';

const COLORS: Record<string, string> = {
  green: 'bg-emerald-400 text-[#053a1d] shadow-[0_6px_0_#1e9e63]',
  blue: 'bg-sky-400 text-[#06305d] shadow-[0_6px_0_#2279c0]',
  purple: 'bg-violet-400 text-[#26105c] shadow-[0_6px_0_#6a3fc0]',
  amber: 'bg-amber-400 text-[#3a2600] shadow-[0_6px_0_#c98a00]',
  rose: 'bg-rose-400 text-[#4a0a17] shadow-[0_6px_0_#b8344f]',
  gray: 'bg-slate-300 text-[#1f2d3d] shadow-[0_6px_0_#8393a6]',
  disabled: 'bg-slate-500 text-slate-300 shadow-[0_6px_0_#3a4658]',
};

export function Btn({
  color = 'blue', children, onClick, className = '', disabled,
}: { color?: keyof typeof COLORS | string; children: ReactNode; onClick?: () => void; className?: string; disabled?: boolean }) {
  return (
    <button
      className={`btn3d rounded-2xl border-2 border-white/60 px-5 py-3 text-xl font-black ${COLORS[disabled ? 'disabled' : color]} ${className}`}
      onClick={() => {
        audio.play('click');
        onClick?.();
      }}
    >
      {children}
    </button>
  );
}

export function CoinPill({ coins }: { coins: number }) {
  return (
    <div className="flex items-center gap-1.5 rounded-full border-2 border-white/60 bg-[#0b2a55]/85 px-3 py-1 text-white shadow-lg">
      <span className="text-lg">❄️</span>
      <span className="text-lg font-black tabular-nums text-amber-300">{coins}</span>
    </div>
  );
}

export function TopBar({ title, onBack, coins }: { title: string; onBack: () => void; coins?: number }) {
  return (
    <div className="flex items-center justify-between gap-2 px-3 pb-2" style={{ paddingTop: 'max(env(safe-area-inset-top), 12px)' }}>
      <button
        className="btn3d flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-white/60 bg-sky-400 text-2xl font-black text-[#06305d] shadow-[0_5px_0_#2279c0]"
        onClick={() => {
          audio.play('back');
          onBack();
        }}
        aria-label="رجوع"
      >
        ➜
      </button>
      <div className="flex-1 text-center text-2xl font-black text-white" style={{ textShadow: '0 3px 0 #0a2a55' }}>{title}</div>
      {coins !== undefined ? <CoinPill coins={coins} /> : <div className="w-12" />}
    </div>
  );
}
