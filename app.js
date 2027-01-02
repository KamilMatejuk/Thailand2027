const app = document.getElementById("app");
const WEEKDAYS = ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"];
const WEEKDAYS_SHORT = ["nd", "pn", "wt", "śr", "cz", "pt", "sb"];
const MONTHS = { 1: "stycznia", 12: "grudnia" };
const MODES = {
  plane: "Lot", train: "Pociąg", bus: "Autobus", van: "Van", car: "Auto", taxi: "Taxi", boat: "Łódź", transfer: "Przejazd",
};

// Kurs średni NBP z 22.12.2026. Kwoty w złotych są orientacyjne, zmiana kursu to tylko ta liczba.
const PLN_PER_THB = 0.1213;

// „200–220 THB” → „200–220 THB ≈ 24–27 zł”. Dotyczy każdego tekstu na stronie, więc w days.js wystarczy cena w THB.
function withPln(text) {
  return text.replace(/(\d+)(?:–(\d+))? THB/g, (price, ...amounts) => {
    const pln = amounts.slice(0, 2).filter(Boolean).map((amount) => Math.round(amount * PLN_PER_THB));
    return `${price} ≈\u00a0${[...new Set(pln)].join("–")}\u00a0zł`;
  });
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children.filter((child) => child != null).map((child) => typeof child === "string" ? withPln(child) : child));
  return node;
}

// Data liczona z części, żeby strefa czasowa telefonu nie przesuwała dnia.
function info(day) {
  const [year, month, number] = day.date.split("-").map(Number);
  const weekday = new Date(year, month - 1, number).getDay();
  return { number, weekday, month: MONTHS[month] };
}

// Dzisiejsza data w Tajlandii, RRRR-MM-DD.
function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

function range(first, last) {
  const a = info(first), b = info(last);
  if (first === last) return `${a.number} ${a.month}`;
  return a.month === b.month ? `${a.number}–${b.number} ${b.month}` : `${a.number} ${a.month} – ${b.number} ${b.month}`;
}

function card(day) {
  const { number, weekday, month } = info(day);
  const isToday = day.date === today();
  return el("li", {},
    el("a", { class: "card", href: `#${day.date}`, id: `d-${day.date}`, ...(isToday && { "aria-current": "date" }) },
      el("div", { class: "date" },
        el("span", { class: "num" }, String(number)),
        el("span", { "aria-hidden": "true" }, WEEKDAYS_SHORT[weekday]),
        el("span", { class: "sr" }, `${month}, ${WEEKDAYS[weekday]}`)),
      el("div", { class: "body" },
        el("p", { class: "place" }, isToday ? `Dziś · ${day.place}` : day.place),
        el("h3", {}, day.title),
        el("ul", {}, ...day.short.map((text) => el("li", {}, text))))));
}

function calendar() {
  const stages = [];
  for (const day of DAYS) {
    if (stages.at(-1)?.name !== day.stage) stages.push({ name: day.stage, days: [] });
    stages.at(-1).days.push(day);
  }
  document.title = "Tajlandia 2027";
  app.replaceChildren(
    el("header", { class: "top" }, el("h1", {}, "Tajlandia 2027"), el("p", {}, range(DAYS[0], DAYS.at(-1)))),
    ...stages.map((stage) => el("section", {},
      el("h2", { class: "stage" }, stage.name, el("span", {}, range(stage.days[0], stage.days.at(-1)))),
      el("ol", { class: "days" }, ...stage.days.map(card)))));
}

// Przejazdy to wpisy planu z polem mode.
function legs(day) {
  return day.plan.filter((item) => item.mode);
}

function routeName({ title, from, to }) {
  return title ?? `${from} → ${to}`;
}

function step(item) {
  const note = item.url
    ? el("a", { class: "note", href: item.url, target: "_blank", rel: "noopener" }, `${item.note ?? "Śledź na żywo"} ↗`)
    : item.note ? el("p", { class: "note" }, item.note) : null;
  const category = ATTRACTIONS.find(({ name }) => name === item.attraction)?.category;
  const content = [
    el("div", {},
      item.time ? el("p", { class: "time" }, item.time) : null,
      el("p", { class: "what" }, item.mode ? routeName(item) : item.text, item.optional ? el("span", { class: "tag" }, "opcjonalnie") : null),
      note,
      item.ticket ? el("a", { class: "ticket", href: item.ticket, target: "_blank", rel: "noopener" }, "Bilet ↗") : null,
      category ? el("p", { class: "badges" }, badge(category)) : null),
    item.mode ? modeIcon(item.mode, "leg-icon") : null,
  ];
  return el("li", { class: ["step", item.optional && "optional", item.mode && "leg", item.attraction && "linked"].filter(Boolean).join(" ") },
    ...item.attraction
      ? [el("a", { class: "to-attraction", href: attractionLink(item.attraction) }, ...content,
          item.done ? el("span", { class: "done" }, el("span", { "aria-hidden": "true" }, "✓"), el("span", { class: "sr" }, "zrobione")) : null,
          el("span", { class: "chevron", "aria-hidden": "true" }, "›"))]
      : content);
}

