self.addEventListener('push', (event) => {
  // A lock-screen notification does not display chat or internal information.
  event.waitUntil(self.registration.showNotification('써니 개인 비서', {
    body: '새 소식이 있습니다. 팜클에서 확인해 주세요.',
    tag: 'pharmcle-sunny',
    icon: '/pharmcle_mark.webp',
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const destination = new URL('/?assistant=sunny', self.location.origin).href;
  event.waitUntil(clients.matchAll({type: 'window', includeUncontrolled: true}).then((windows) => {
    const sameOrigin = windows.find((window) => new URL(window.url).origin === self.location.origin);
    return sameOrigin ? sameOrigin.navigate(destination).then((window) => window?.focus()) : clients.openWindow(destination);
  }));
});
