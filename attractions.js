// Zakładka Atrakcje. Lista to ATTRACTIONS z days.js, zdjęcia leżą w foto/.
// Wybrane filtry zostają w pamięci, żeby po powrocie z widoku dnia lista wyglądała tak samo.
const filters = { planned: false, region: "", category: "", sort: "best" };
const SORTS = {
  best: ["Od najlepszych", (a, b) => (b.score ?? -9) - (a.score ?? -9)],
  worst: ["Od najgorszych", (a, b) => (a.score ?? 9) - (b.score ?? 9)],
  name: ["Alfabetycznie", (a, b) => a.name.localeCompare(b.name, "pl")],
};

const scoreText = (score) => score == null ? "Brak oceny" : `${score > 0 ? "+" : score < 0 ? "−" : ""}${Math.abs(score).toFixed(1).replace(".", ",")}`;

// [tło, tekst]. Kategorie mają kolory z arkusza, regiony własne, ciemniejsze.
const COLORS = {
  "Świątynie i zabytki": ["#ffc8aa", "#753800"],
  "Miasta i kultura": ["#bfe1f6", "#0a53a8"],
  "Targi i jedzenie": ["#ffcfc9", "#b10202"],
  "Przyroda": ["#d4edbc", "#11734b"],
  "Plaże": ["#ffe5a0", "#473821"],
  "Aktywności": ["#e6cff2", "#5a3286"],
  "Bangkok": ["#0a53a8", "#fff"],
  "Okolice Bangkoku": ["#215a6c", "#fff"],
  "Khao Sok": ["#11734b", "#fff"],
  "Okolice Chiang Mai i Chiang Rai": ["#753800", "#fff"],
  "Chiang Mai i Chiang Rai": ["#5a3286", "#fff"],
  "Krabi i wyspy": ["#a61c4b", "#fff"],
  "Reszta Tajlandii": ["#4a4a55", "#fff"],
};

function badge(text) {
  const [background, color] = COLORS[text] ?? ["var(--line)", "var(--text)"];
  return el("span", { class: "badge", style: `background: ${background}; color: ${color}` }, text);
}

const attractionLink = (name) => `#atrakcje/${encodeURIComponent(name)}`;

// Ocena grupy. Jeśli są głosy, pokazuje je po najechaniu myszką albo po dotknięciu.
function score({ score, votes }) {
  const text = [el("span", { class: "sr" }, "Ocena grupy: "), score == null ? "–" : scoreText(score)];
  if (!votes) return el("p", { class: "score" }, ...text);
  return el("div", { class: "score-box" },
    el("button", { class: "score", type: "button", "aria-expanded": "false" }, ...text),
    el("dl", { class: "votes" }, ...Object.entries(votes).map(([name, vote]) =>
      el("div", vote ? {} : { class: "no-vote" }, el("dt", {}, name), el("dd", {}, vote ?? "brak głosu")))));
}

// Dotknięcie oceny otwiera lub zamyka głosy, a dotknięcie czegokolwiek innego je zamyka.
function toggleVotes(clicked) {
  for (const button of document.querySelectorAll("button.score")) {
    button.setAttribute("aria-expanded", String(button === clicked && button.getAttribute("aria-expanded") === "false"));
  }
}
document.addEventListener("click", ({ target }) => {
  if (!target.closest(".votes")) toggleVotes(target.closest("button.score"));
});
document.addEventListener("keydown", ({ key }) => { if (key === "Escape") toggleVotes(null); });

// Okienko z historią i ciekawostkami, dane z pola more. Zamyka je przycisk, Escape albo dotknięcie tła.
function openStory({ name, more }) {
  const list = (title, items) => [el("h3", {}, title), el("ul", {}, ...items.map((text) => el("li", {}, text)))];
  const close = el("button", { type: "button" }, "Zamknij");
  const dialog = el("dialog", { class: "story", "aria-label": `${name}: historia i ciekawostki` },
    el("div", { class: "story-text", tabindex: "0" },
      el("h2", {}, name),
      el("h3", {}, "Historia"), el("p", {}, more.history),
      ...list("Najważniejsze", more.facts),
      ...list("Nieoczywiste ciekawostki", more.trivia)),
    close);
  const leave = () => dialog.close();
  close.addEventListener("click", leave);
  dialog.addEventListener("click", ({ target }) => { if (target === dialog) leave(); });
  addEventListener("hashchange", leave);
  dialog.addEventListener("close", () => { removeEventListener("hashchange", leave); dialog.remove(); });
  document.body.append(dialog);
  dialog.showModal();
}

