import { ReactNode, useEffect, useState } from 'react';
import { DISCORD_URL, STUDIO } from '../config';
import { Save, Settings } from '../game/storage';
import { audio } from '../game/audio';
import { UpdateStatus, applyUpdate, checkNow, subscribe } from '../updater';
import { TopBar } from './common';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-3xl border-2 border-white/25 bg-[#0b2a55]/60 p-4 shadow-lg">
      <div className="mb-3 text-lg font-black text-amber-300">{title}</div>
      <div className="flex flex-col gap-4">{children}</div>
    </div>
  );
}

function Slider({ label, value, min = 0, max = 1, step = 0.05, onChange, fmt }: { label: string; value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-sm font-bold text-white"><span>{label}</span><span className="text-sky-200">{fmt ? fmt(value) : Math.round(value * 100) + '%'}</span></div>
      <input type="range" className="w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} onPointerUp={() => audio.play('click')} />
    </div>
  );
}

function Seg<T extends string>({ label, value, opts, onChange }: { label: string; value: T; opts: { v: T; n: string }[]; onChange: (v: T) => void }) {
  return (
    <div>
      <div className="mb-1.5 text-sm font-bold text-white">{label}</div>
      <div className="flex gap-2">
        {opts.map((o) => (
          <button key={o.v} onClick={() => { audio.play('click'); onChange(o.v); }} className={'flex-1 rounded-xl border-2 py-2 text-sm font-black ' + (value === o.v ? 'border-white bg-white text-[#0b3a73]' : 'border-white/30 bg-white/10 text-white')}>{o.n}</button>
        ))}
      </div>
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button className="flex items-center justify-between text-sm font-bold text-white" onClick={() => { audio.play('click'); onChange(!value); }}>
      <span>{label}</span>
      <span className={'relative h-7 w-12 rounded-full transition-colors ' + (value ? 'bg-emerald-400' : 'bg-slate-500')}>
        <span className={'absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ' + (value ? 'right-0.5' : 'right-[22px]')} />
      </span>
    </button>
  );
}

const STATE_TXT: Record<string, string> = {
  unsupported: 'التحديث التلقائي غير متاح في هذا الوضع',
  idle: 'جاري التهيئة…',
  checking: 'جاري البحث عن تحديثات…',
  downloading: 'جاري تنزيل التحديث في الخلفية…',
  ready: 'تم تنزيل تحديث جديد ✨ يُطبّق عند فتح اللعبة مجدداً',
  uptodate: 'اللعبة محدّثة ✔ (تعمل بدون إنترنت)',
  offline: 'لا يوجد اتصال — سيُكمل التحديث تلقائياً عند عودة الإنترنت',
  error: 'تعذّر التحقق من التحديثات — ستتم إعادة المحاولة',
};

