const CACHE = 'qatra-v8';
const PUSH = 'https://qatra-push.minag1476.workers.dev';
const FILES = ['./', 'index.html'];
const WHERE = {kitchen:'المطبخ', bath:'الحمام', wash:'الغسالة', main:'الخط الرئيسي', hk:'ماسورة المطبخ (مخفي)', hb:'ماسورة الحمام (مخفي)', hw:'ماسورة الغسالة (مخفي)'};

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== 'qatra-meta').map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith('.apk') || url.pathname.endsWith('.pdf')) return;
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.match(req).then(r => r || caches.match('index.html')))
  );
});

self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let where = '';
    try {
      const m = await caches.open('qatra-meta');
      const d = await m.match('/dev');
      if (d) {
        const dev = await d.text();
        const r = await fetch(PUSH + '/last?dev=' + encodeURIComponent(dev));
        where = (await r.json()).where || '';
      }
    } catch (x) {}
    const place = WHERE[where] ? ' في ' + WHERE[where] : '';
    await self.registration.showNotification('💧 قطرة: تنبيه تسريب!', {
      body: 'تم اكتشاف تسريب مياه' + place + '. افتح التطبيق وتأكد من الصمام.',
      icon: 'icon-192.png',
      tag: 'qatra-leak',
      renotify: true,
      requireInteraction: true,
      vibrate: [300, 150, 300, 150, 300]
    });
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    for (const c of list) if ('focus' in c) return c.focus();
    return clients.openWindow('./');
  }));
});
