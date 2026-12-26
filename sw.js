// دفتر الأيام — service worker: يحفظ واجهة التطبيق لتفتح بسرعة وبدون إنترنت
const CACHE = 'daftar-v39';
const SHELL = ['./', 'index.html', 'style.css', 'fonts.css', 'app.js', 'offline.js', 'vendor/supabase.mjs', 'vendor/xlsx.mjs', 'privacy.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/mishkat-logo.png'];
// الخطوط لا تتغير: تُحفظ في ذاكرة مستقلة تبقى بعد التحديثات
const FONTS = 'daftar-fonts';
const BASE_FONTS = [400, 700, 800].flatMap((w) => ['arabic', 'latin'].map((s) => `fonts/almarai-${s}-${w}-normal.woff2`));
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => caches.open(FONTS)).then((c) => c.addAll(BASE_FONTS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== FONTS).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.endsWith('supabase.co')) return;
  if (u.origin === location.origin && u.pathname.endsWith('.woff2')) {
    e.respondWith(caches.open(FONTS).then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((n) => { if (n.ok) c.put(e.request, n.clone()); return n; }))));
  } else if (u.origin === location.origin) {
    // الشبكة أولًا، ولو تأخرت أو انقطعت نستخدم النسخة المحفوظة
    const saved = () => caches.match(e.request, { ignoreSearch: true }).then((r) => r || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined));
    const net = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); } return r; });
    const slow = new Promise((ok) => setTimeout(() => saved().then((r) => r && ok(r)), 5000));
    e.respondWith(Promise.race([net, slow]).catch(() => saved().then((r) => r || Response.error())));
  }
});
// المتصفح أحيانًا يجدّد الاشتراك: نعمل اشتراك جديد، والتطبيق يرفعه للخادم أول ما يتفتح
self.addEventListener('pushsubscriptionchange', (e) => {
  const opts = e.oldSubscription?.options || { userVisibleOnly: true, applicationServerKey: 'BNWo_uxKqEqlYewL3lNt-YccoqFX7U8LXdGgOufKAfrWULd6YhJkX6wXtOc7iPa4j251loR5HGkGdrFcI-nxteA' };
  e.waitUntil(self.registration.pushManager.subscribe(opts).catch(() => {}));
});
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch (x) { d = { title: 'دفتر الأيام', body: e.data ? e.data.text() : '' }; }
  const modes = d.modes || ['sound', 'vibrate', 'text'];
  const opts = { body: d.body || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: d.tag, dir: 'rtl', lang: 'ar', renotify: true,
    requireInteraction: true, silent: !modes.includes('sound'), timestamp: Date.now(), data: { url: './', ack: d.ack, know: d.know } };
  if (d.ack) opts.actions = d.know ? [{ action: 'known', title: 'عُلِم' }, { action: 'later', title: 'لاحقًا' }] : [{ action: 'done', title: 'تم ✓' }, { action: 'later', title: 'لاحقًا' }];
  if (modes.includes('vibrate')) opts.vibrate = [400, 200, 400, 200, 600];
  e.waitUntil(self.registration.showNotification(d.title || 'تذكير', opts));
});
const FN = 'https://uakmtakkctlkjvuityug.supabase.co/functions/v1/diary-push';
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVha210YWtrY3Rsa2p2dWl0eXVnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ3NTExMzMsImV4cCI6MjExMDMyNzEzM30.bMAU3_1WQiQkAxelnpviaB8yRqW7q4517qHowFT_eT4';
self.addEventListener('notificationclick', (e) => {
  const ack = e.notification.data && e.notification.data.ack;
  if (e.action === 'done' && ack) { e.notification.close(); e.waitUntil(fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ANON, apikey: ANON }, body: JSON.stringify({ ack }) }).then(() => self.registration.showNotification('تم ✓', { body: 'سُجِّل أن الموعد تم.', tag: 'done-' + ack, icon: 'icons/icon-192.png', silent: true })).catch(() => {})); return; }
  if (e.action === 'known' && ack) { e.notification.close(); e.waitUntil(fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + ANON, apikey: ANON }, body: JSON.stringify({ ack, known: e.notification.data.know }) }).catch(() => {})); return; }
  if (e.action === 'later') { e.notification.close(); return; }
  e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => cs.length ? cs[0].focus() : self.clients.openWindow('./'))); });
