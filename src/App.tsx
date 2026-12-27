import { useCallback, useEffect, useRef, useState } from 'react';
import { MAPS, SKINS, Skin } from './game/data';
import { Save, Settings, loadSave, writeSave } from './game/storage';
import { audio } from './game/audio';
import GameScreen, { GameResult } from './game/GameScreen';
import MenuScene from './ui/MenuScene';
import SkinsScreen from './ui/SkinsScreen';
import MapsScreen from './ui/MapsScreen';
import SettingsScreen from './ui/SettingsScreen';
import { Btn, CoinPill } from './ui/common';
import { UpdateStatus, applyUpdate, initUpdater, subscribe } from './updater';

type Screen = 'menu' | 'skins' | 'maps' | 'settings' | 'game';

function enterImmersive() {
  try {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) void el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    const so = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    void so?.lock?.('portrait')?.catch(() => {});
  } catch {
    /* ignore */
  }
}

export default function App() {
  const [save, setSave] = useState<Save>(loadSave);
  const [screen, setScreen] = useState<Screen>('menu');
  const [gameKey, setGameKey] = useState(0);
  const [up, setUp] = useState<UpdateStatus>({ state: 'idle' });
  const [toast, setToast] = useState(false);
  const started = useRef(false);

  useEffect(() => writeSave(save), [save]);
  useEffect(() => {
    audio.setVolumes(save.settings.master, save.settings.sfx, save.settings.music);
  }, [save.settings.master, save.settings.sfx, save.settings.music]);

  useEffect(() => {
    void initUpdater();
    return subscribe(setUp);
  }, []);
  useEffect(() => {
    if (up.state === 'ready') setToast(true);
  }, [up.state]);

  // أول لمسة: تفعيل الصوت + ملء الشاشة + إخفاء أشرطة النظام
  useEffect(() => {
    const first = () => {
      if (started.current) return;
      started.current = true;
      audio.init();
      audio.setVolumes(save.settings.master, save.settings.sfx, save.settings.music);
      audio.startMusic('menu');
      enterImmersive();
    };
    window.addEventListener('pointerdown', first);
    return () => window.removeEventListener('pointerdown', first);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (started.current && screen !== 'game') audio.startMusic('menu');
  }, [screen]);

  const patch = useCallback((p: Partial<Save>) => setSave((s) => ({ ...s, ...p })), []);
  const patchSettings = (p: Partial<Settings>) => setSave((s) => ({ ...s, settings: { ...s.settings, ...p } }));

  const buy = (sk: Skin) => {
    if (save.coins < sk.price || save.owned.includes(sk.id)) return false;
    setSave((s) => ({ ...s, coins: s.coins - sk.price, owned: [...s.owned, sk.id], skin: sk.id }));
    return true;
  };

  const onFinish = (r: GameResult) =>
    setSave((s) => ({ ...s, coins: s.coins + r.coins, games: s.games + 1, wins: s.wins + (r.win ? 1 : 0), kills: s.kills + r.kills }));

  const map = MAPS.find((m) => m.id === save.map) ?? MAPS[0];
  const showToast = toast && screen !== 'game';

  return (
    <div dir="rtl" className="relative mx-auto h-full w-full max-w-[520px] overflow-hidden bg-[#0b3a73]">
      {screen === 'game' ? (
        <GameScreen
          key={gameKey}
          save={save}
          map={map}
          onExit={() => setScreen('menu')}
          onFinish={onFinish}
          onAgain={() => setGameKey((k) => k + 1)}
        />
      ) : (
        <>
          <MenuScene skinId={save.skin} quality={save.settings.quality} />
          <div className="absolute inset-0 bg-gradient-to-b from-[#041a3a]/55 via-transparent to-[#041a3a]/80" />

          {screen === 'menu' && (
            <div className="absolute inset-0 flex flex-col items-center justify-between px-5" style={{ paddingTop: 'max(env(safe-area-inset-top), 14px)', paddingBottom: 'max(env(safe-area-inset-bottom), 22px)' }}>
              <div className="flex w-full items-center justify-between">
                <CoinPill coins={save.coins} />
                <div className="flex items-center gap-1.5 rounded-full border-2 border-white/60 bg-[#0b2a55]/85 px-3 py-1 text-white shadow-lg">
                  <span>🏆</span><span className="font-black tabular-nums">{save.wins}</span>
                </div>
              </div>

              <div className="flex flex-col items-center">
                <div className="animate-[floaty_3.2s_ease-in-out_infinite] text-center">
                  <div className="title-pixel text-[64px] leading-[0.95] text-white" style={{ textShadow: '0 4px 0 #2b7fd6, 0 8px 0 #0e3f7f, 0 12px 0 #072a57, 0 0 36px rgba(140,210,255,.9)' }}>SNOW</div>
                  <div className="title-pixel text-[44px] leading-[1] text-[#8fe9ff]" style={{ textShadow: '0 4px 0 #1b78b8, 0 8px 0 #0a3f6e, 0 0 30px rgba(120,230,255,.9)' }}>SURVIVOR</div>
                </div>
                <div className="mt-3 rounded-full bg-black/40 px-4 py-1 text-sm font-bold text-sky-100 backdrop-blur">آخر رجل ثلج يبقى على الجزيرة ❄️</div>
              </div>

              <div className="flex w-full max-w-xs flex-col gap-3.5">
                <Btn color="green" className="!py-4 !text-3xl" onClick={() => setScreen('maps')}>▶ بدء اللعب</Btn>
                <Btn color="blue" className="!text-2xl" onClick={() => setScreen('skins')}>🎨 اختيار المظهر</Btn>
                <Btn color="purple" className="!text-2xl" onClick={() => setScreen('settings')}>⚙️ الإعدادات</Btn>
                <div className="mt-1 flex items-center justify-center gap-2 text-xs font-bold text-sky-200/90">
                  <span>NUQTA Studio</span>
                  <span>•</span>
                  <span>
                    {up.state === 'downloading' ? '⬇ جاري تحديث اللعبة…' : up.state === 'offline' ? '📴 أوفلاين' : up.state === 'ready' ? '✨ تحديث جاهز' : '✔ تعمل بدون إنترنت'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {screen === 'skins' && (
            <SkinsScreen save={save} onBack={() => setScreen('menu')} onBuy={buy} onSelect={(id) => patch({ skin: id })} />
          )}
          {screen === 'maps' && (
            <MapsScreen
              selected={save.map}
              onSelect={(id) => patch({ map: id })}
              onBack={() => setScreen('menu')}
              onPlay={() => { setGameKey((k) => k + 1); setScreen('game'); }}
            />
          )}
          {screen === 'settings' && <SettingsScreen save={save} onBack={() => setScreen('menu')} onChange={patchSettings} />}
        </>
      )}

      {/* إشعار التحديث (لا يظهر أثناء اللعب ولا يقاطعه) */}
      {showToast && (
        <div className="absolute inset-x-3 top-3 z-50 animate-[slidedown_.4s_ease-out] rounded-2xl border-2 border-emerald-200 bg-emerald-500/95 p-3 text-white shadow-2xl" style={{ marginTop: 'env(safe-area-inset-top)' }}>
          <div className="text-center text-sm font-black">✨ تم تنزيل تحديث جديد للعبة (مظاهر / خرائط / تحسينات)</div>
          <div className="mt-2 flex gap-2">
            <button className="flex-1 rounded-xl bg-white py-1.5 text-sm font-black text-emerald-700" onClick={applyUpdate}>تطبيق الآن</button>
            <button className="flex-1 rounded-xl bg-black/25 py-1.5 text-sm font-bold" onClick={() => setToast(false)}>لاحقاً</button>
          </div>
        </div>
      )}
      <div className="hidden">{SKINS.length}</div>
    </div>
  );
}