export default function SettingsScreen({ save, onBack, onChange }: { save: Save; onBack: () => void; onChange: (p: Partial<Settings>) => void }) {
  const s = save.settings;
  const [up, setUp] = useState<UpdateStatus>({ state: 'idle' });
  useEffect(() => subscribe(setUp), []);
  return (
    <div className="absolute inset-0 flex flex-col bg-gradient-to-b from-[#1b6bc4] to-[#07264f]">
      <TopBar title="الإعدادات" onBack={onBack} />
      <div className="scroll-y flex flex-1 flex-col gap-3 px-3 pb-8">
        <Section title="🔊 الصوت">
          <Slider label="مستوى الصوت العام" value={s.master} onChange={(v) => onChange({ master: v })} />
          <Slider label="المؤثرات الصوتية" value={s.sfx} onChange={(v) => onChange({ sfx: v })} />
          <Slider label="الموسيقى" value={s.music} onChange={(v) => onChange({ music: v })} />
          <Toggle label="الاهتزاز" value={s.vibration} onChange={(v) => onChange({ vibration: v })} />
        </Section>

        <Section title="🕹 الجويستيك">
          <Seg label="النوع" value={s.joyType} opts={[{ v: 'floating', n: 'عائم (يظهر عند اللمس)' }, { v: 'fixed', n: 'ثابت' }]} onChange={(v) => onChange({ joyType: v })} />
          {s.joyType === 'fixed' && <Seg label="مكان الجويستيك" value={s.joySide} opts={[{ v: 'left', n: 'يسار' }, { v: 'right', n: 'يمين' }]} onChange={(v) => onChange({ joySide: v })} />}
          <Slider label="الحجم" value={s.joySize} min={0.7} max={1.5} step={0.05} onChange={(v) => onChange({ joySize: v })} fmt={(v) => Math.round(v * 100) + '%'} />
          <Slider label="الشفافية" value={s.joyOpacity} min={0.3} max={1} step={0.05} onChange={(v) => onChange({ joyOpacity: v })} />
        </Section>

        <Section title="🎨 الرسوميات">
          <Seg label="جودة المؤثرات" value={s.quality} opts={[{ v: 'high', n: 'عالية' }, { v: 'low', n: 'منخفضة (أسرع)' }]} onChange={(v) => onChange({ quality: v })} />
        </Section>

        <Section title="📈 إحصائياتك">
          <div className="grid grid-cols-3 gap-2 text-center text-white">
            <div className="rounded-2xl bg-black/25 py-2"><div className="text-xl font-black">{save.games}</div><div className="text-xs text-sky-200">مباريات</div></div>
            <div className="rounded-2xl bg-black/25 py-2"><div className="text-xl font-black">{save.wins}</div><div className="text-xs text-sky-200">انتصارات</div></div>
            <div className="rounded-2xl bg-black/25 py-2"><div className="text-xl font-black">{save.kills}</div><div className="text-xs text-sky-200">إسقاطات</div></div>
          </div>
        </Section>

        <Section title="🔄 التحديثات">
          <div className="rounded-2xl bg-black/25 p-3 text-sm font-bold leading-6 text-white">
            {STATE_TXT[up.state]}
            {up.state === 'downloading' && up.total ? (
              <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/20"><div className="h-full bg-emerald-400 transition-all" style={{ width: `${Math.round(((up.done ?? 0) / up.total) * 100)}%` }} /></div>
            ) : null}
          </div>
          <div className="flex gap-2">
            <button className="btn3d flex-1 rounded-2xl border-2 border-white/60 bg-sky-400 py-2 font-black text-[#06305d] shadow-[0_5px_0_#2279c0]" onClick={() => { audio.play('click'); checkNow(); }}>🔍 تحقق الآن</button>
            {up.state === 'ready' && (
              <button className="btn3d flex-1 rounded-2xl border-2 border-white/60 bg-emerald-400 py-2 font-black text-[#053a1d] shadow-[0_5px_0_#1e9e63]" onClick={applyUpdate}>تطبيق الآن</button>
            )}
          </div>
          {up.version && <div className="text-center text-xs text-sky-200">إصدار المحتوى: {up.version.slice(0, 8)}</div>}
        </Section>

        <Section title={`💬 الدعم — ${STUDIO} Studio`}>
          <div className="text-sm leading-6 text-white/90">هل واجهتك مشكلة أو عندك اقتراح؟ انضم إلى مجتمع الاستوديو على ديسكورد.</div>
          <a
            href={DISCORD_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => audio.play('click')}
            className="btn3d block rounded-2xl border-2 border-white/60 bg-[#5865F2] py-3 text-center text-lg font-black text-white shadow-[0_6px_0_#3a44b3]"
          >
            💬 انضم إلى سيرفر الدعم
          </a>
        </Section>

        <div className="pb-4 text-center text-xs text-sky-300/80">Snow Survivor • صُنعت بواسطة {STUDIO} Studio</div>
      </div>
    </div>
  );
}