function storyButton(item) {
  const button = el("button", { class: "story-open", type: "button", "aria-haspopup": "dialog" }, "Historia i ciekawostki");
  button.addEventListener("click", () => openStory(item));
  return button;
}

function attraction(item) {
  const { photo } = item;
  return el("li", { class: "attraction", "data-name": item.name },
    el("figure", {},
      photo
        ? el("picture", {},
            el("source", { srcset: `foto/${photo.file}.avif`, type: "image/avif" }),
            el("img", { src: `foto/${photo.file}.webp`, alt: item.name, width: 640, height: 426, loading: "lazy", decoding: "async" }))
        : el("p", { class: "no-photo" }, "Brak zdjęcia"),
      photo ? el("figcaption", {}, el("a", { href: photo.page, target: "_blank", rel: "noopener" }, `Fot. ${photo.author}, ${photo.license}${photo.note ? ` (${photo.note})` : ""}`)) : null),
    el("div", { class: "text" },
      el("div", { class: "head" },
        el("h2", {}, item.name),
        score(item)),
      el("p", { class: "badges" }, badge(item.category), badge(item.region)),
      el("p", {}, item.text),
      item.days ? el("p", { class: "planned" }, "W planie: ", ...item.days.flatMap((date, i) => {
        const { number, month } = info({ date });
        return [i ? ", " : "", el("a", { href: `#${date}` }, `${number} ${month}`)];
      })) : null,
      item.more ? storyButton(item) : null));
}

function select(label, key, options, update) {
  const node = el("select", { "aria-label": label }, ...options.map(([value, text]) => el("option", { value }, text)));
  node.value = filters[key];
  node.addEventListener("change", () => { filters[key] = node.value; update(); });
  return node;
}

// name: atrakcja otwarta z widoku dnia. Zwraca jej kartę, żeby do niej przewinąć.
function attractionsView(name) {
  if (name) Object.assign(filters, { planned: false, region: "", category: "" });
  document.title = "Atrakcje";
  const list = el("ul", { class: "attractions" });
  const count = el("p", { class: "count", role: "status" });
  const update = () => {
    const items = ATTRACTIONS
      .filter((item) => (!filters.planned || item.days)
        && (!filters.region || item.region === filters.region)
        && (!filters.category || item.category === filters.category))
      .sort(SORTS[filters.sort][1]);
    count.textContent = items.length ? `Pokazuję ${items.length} z ${ATTRACTIONS.length}` : "Nic nie pasuje do tych filtrów";
    list.replaceChildren(...items.map(attraction));
  };
  const values = (key) => [...new Set(ATTRACTIONS.map((item) => item[key]))].map((value) => [value, value]);
  const planned = el("input", { type: "checkbox" });
  planned.checked = filters.planned;
  planned.addEventListener("change", () => { filters.planned = planned.checked; update(); });
  app.replaceChildren(
    el("header", { class: "top" }, el("h1", {}, "Atrakcje"), el("p", {}, "Oceny grupy od −2 do +2")),
    el("div", { class: "filters" },
      select("Lokalizacja", "region", [["", "Wszędzie"], ...values("region")], update),
      select("Kategoria", "category", [["", "Wszystko"], ...values("category")], update),
      select("Sortowanie", "sort", Object.entries(SORTS).map(([key, [text]]) => [key, text]), update),
      el("label", {}, planned, "Tylko z planu")),
    count, list);
  update();
  const opened = name ? [...list.children].find((card) => card.dataset.name === name) : null;
  opened?.classList.add("opened");
  return opened;
}
