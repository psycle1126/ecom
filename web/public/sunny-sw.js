self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));

self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    const windows = await clients.matchAll({type:'window',includeUncontrolled:true});
    await self.registration.showNotification('써니 개인 비서', {
      body: '새 소식이 있습니다. 팜클에서 확인해 주세요.',
      tag: 'pharmcle-sunny',
      icon: '/pharmcle_mark.webp',
    });
    // Keep only a receipt on this device. The server does not receive browsing status.
    const cache = await caches.open('pharmcle-sunny-receipt');
    await cache.put('/sunny-last-receipt', Response.json({at:Date.now(),closed:windows.length===0}));
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const destination = new URL('/?assistant=sunny', self.location.origin).href;
  event.waitUntil(clients.matchAll({type: 'window', includeUncontrolled: true}).then((windows) => {
    const sameOrigin = windows.find((window) => new URL(window.url).origin === self.location.origin);
    return sameOrigin ? sameOrigin.navigate(destination).then((window) => window?.focus()) : clients.openWindow(destination);
  }));
});
