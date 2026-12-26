// Minimal service worker: always uses the network, shows a notice when offline
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(
    fetch(event.request).catch(() =>
      new Response('<h1>You are offline</h1><p>Reconnect to use AetherOS.</p>', {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      })
    )
  );
});
