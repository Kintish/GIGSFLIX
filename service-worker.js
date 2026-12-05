const APP_CACHE = "gigsflix-app-v10";
const OFFLINE_MOVIES_CACHE = "gigsflix-offline-movies-v1";
const APP_SHELL_URL = new URL("./", self.location.href).href;
const STATIC_ASSETS = [
    APP_SHELL_URL,
    new URL("assets/cinematic-city.svg", self.location.href).href,
    new URL("assets/movie-set.jpg", self.location.href).href,
    new URL("assets/gigsflix-icon.svg", self.location.href).href
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(APP_CACHE)
            .then(cache => cache.addAll(STATIC_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key => key.startsWith("gigsflix-app-") && key !== APP_CACHE)
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

self.addEventListener("message", event => {
    const data = event.data || {};
    const reply = event.ports[0];
    if (data.type !== "CACHE_OFFLINE_MOVIE" || !reply) return;

    const operation = (async () => {
        try {
            const source = new URL(data.videoUrl);
            if (!["http:", "https:"].includes(source.protocol) ||
                !/\.(?:mp4|webm)$/i.test(source.pathname) ||
                typeof data.movieId !== "string" || data.movieId.length === 0) {
                throw new Error("Only direct MP4 or WebM sources can be saved offline.");
            }

            const response = await fetch(source.href, { mode: "no-cors", credentials: "omit" });
            if (response.type !== "opaque" && !response.ok) {
                throw new Error(`The movie download failed (HTTP ${response.status}).`);
            }

            const cache = await caches.open(OFFLINE_MOVIES_CACHE);
            const cacheKey = new Request(new URL(
                `__gigsflix_offline__/${encodeURIComponent(data.movieId)}`,
                self.registration.scope
            ));
            await cache.put(cacheKey, response);
            reply.postMessage({
                success: true,
                opaque: response.type === "opaque",
                contentLength: Number(response.headers.get("content-length")) || 0
            });
        } catch (error) {
            console.error("Cross-origin offline movie download failed:", error);
            reply.postMessage({
                success: false,
                error: error.message || "The video host refused the offline download."
            });
        }
    })();

    event.waitUntil(operation);
});

self.addEventListener("fetch", event => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== "GET" || url.origin !== self.location.origin) return;

    const offlinePrefix = new URL("__gigsflix_offline__/", self.registration.scope).pathname;
    if (url.pathname.startsWith(offlinePrefix)) {
        event.respondWith(
            caches.open(OFFLINE_MOVIES_CACHE)
                .then(cache => cache.match(request))
                .then(response => response || new Response("Offline movie not found.", { status: 404 }))
        );
        return;
    }

    if (request.mode === "navigate") {
        event.respondWith(
            fetch(request)
                .then(async response => {
                    if (response.ok) {
                        try {
                            const cache = await caches.open(APP_CACHE);
                            await cache.put(request, response.clone());
                        } catch (error) {
                            console.warn("The app page could not be cached for offline use:", error);
                        }
                    }
                    return response;
                })
                .catch(async () => {
                    const cache = await caches.open(APP_CACHE);
                    return await cache.match(request) || await cache.match(APP_SHELL_URL) ||
                        new Response("GIGSFLIX is not available offline yet. Open the site once while online.", {
                            status: 503,
                            headers: { "Content-Type": "text/plain; charset=utf-8" }
                        });
                })
        );
        return;
    }

    if (/\.(?:css|js|svg|png|jpe?g|webp|ico|woff2?)$/i.test(url.pathname)) {
        event.respondWith(
            caches.open(APP_CACHE).then(async cache => {
                const cached = await cache.match(request);
                if (cached) return cached;
                const response = await fetch(request);
                if (response.ok) {
                    try {
                        await cache.put(request, response.clone());
                    } catch (error) {
                        console.warn("A static asset could not be cached:", error);
                    }
                }
                return response;
            })
        );
    }
});
