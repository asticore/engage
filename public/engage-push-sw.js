/* Shows a push notification sent from the admin's Notifications rules, and opens the site when it is clicked. */
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch (e) {
    data = { title: 'Notification', body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(self.registration.showNotification(data.title || 'Notification', {
    body: data.body || '',
    data: { url: data.url || '/', stop: data.stop ? data.stop.url : '' },
    actions: data.stop ? [{ action: 'stop', title: data.stop.label }] : [],
  }))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  if (event.action === 'stop') {
    event.waitUntil(fetch(event.notification.data.stop, { method: 'POST' }))
    return
  }
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(self.clients.openWindow(url))
})
