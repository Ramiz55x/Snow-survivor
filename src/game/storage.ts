// ===== الحفظ المحلي (اللعبة تعمل بدون إنترنت) =====
export interface Settings {
  master: number;
  sfx: number;
  music: number;
  vibration: boolean;
  joyType: 'floating' | 'fixed';
  joySize: number; // 0.7 - 1.4
  joyOpacity: number; // 0.3 - 1
  joySide: 'left' | 'right';
  quality: 'high' | 'low';
}

export interface Save {
  coins: number;
  owned: string[];
  skin: string;
  map: string;
  wins: number;
  games: number;
  kills: number;
  settings: Settings;
}

const KEY = 'nuqta_snow_survivor_v1';

export const defaultSave = (): Save => ({
  coins: 150,
  owned: ['s0'],
  skin: 's0',
  map: 'm0',
  wins: 0,
  games: 0,
  kills: 0,
  settings: {
    master: 0.8,
    sfx: 0.9,
    music: 0.5,
    vibration: true,
    joyType: 'floating',
    joySize: 1,
    joyOpacity: 0.8,
    joySide: 'left',
    quality: 'high',
  },
});

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultSave();
    const d = defaultSave();
    const s = JSON.parse(raw);
    return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } };
  } catch {
    return defaultSave();
  }
}

export function writeSave(s: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
