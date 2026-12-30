// The build supplies urls and build. Keep each Pages project in its own cache.
const root = new URL('./', self.location);
const suffix = '_' + root.pathname.replace(/\W/g, '');
const name = 'cstimer_cache_' + build + suffix;

self.addEventListener('install', event => {
	event.waitUntil((async () => {
		const cache = await caches.open(name);
		await cache.addAll(urls.map(path => new Request(new URL(path, root), {cache:'reload'})));
		await self.skipWaiting();
	})());
});

self.addEventListener('activate', event => {
	event.waitUntil((async () => {
		for (const key of await caches.keys()) {
			if (key !== name && key.startsWith('cstimer_cache_') && key.endsWith(suffix)) {
				await caches.delete(key);
			}
		}
		await self.clients.claim();
	})());
});

self.addEventListener('fetch', event => {
	const request = event.request;
	if (request.method !== 'GET' || !request.url.startsWith(root.href)) return;
	// Always revalidate the entry point. Keep the installed version available offline.
	if (request.mode === 'navigate') {
		event.respondWith(fetch(request, {cache:'no-cache'}).catch(() =>
			caches.match(root.href, {cacheName:name})));
	} else {
		event.respondWith(caches.match(request, {cacheName:name}).then(hit => hit || fetch(request)));
	}
});
