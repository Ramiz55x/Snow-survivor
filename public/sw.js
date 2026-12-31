/* Snow Survivor - Service Worker
 * - يعمل أوفلاين بالكامل (الكاش).
 * - التحديث يتم بالخلفية أثناء اللعب بدون إخراج اللاعب أو إعادة تحميل الصفحة.
 * - التنزيل قابل للاستئناف: لو انقطع الإنترنت يكمل من حيث توقف عند عودته.
 * - النسخة الجديدة لا تُفعَّل إلا بعد اكتمال تنزيل كل ملفاتها (تبديل ذري).
 */
const PREFIX = 'ss-v-';
const META = 'ss-meta';
const SCOPE = self.registration.scope;
const EXTRA = ['manifest.webmanifest', 'icon.svg'];

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

async function getCurrent() {
  try {
    const m = await caches.open(META);
    const r = await m.match(SCOPE + '__current');
    return r ? await r.text() : null;
  } catch (_) {
    return null;
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !req.url.startsWith(SCOPE)) return;
  if (url.pathname.endsWith('/sw.js')) return;
  e.respondWith(handle(req));
});

async function handle(req) {
  const cur = await getCurrent();
  if (cur) {
    try {
      const c = await caches.open(cur);
      const hit = await c.match(req.mode === 'navigate' ? SCOPE + 'index.html' : req, { ignoreSearch: true });
      if (hit) return hit;
    } catch (_) { /* fallthrough */ }
  }
  try {
    return await fetch(req);
  } catch (err) {
    if (req.mode === 'navigate') {
      const keys = await caches.keys();
      for (const k of keys) {
        if (!k.startsWith(PREFIX)) continue;
        const c = await caches.open(k);
        const hit = await c.match(SCOPE + 'index.html');
        if (hit) return hit;
      }
    }
    throw err;
  }
}

self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type === 'CHECK') e.waitUntil(update(d.base));
});

async function broadcast(msg) {
  const cs = await self.clients.matchAll({ includeUncontrolled: true });
  cs.forEach((c) => c.postMessage(msg));
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function hashStr(s) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

function extractAssets(html) {
  const out = [];
  const re = /(?:src|href)=["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(html))) {
    const u = m[1];
    if (/^(https?:|data:|#|mailto:|\/\/)/.test(u)) continue;
    const rel = u.replace(/^\.?\//, '').split('?')[0];
    if (!rel || rel === 'index.html' || EXTRA.includes(rel) || out.includes(rel)) continue;
    out.push(rel);
  }
  return out;
}

// بصمة كود اللعبة وتنسيقها فقط (تتجاهل ما يحقنه Capacitor في الصفحة)
function codeSig(html) {
  const js = html.match(/<script type="module"[\s\S]*?<\/script>/);
  const css = html.match(/<style[\s\S]*?<\/style>/);
  return (js ? js[0] : '') + (css ? css[0] : '');
}

// أول تشغيل: هل النسخة المنزّلة تختلف عن النسخة المرفقة مع التطبيق؟
async function differsFromBundled(html) {
  try {
    const r = await fetch(SCOPE + 'index.html', { cache: 'no-store' });
    return r.ok && codeSig(await r.text()) !== codeSig(html);
  } catch (_) {
    return false;
  }
}

let running = null;
function update(base) {
  if (running) return running;
  running = doUpdate(base)
    .catch(() => broadcast({ type: 'STATUS', state: 'error' }))
    .finally(() => { running = null; });
  return running;
}

async function doUpdate(baseIn) {
  const base = baseIn && /^https?:\/\//.test(baseIn) ? (baseIn.endsWith('/') ? baseIn : baseIn + '/') : SCOPE;
  await broadcast({ type: 'STATUS', state: 'checking' });
  let res;
  try {
    res = await fetch(base + 'index.html?_=' + Date.now(), { cache: 'no-store' });
  } catch (_) {
    await broadcast({ type: 'STATUS', state: 'offline' });
    return;
  }
  if (!res.ok) {
    await broadcast({ type: 'STATUS', state: 'error' });
    return;
  }
  const html = await res.text();
  if (html.indexOf('<div id="root">') < 0 && html.indexOf("id='root'") < 0) {
    await broadcast({ type: 'STATUS', state: 'error' });
    return;
  }
  const ver = hashStr(html);
  const name = PREFIX + ver;
  const cur = await getCurrent();
  if (cur === name) {
    await broadcast({ type: 'STATUS', state: 'uptodate', version: ver });
    return;
  }
  const cache = await caches.open(name);
  const assets = extractAssets(html);
  const files = [...assets, ...EXTRA];
  const total = files.length + 1;
  let done = 0;
  await broadcast({ type: 'STATUS', state: 'downloading', done, total });
  for (const f of files) {
    const key = SCOPE + f;
    const optional = EXTRA.includes(f);
    if (!(await cache.match(key))) {
      let ok = false;
      for (let a = 0; a < 3 && !ok; a++) {
        try {
          const r = await fetch(base + f + '?_=' + ver, { cache: 'no-store' });
          if (r.ok) {
            const blob = await r.blob();
            await cache.put(key, new Response(blob, { headers: { 'content-type': r.headers.get('content-type') || 'application/octet-stream' } }));
            ok = true;
          } else if (optional) break;
        } catch (_) {
          await sleep(700 * (a + 1));
        }
      }
      if (!ok && !optional) {
        // انقطع الإنترنت: نحتفظ بما تم تنزيله ونكمل لاحقاً
        await broadcast({ type: 'STATUS', state: 'offline', done, total });
        return;
      }
    }
    done++;
    await broadcast({ type: 'STATUS', state: 'downloading', done, total });
  }
  const changed = cur ? true : base !== SCOPE && (await differsFromBundled(html));
  await cache.put(SCOPE + 'index.html', new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
  const meta = await caches.open(META);
  await meta.put(SCOPE + '__current', new Response(name));
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== name) await caches.delete(k);
  await broadcast({ type: 'STATUS', state: changed ? 'ready' : 'uptodate', version: ver });
}
