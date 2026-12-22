/*
 * node szyfruj.mjs               days.js → plan.json i kopia.json (uruchom po każdej zmianie planu)
 * node szyfruj.mjs --odszyfruj   kopia.json → days.js (gdy days.js zaginie)
 *
 * plan.json: mały, skompresowany, pobierają go telefony. kopia.json: ta sama treść bez kompresji i cały days.js.
 *
 * Hasło leży poza repo, w ../haslo.txt (jedna linia). Liczy się każdy znak: wielkość liter, spacje, myślniki.
 * Zmiana hasła: zmień ../haslo.txt i zaszyfruj ponownie.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const file = (name) => new URL(name, import.meta.url);
const PLAN = file("plan.json"), COPY = file("kopia.json"), DAYS = file("days.js"), PASSWORD = file("../haslo.txt");
const ITERATIONS = 600_000;
const { subtle } = crypto;
const encode = (bytes) => Buffer.from(bytes).toString("base64");
const decode = (text) => new Uint8Array(Buffer.from(text, "base64"));
const fail = (message) => { console.error(message); process.exit(1); };

// Tak samo jak w lock.js. NFC tylko ujednolica zapis polskich liter między klawiaturami.
const normalize = (text) => text.normalize("NFC");

async function deriveKey(password, salt, iterations) {
  const base = await subtle.importKey("raw", new TextEncoder().encode(normalize(password)), "PBKDF2", false, ["deriveKey"]);
  return subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function open(password) {
  const { salt, iv, iterations, data } = JSON.parse(readFileSync(COPY, "utf8"));
  const key = await deriveKey(password, decode(salt), iterations);
  const plain = await subtle.decrypt({ name: "AES-GCM", iv: decode(iv) }, key, decode(data));
  return { key, salt, iterations, plan: JSON.parse(new TextDecoder().decode(plain)) };
}

// Dokładnie to, co w pliku, bez końca linii.
function readPassword() {
  const password = existsSync(PASSWORD) ? readFileSync(PASSWORD, "utf8").replace(/[\r\n]+$/, "") : "";
  return password || fail("Brak hasła. Wpisz je w jednej linii do ../haslo.txt.");
}

if (process.argv[2] === "--odszyfruj") {
  if (existsSync(DAYS)) fail("days.js już istnieje, nie nadpisuję go.");
  const { plan } = await open(readPassword()).catch(() => fail("Hasło nie pasuje do kopia.json."));
  writeFileSync(DAYS, plan.source);
  console.log("Odtworzono days.js");
} else {
  const password = readPassword();
  if (password.length < 16) console.warn("Uwaga: hasło ma mniej niż 16 znaków. Plik jest publiczny, więc krótkie hasło da się zgadnąć.");

  const source = readFileSync(DAYS, "utf8");
  const { days, hotels, attractions } = new Function(`${source}\nreturn { days: DAYS, hotels: HOTELS, attractions: ATTRACTIONS };`)();

  const names = new Set(attractions.map(({ name }) => name));
  const unknown = days.flatMap(({ plan }) => plan).filter(({ attraction }) => attraction && !names.has(attraction));
  if (unknown.length) fail(`Plan wskazuje nieznane atrakcje: ${unknown.map(({ attraction }) => attraction).join(", ")}`);

  // To samo hasło = ta sama sól, żeby telefony nie pytały o hasło po każdej zmianie planu.
  let current = existsSync(COPY) ? await open(password).catch(() => null) : null;
  if (current?.iterations !== ITERATIONS) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    current = { salt: encode(salt), key: await deriveKey(password, salt, ITERATIONS) };
  }
  const save = async (target, bytes, extra) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await subtle.encrypt({ name: "AES-GCM", iv }, current.key, bytes);
    writeFileSync(target, `${JSON.stringify({ iterations: ITERATIONS, salt: current.salt, iv: encode(iv), ...extra, data: encode(data) })}\n`);
  };
  await save(PLAN, gzipSync(JSON.stringify({ days, hotels, attractions }), { level: 9 }), { gzip: true });
  await save(COPY, new TextEncoder().encode(JSON.stringify({ days, hotels, attractions, source })));
  console.log(`Zaszyfrowano ${days.length} dni i ${attractions.length} atrakcji do plan.json`);
}