function link({ text, note, url }) {
  return el("li", {}, el("a", { href: url, target: "_blank", rel: "noopener" },
    el("span", {}, `${text} ↗`), note ? el("span", { class: "note" }, note) : null));
}

function arrow(day, label, sign) {
  if (!day) return el("span");
  const { number, month } = info(day);
  return el("a", { href: `#${day.date}`, class: "arrow", "aria-label": `${label}: ${number} ${month}` }, sign);
}

function details(index, notice) {
  const day = DAYS[index];
  const { number, weekday, month } = info(day);
  document.title = `${number} ${month}: ${day.title}`;
  app.replaceChildren(
    el("nav", { class: "daybar", "data-wd": weekday, "aria-label": "Sąsiednie dni" },
      arrow(DAYS[index - 1], "Poprzedni dzień", "‹"),
      el("p", {}, `${number} ${month}, ${WEEKDAYS[weekday]}`),
      arrow(DAYS[index + 1], "Następny dzień", "›")),
    el("header", { class: "hero", "data-wd": weekday }, el("h1", {}, day.title), el("p", {}, day.place)),
    notice ? el("p", { class: "notice" }, notice) : "",
    el("section", { class: "block" }, el("h2", {}, "Plan dnia"), el("ol", { class: "plan" }, ...day.plan.map(step))),
    day.todo ? el("section", { class: "block todo" }, el("h2", {}, "Do ustalenia"), el("ul", {}, ...day.todo.map((text) => el("li", {}, text)))) : "",
    day.links ? el("section", { class: "block" }, el("h2", {}, "Linki"), el("ul", { class: "plan links" }, ...day.links.map(link))) : "");
}

// Dzisiejszy dzień, a poza terminem wyjazdu pierwszy albo ostatni.
function todayView() {
  const now = today();
  const index = DAYS.findIndex((day) => day.date === now);
  if (index >= 0) return details(index);
  if (now > DAYS.at(-1).date) return details(DAYS.length - 1, "Wyjazd już za nami. To ostatni dzień planu.");
  const left = Math.round((Date.parse(DAYS[0].date) - Date.parse(now)) / 864e5);
  details(0, `${left === 1 ? "Wyjazd jutro!" : `Do wyjazdu zostało ${left} dni.`} To pierwszy dzień planu.`);
}

let lastDay = null;
let shownOn = null;

function route() {
  shownOn = today();
  const hash = location.hash.slice(1);
  const index = DAYS.findIndex((day) => day.date === hash);
  let tab = "mapa";
  let target = null;
  if (hash === "kalendarz") {
    tab = "kalendarz";
    calendar();
    // Powrót do ostatnio oglądanego dnia, a w trakcie wyjazdu start od dzisiaj.
    target = document.getElementById(`d-${lastDay ?? today()}`);
  } else if (hash.startsWith("atrakcje")) {
    tab = "atrakcje";
    target = attractionsView(decodeURIComponent(hash.slice("atrakcje/".length)));
  } else if (hash === "wydatki") {
    tab = "wydatki";
    expensesView();
  } else if (hash === "dzis") {
    tab = "dzis";
    todayView();
  } else if (index >= 0) {
    // Widok dnia należy do zakładki Dziś, niezależnie skąd się do niego weszło.
    tab = "dzis";
    details(index);
    lastDay = hash;
  } else {
    mapView();
  }
  for (const link of document.querySelectorAll(".tabs a")) {
    if (link.dataset.tab === tab) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (target) target.scrollIntoView({ block: tab === "atrakcje" ? "start" : "center" });
  else scrollTo(0, 0);
  app.focus({ preventScroll: true });
}

function start() {
  document.body.classList.remove("locked");
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  addEventListener("hashchange", route);
  // Karta otwarta od wczoraj: po powrocie do niej pokaż nowy dzień.
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && shownOn !== today()) route();
  });
  // Ponowne dotknięcie aktywnej zakładki nie zmienia adresu, więc odświeżamy sami.
  document.querySelector(".tabs").addEventListener("click", (event) => {
    if (event.target.closest("a")?.hash === location.hash) route();
  });
  route();
  goOffline().catch(() => null); // bez zasięgu albo w trybie prywatnym strona działa dalej, tylko nic nie zapisuje
}

loadPlan().then(start, () => {
  app.replaceChildren(el("p", { class: "notice" }, "Nie udało się wczytać planu. Sprawdź internet i odśwież stronę."));
});
