// Włącza tryb offline (sw.js), podmienia wersję po publikacji i dociąga zdjęcia w tle.
// Lokalny podgląd nie ma numeru wersji w adresach, więc tam nic nie zapisujemy.
const PUBLISHED = new URL(document.currentScript.src).search !== "";

// Nowa wersja wchodzi od razu po otwarciu strony, a później dopiero, gdy nikt na nią nie patrzy.
function useWhenQuiet(worker) {
  const swap = () => worker.postMessage("aktywuj");
  if (document.hidden || performance.now() < 10_000) swap();
  else document.addEventListener("visibilitychange", () => { if (document.hidden) swap(); });
}

async function savePhotos() {
  const { saveData, effectiveType } = navigator.connection ?? {};
  if (saveData || /2g/.test(effectiveType)) return;
  const names = ATTRACTIONS.flatMap(({ photo }) => photo ? [photo.file] : []);
  const receipts = EXPENSES.flatMap(({ receipts }) => receipts ?? []);
  if (!names.length) return;
  const cache = await caches.open("foto");
  const saved = new Set((await cache.keys()).map(({ url }) => url));
  // Zdjęcia i paragony, których plan już nie używa.
  for (const url of saved) if (![...names, ...receipts].includes(url.replace(/^.*\/|\.\w+$/g, ""))) await cache.delete(url);
  const probe = new Image();
  probe.src = `foto/${names[0]}.avif`;
  const type = await probe.decode().then(() => "avif", () => "webp");
  // Po jednym, żeby nie spowalniać strony. sw.js sam odkłada każde do pamięci.
  for (const path of [...receipts.map((name) => `paragony/${name}.bin`), ...names.map((name) => `foto/${name}.${type}`)]) {
    const { href } = new URL(path, location);
    if (!saved.has(href)) await fetch(href);
  }
}

async function goOffline() {
  if (!PUBLISHED || !("serviceWorker" in navigator)) return;
  const { serviceWorker } = navigator;
  if (serviceWorker.controller) {
    let reloading = false;
    serviceWorker.addEventListener("controllerchange", () => {
      if (!reloading) location.reload();
      reloading = true;
    });
  }
  const registration = await serviceWorker.register("sw.js");
  if (registration.waiting && registration.active) useWhenQuiet(registration.waiting);
  const watch = (worker) => worker?.addEventListener("statechange", () => {
    if (worker.state === "installed" && registration.active) useWhenQuiet(worker);
  });
  watch(registration.installing);
  registration.addEventListener("updatefound", () => watch(registration.installing));
  // Prosimy, żeby telefon nie czyścił pamięci strony, gdy brakuje mu miejsca.
  navigator.storage?.persist?.().catch(() => null);
  await serviceWorker.ready;
  if (!serviceWorker.controller) await new Promise((resolve) => serviceWorker.addEventListener("controllerchange", resolve, { once: true }));
  await savePhotos();
}
