// Plan leży w repo zaszyfrowany (plan.json). Hasło zamieniamy na klucz AES, a przeglądarka
// pamięta sam klucz, którego nie da się z niej wyeksportować. Hasła nigdzie nie zapisujemy.
const decode = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

// Tak samo jak w szyfruj.mjs. Liczy się każdy znak; NFC tylko ujednolica zapis polskich liter.
const normalize = (text) => text.normalize("NFC");

async function deriveKey(password, { salt, iterations }) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(normalize(password)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: decode(salt), iterations }, base,
    { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
}

async function decrypt(key, { iv, data, gzip }) {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: decode(iv) }, key, decode(data));
  // plan.json jest skompresowany, kopia.json nie.
  const text = gzip ? new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip"))).text() : new TextDecoder().decode(plain);
  return JSON.parse(await text);
}

// Paragon to 12 bajtów iv i zaszyfrowane zdjęcie.
const decryptBytes = (key, bytes) => crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.slice(0, 12) }, key, bytes.slice(12));

// Pamięć klucza. Gdy przeglądarka jej odmawia (np. tryb prywatny), po prostu pytamy o hasło za każdym razem.
function keyStore(mode, action) {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open("tajlandia", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore("keys");
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const transaction = opening.result.transaction("keys", mode);
      const request = action(transaction.objectStore("keys"));
      transaction.oncomplete = () => { opening.result.close(); resolve(request.result); };
      transaction.onabort = () => { opening.result.close(); reject(transaction.error); };
    };
  });
}
const savedKey = (salt) => keyStore("readonly", (store) => store.get(salt)).catch(() => null);
const saveKey = (salt, key) => keyStore("readwrite", (store) => { store.clear(); return store.put(key, salt); }).catch(() => null);

function askPassword(plan) {
  return new Promise((resolve) => {
    const input = el("input", { id: "haslo", type: "password", autocomplete: "current-password", autocapitalize: "none", spellcheck: "false", required: "", "aria-describedby": "haslo-blad" });
    const show = el("input", { type: "checkbox" });
    const error = el("p", { id: "haslo-blad", class: "error", role: "alert" });
    const button = el("button", {}, "Otwórz plan");
    const form = el("form", { class: "lock" },
      el("h1", {}, "Tajlandia 2027"),
      el("label", { for: "haslo" }, "Hasło do planu"),
      input,
      el("label", { class: "show" }, show, "Pokaż hasło"),
      error, button,
      el("p", { class: "note" }, "Telefon zapamięta dostęp, więc zwykle wpisujesz je tylko raz."));
    show.addEventListener("change", () => { input.type = show.checked ? "text" : "password"; });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      button.textContent = "Otwieram…";
      error.textContent = "";
      try {
        const key = await deriveKey(input.value, plan);
        const content = await decrypt(key, plan);
        await saveKey(plan.salt, key);
        resolve({ key, content });
      } catch {
        error.textContent = "To hasło nie pasuje. Sprawdź wielkość liter i znaki, i spróbuj jeszcze raz.";
        button.disabled = false;
        button.textContent = "Otwórz plan";
        input.focus();
      }
    });
    app.replaceChildren(form);
  });
}

// Podgląd na komputerze (127.0.0.1) czyta jawny days.js, więc zmiany widać od razu.
// Adres localhost pokazuje wersję zaszyfrowaną, taką jak w sieci.
function loadPlain(src) {
  return new Promise((resolve, reject) => {
    const script = el("script", { src });
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}

async function loadPlan() {
  if (location.hostname === "127.0.0.1" && await loadPlain("days.js").then(() => true, () => false)) {
    await loadPlain("wydatki.js").catch(() => Object.assign(window, { PEOPLE: [], COUPLES: [], EXPENSES: [] }));
    return;
  }
  // Starsze telefony (iOS przed 16.4) nie umieją rozpakować plan.json, więc biorą większą kopię.
  const file = "DecompressionStream" in window ? "plan.json" : "kopia.json";
  const response = await fetch(file);
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  const plan = await response.json();
  const saved = await savedKey(plan.salt);
  const opened = saved && await decrypt(saved, plan).catch(() => null);
  const { key, content } = opened ? { key: saved, content: opened } : await askPassword(plan);
  window.PLAN_KEY = key; // do paragonów
  window.DAYS = content.days;
  window.HOTELS = content.hotels;
  window.ATTRACTIONS = content.attractions;
  window.PEOPLE = content.people;
  window.COUPLES = content.couples;
  window.EXPENSES = content.expenses;
}
