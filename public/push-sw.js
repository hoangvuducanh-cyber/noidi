// Loaded into the generated service worker (workbox importScripts). Shows study reminders sent by the push-reminder function.
self.addEventListener('push', event => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch { d = { body: event.data && event.data.text() } }
  event.waitUntil(self.registration.showNotification(d.title || 'Nói Đi', {
    body: d.body || 'Đến thời điểm vàng rồi, vào ôn vài câu nha!',
    icon: 'pwa-192x192.png',
    badge: 'pwa-64x64.png',
    tag: d.tag || 'reminder',
    data: { url: d.url || './#/learn/review' },
  }))
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || './', self.registration.scope).href
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const w of wins) { if ('focus' in w) { await w.navigate(url).catch(() => {}); return w.focus() } }
    return self.clients.openWindow(url)
  })())
})
