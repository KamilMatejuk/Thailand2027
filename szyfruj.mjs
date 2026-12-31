/*
 * node szyfruj.mjs               days.js → plan.json i kopia.json (uruchom po każdej zmianie planu)
 * node szyfruj.mjs --odszyfruj   kopia.json → days.js, wydatki.js i ../paragony/ (gdy zaginą)
 *
 * plan.json: mały, skompresowany, pobierają go telefony. kopia.json: ta sama treść bez kompresji i cały days.js.
 *
 * wydatki.js trafia do tych samych plików. Paragony z ../paragony/ (.jpg) idą osobno, zaszyfrowane, do paragony/*.bin.
 *
 * Hasło leży poza repo, w ../haslo.txt (jedna linia). Liczy się każdy znak: wielkość liter, spacje, myślniki.
 * Zmiana hasła: zmień ../haslo.txt i zaszyfruj ponownie.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";

const file = (name) => new URL(name, import.meta.url);
const PLAN = file("plan.json"), COPY = file("kopia.json"), DAYS = file("days.js"), PASSWORD = file("../haslo.txt");
const EXPENSES = file("wydatki.js"), RECEIPTS = file("../paragony/"), LOCKED = file("paragony/");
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

// Literówka w imieniu albo zła suma po cichu zepsułaby rozliczenie.
function checkExpenses(people, expenses) {
  for (const [i, item] of expenses.entries()) {
    const wrong = (message) => fail(`wydatki.js, wpis ${i + 1} (${item.what ?? "zwrot"}, ${item.date}): ${message}`);
    if (!/^20\d\d-(12|01)-\d\d$/.test(item.date)) wrong("zła data (strona zna tylko grudzień i styczeń)");
    if (!(Number.isFinite(item.amount) && item.amount > 0)) wrong("amount musi być liczbą większą od zera");
    if (item.to ? !item.from || item.from === item.to : !item.what || !item.paid) wrong("brakuje what i paid albo from i to");
    const groups = item.to ? [[item.from, item.to]] : [typeof item.paid === "string" ? [item.paid] : item.paid, item.for ?? people];
    for (const group of groups) {
      const names = Array.isArray(group) ? group : Object.keys(group);
      const unknown = names.filter((name) => !people.includes(name));
      if (!names.length || unknown.length) wrong(`nieznana osoba: ${unknown.join(", ") || "pusta lista"}`);
      if (new Set(names).size !== names.length) wrong("ta sama osoba dwa razy");
      if (Array.isArray(group)) continue;
      const sum = Object.values(group).reduce((a, b) => a + Math.round(b * 100), 0);
      if (sum !== Math.round(item.amount * 100)) wrong(`kwoty osób dają ${sum / 100}, a amount to ${item.amount}`);
    }
    for (const name of item.receipts ?? []) {
      if (!/^[\w-]+\.jpg$/.test(name)) wrong(`paragon musi być plikiem .jpg: ${name}`);
      if (!existsSync(new URL(name, RECEIPTS))) wrong(`brak pliku ../paragony/${name}`);
    }
  }
}

if (process.argv[2] === "--odszyfruj") {
  for (const [path, name] of [[DAYS, "days.js"], [EXPENSES, "wydatki.js"]]) if (existsSync(path)) fail(`${name} już istnieje, nie nadpisuję go.`);
  const { key, plan } = await open(readPassword()).catch(() => fail("Hasło nie pasuje do kopia.json."));
  writeFileSync(DAYS, plan.source);
  if (plan.expensesSource) writeFileSync(EXPENSES, plan.expensesSource);
  mkdirSync(RECEIPTS, { recursive: true });
  for (const [name, locked] of Object.entries(plan.receiptFiles ?? {})) {
    const target = new URL(name, RECEIPTS), source = new URL(`${locked}.bin`, LOCKED);
    if (existsSync(target)) continue;
    if (!existsSync(source)) { console.warn(`Brak paragony/${locked}.bin (${name})`); continue; }
    const bytes = readFileSync(source);
    writeFileSync(target, new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, key, bytes.subarray(12))));
  }
  console.log("Odtworzono days.js, wydatki.js i paragony");
} else {
  const password = readPassword();
  if (password.length < 16) console.warn("Uwaga: hasło ma mniej niż 16 znaków. Plik jest publiczny, więc krótkie hasło da się zgadnąć.");

  const source = readFileSync(DAYS, "utf8");
  const { days, hotels, attractions } = new Function(`${source}\nreturn { days: DAYS, hotels: HOTELS, attractions: ATTRACTIONS };`)();

  const names = new Set(attractions.map(({ name }) => name));
  const unknown = days.flatMap(({ plan }) => plan).filter(({ attraction }) => attraction && !names.has(attraction));
  if (unknown.length) fail(`Plan wskazuje nieznane atrakcje: ${unknown.map(({ attraction }) => attraction).join(", ")}`);

  if (!existsSync(EXPENSES)) fail("Brak wydatki.js. Odtwórz go z kopii (--odszyfruj), bo inaczej wydatki znikną ze strony.");
  const expensesSource = readFileSync(EXPENSES, "utf8");
  const { people, couples, expenses } = new Function(`${expensesSource}\nreturn { people: PEOPLE, couples: COUPLES, expenses: EXPENSES };`)();
  const paired = couples.flat();
  if (paired.some((name) => !people.includes(name)) || new Set(paired).size !== paired.length) fail("COUPLES w wydatki.js: nieznana albo powtórzona osoba");
  checkExpenses(people, expenses);

  // Podwójny przecinek w liście daje pusty wpis, a na nim strona się wywraca (podgląd jawnego days.js tego nie pokazuje).
  JSON.stringify({ days, hotels, attractions, people, expenses }, function (key, value) {
    if (Array.isArray(this) && value == null) fail(`Pusty wpis w liście (podwójny przecinek?), pozycja ${Number(key) + 1}, obok: ${JSON.stringify(this[key - 1] ?? this[Number(key) + 1])}`);
    return value;
  });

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

  // Nazwa pliku zależy od soli i treści: zmienione zdjęcie albo hasło daje nową nazwę, więc telefon nie pokaże starego.
  mkdirSync(LOCKED, { recursive: true });
  const receiptFiles = {};
  for (const name of new Set(expenses.flatMap(({ receipts }) => receipts ?? []))) {
    const bytes = readFileSync(new URL(name, RECEIPTS));
    const locked = receiptFiles[name] = createHash("sha256").update(current.salt).update(bytes).digest("hex").slice(0, 16);
    const target = new URL(`${locked}.bin`, LOCKED);
    if (existsSync(target)) continue;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    writeFileSync(target, Buffer.concat([iv, new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv }, current.key, bytes))]));
  }
  const used = new Set(Object.values(receiptFiles).map((name) => `${name}.bin`));
  for (const name of readdirSync(LOCKED)) if (name.endsWith(".bin") && !used.has(name)) rmSync(new URL(name, LOCKED));
  const content = {
    days, hotels, attractions, people, couples,
    expenses: expenses.map((item) => item.receipts ? { ...item, receipts: item.receipts.map((name) => receiptFiles[name]) } : item),
  };

  await save(PLAN, gzipSync(JSON.stringify(content), { level: 9 }), { gzip: true });
  await save(COPY, new TextEncoder().encode(JSON.stringify({ ...content, source, expensesSource, receiptFiles })));
  console.log(`Zaszyfrowano ${days.length} dni i ${attractions.length} atrakcji i ${expenses.length} wydatków do plan.json`);
}
