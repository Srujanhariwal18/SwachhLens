self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('CleanCity', {
      body: 'You have a new update. Sign in to review it.',
      tag: event.data?.json().id,
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/'));
});
