// Imported by the waiting Workbox worker. Activating replaces shared caches for *all* tabs,
// including games that have not yet fetched a sound or a lazy-loaded puzzle pack.
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'AT_HUB') return;
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (pages.every((page) => new URL(page.url).pathname === '/')) await self.skipWaiting();
  })());
});
