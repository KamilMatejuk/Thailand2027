// Tryb offline. Każda publikacja ma własny komplet plików w pamięci telefonu, więc wersje się nie mieszają.
// Numer wersji wpisuje deploy.yml, a uruchamia to offline.js.
const VERSION = "dev";
const SHELL = `strona-${VERSION}`;
const PHOTOS = "foto";
const PLAN = "DecompressionStream" in self ? "plan.json" : "kopia.json"; // jak w lock.js
const FILES = ["style.css", "map.js", "attractions.js", "expenses.js", "lock.js", "offline.js", "app.js", PLAN];

self.addEventListener("install", (event) => event.waitUntil((async () => {
  // Zaraz po publikacji serwer może jeszcze oddać stary index.html. Wtedy instalacja się nie udaje i telefon spróbuje później.
  const page = await fetch("./", { cache: "reload" });
  if (!page.ok || !(await page.clone().text()).includes(`app.js?v=${VERSION}`)) throw new Error("index.html z innej wersji");
  const cache = await caches.open(SHELL);
  await cache.addAll(FILES.map((name) => `${name}?v=${VERSION}`));
  await cache.put("./", page);
})()));

self.addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) if (name !== SHELL && name !== PHOTOS) await caches.delete(name);
  await self.clients.claim();
})()));

self.addEventListener("message", (event) => {
  if (event.data === "aktywuj") self.skipWaiting();
});

async function photo(request) {
  const cache = await caches.open(PHOTOS);
  const saved = await cache.match(request.url);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request.url, response.clone()).catch(() => null);
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const root = new URL("./", self.location).pathname;
  if (request.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(root)) return;
  const path = url.pathname.slice(root.length);
  if (/^(foto\/[^/]+\.(avif|webp)|paragony\/[^/]+\.bin)$/.test(path)) event.respondWith(photo(request));
  else if (path === "" || path === "index.html") event.respondWith(caches.match("./").then((saved) => saved ?? fetch(request)));
  else if (url.search) event.respondWith(caches.match(request).then((saved) => saved ?? fetch(request)));
});
