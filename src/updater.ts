import { updateBase } from './config';

export type UpdateState = 'unsupported' | 'idle' | 'checking' | 'downloading' | 'ready' | 'uptodate' | 'offline' | 'error';
export interface UpdateStatus {
  state: UpdateState;
  done?: number;
  total?: number;
  version?: string;
}

let status: UpdateStatus = { state: 'idle' };
const listeners = new Set<(s: UpdateStatus) => void>();
let reg: ServiceWorkerRegistration | null = null;
let started = false;
// يوجد تحديث منزّل ولم يُطبّق بعد
let pending = false;

function set(s: UpdateStatus) {
  status = { ...status, ...s };
  listeners.forEach((l) => l(status));
}

export function getStatus() {
  return status;
}

export function subscribe(fn: (s: UpdateStatus) => void) {
  listeners.add(fn);
  fn(status);
  return () => {
    listeners.delete(fn);
  };
}

export function checkNow() {
  if (!reg) return;
  if (!navigator.onLine) {
    if (status.state !== 'ready') set({ state: 'offline' });
    return;
  }
  const sw = reg.active || navigator.serviceWorker.controller;
  sw?.postMessage({ type: 'CHECK', base: updateBase() });
}

export function applyUpdate() {
  location.reload();
}

export async function initUpdater() {
  if (started) return;
  started = true;
  if (!('serviceWorker' in navigator) || import.meta.env.DEV || location.protocol === 'file:') {
    set({ state: 'unsupported' });
    return;
  }
  try {
    navigator.serviceWorker.addEventListener('message', (e) => {
      const d = e.data;
      if (d && d.type === 'STATUS') {
        if (d.state === 'ready') pending = true;
        // الفحص الدوري لا يجب أن يخفي تحديثاً جاهزاً لم يُطبّق بعد
        const state = pending && d.state !== 'downloading' ? 'ready' : d.state;
        set({ state, done: d.done, total: d.total, version: d.version ?? status.version });
      }
    });
    reg = await navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js');
    await navigator.serviceWorker.ready;
    checkNow();
    // إعادة المحاولة تلقائياً عند عودة الإنترنت / كل فترة / عند العودة للتطبيق
    window.addEventListener('online', checkNow);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) checkNow();
    });
    window.setInterval(() => {
      if (status.state !== 'downloading') checkNow();
    }, 60000);
    // أثناء التنزيل: إذا توقف (انقطاع) نعيد المحاولة كل 15 ثانية
    window.setInterval(() => {
      if (status.state === 'offline' || status.state === 'error') checkNow();
    }, 15000);
  } catch {
    set({ state: 'error' });
  }
}
