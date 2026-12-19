var urlsToCache = [
	'.',
	'js/cstimer.js',
	'js/cstimer_ext.js',
	'js/jquery.min.js',
	'css/style.css'
];

var mainUrl = new URL('./', self.location).href;
var mainPath = new URL(mainUrl).pathname;
var cacheSuffix = '_' + mainPath.replace(/\W/g, '');

self.addEventListener('install', function(event) {
	self.skipWaiting();
	event.waitUntil(
		caches.open(CACHE_NAME + cacheSuffix)
		.then(function(cache) {
			return cache.addAll(urlsToCache);
		})
	);
});

self.addEventListener('fetch', function(event) {
	var url = new URL(event.request.url);
	var isMain = event.request.method == 'GET' && url.origin == self.location.origin &&
		(url.pathname == mainPath || url.pathname == mainPath + 'timer.php');
	var req = isMain ? mainUrl + url.search : event.request;

	event.respondWith(caches.match(req, {cacheName: CACHE_NAME + cacheSuffix}).then(function(response) {
		if (response) {
			return response;
		}
		return fetch(req).then(function(response) {
			if (isMain && response.ok) {
				var cachedResponse = response.clone();
				event.waitUntil(caches.open(CACHE_NAME + cacheSuffix).then(function(cache) {
					return cache.put(mainUrl, cachedResponse);
				}).catch(function() {}));
			}
			return response;
		}, function(err) {
			if (!isMain) {
				throw err;
			}
			return caches.match(mainUrl, {cacheName: CACHE_NAME + cacheSuffix});
		});
	}));
});

self.addEventListener('activate', function(event) {
	event.waitUntil(
		caches.keys().then(function(cacheNames) {
			return Promise.all(
				cacheNames.map(function(cacheName) {
					if (cacheName != CACHE_NAME + cacheSuffix && cacheName.indexOf('cstimer_cache_') == 0 && cacheName.slice(-cacheSuffix.length) == cacheSuffix) {
						return caches.delete(cacheName);
					}
				})
			);
		})
	);
});

var CACHE_NAME = "cstimer_cache_9fa69f40fd99c8254a102270ca9dab3e";
