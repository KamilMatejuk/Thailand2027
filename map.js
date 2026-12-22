// Zakładka Mapa: schemat trasy i rozpiska, liczone z pól sleep i plan w days.js.

// Kontur Tajlandii: Natural Earth 1:50m (domena publiczna), uproszczony do współrzędnych z project().
const OUTLINE = "M215 268L215 271L213 270L214 267ZM210 258L210 259L206 259L205 253ZM92 381L92 383L89 385L88 380L90 373L91 375L93 375ZM143 9L143 11L145 8L148 6L154 13L155 15L151 25L151 29L154 31L157 33L161 33L167 30L174 32L174 38L177 49L173 59L170 65L172 69L172 74L165 90L167 92L171 94L173 93L180 86L188 81L191 77L196 76L200 72L211 78L214 79L215 80L215 83L217 83L221 80L228 77L231 71L234 70L234 67L235 66L241 65L250 69L254 68L268 87L277 94L280 99L278 111L278 119L280 124L284 128L286 133L297 138L296 140L297 143L303 147L304 148L303 153L300 157L299 160L301 170L299 182L295 185L290 188L287 191L285 190L284 187L279 185L268 187L263 186L255 187L244 185L232 188L228 190L224 194L219 203L213 208L213 210L207 212L207 219L211 228L212 238L219 245L218 250L219 255L225 267L221 261L220 258L215 252L213 255L207 250L205 246L204 248L198 242L193 239L189 237L181 239L171 238L167 239L165 238L164 237L167 215L158 212L157 211L155 213L146 213L139 217L139 221L142 227L138 237L139 247L139 253L134 260L133 266L128 274L124 291L118 301L117 306L115 308L115 313L114 326L118 336L117 340L121 342L131 339L134 339L136 345L139 360L143 365L144 363L147 370L152 395L155 401L152 400L150 392L147 391L148 387L146 385L144 386L144 390L151 402L156 403L162 408L169 412L177 411L183 412L186 415L192 424L200 431L199 435L196 439L194 443L191 445L188 445L184 441L176 444L174 448L171 449L168 445L168 443L170 439L170 431L164 431L161 424L160 424L157 425L149 422L147 418L144 418L142 425L135 416L130 412L131 405L127 403L126 401L127 397L122 398L120 397L117 389L115 386L112 386L111 385L111 381L104 376L101 370L97 368L95 368L93 373L91 372L89 371L87 365L88 355L90 349L91 339L95 331L102 307L103 298L115 285L124 270L126 267L128 265L123 252L122 242L116 236L115 229L113 227L113 225L115 221L114 206L108 197L97 187L88 174L86 169L86 162L94 157L97 157L98 136L104 133L106 127L105 125L101 129L100 128L94 116L93 109L72 84L73 80L70 69L67 69L64 67L62 62L66 63L73 60L72 50L75 44L75 34L80 28L81 26L84 25L87 27L91 27L107 25L109 22L110 17L112 15L115 15L120 16L124 14L123 7L131 8L136 5ZM141 327L140 327L138 324L140 324ZM141 330L140 334L138 335L137 331ZM129 422L127 420L129 417L130 421ZM112 390L113 394L111 392L111 389Z";
const PLACES = {
  "Bangkok": [13.76, 100.5], "Chiang Mai": [18.79, 98.98], "Chiang Rai": [19.91, 99.83],
  "Khao Sok": [8.97, 98.8], "Krabi": [8.04, 98.87], "Phuket": [8.11, 98.31],
};

function project([lat, lon]) {
  return [(lon - 97.3) * Math.cos(13 * Math.PI / 180) * 30 + 60, (20.6 - lat) * 30].map(Math.round);
}

function svg(tag, attrs, ...children) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

// Noclegi i przejazdy między nimi. Przejazdy bez zmiany noclegu (wycieczki) są tylko w widoku dnia.
function itinerary() {
  const items = [];
  let stay = null;
  for (const day of DAYS) {
    if (stay && day.sleep === stay.place) {
      stay.last = day;
      continue;
    }
    if (stay) stay.last = day;
    stay = null;
    items.push(...legs(day).map((item) => ({ move: { day, item } })));
    if (day.sleep) {
      stay = { place: day.sleep, first: day, last: day };
      items.push({ stay });
    }
  }
  return items;
}

// Krótki zakres na mapę, np. 9–10.I albo 31.XII–5.I.
function shortDate({ date }) {
  const [, month, number] = date.split("-").map(Number);
  return { number, month: { 1: "I", 12: "XII" }[month] };
}

function shortRange(first, last) {
  const a = shortDate(first), b = shortDate(last);
  return a.month === b.month ? `${a.number}–${b.number}.${b.month}` : `${a.number}.${a.month}–${b.number}.${b.month}`;
}

// Lot do Tajlandii albo z powrotem: linia wychodząca poza lewą krawędź ekranu.
function drawAbroad(day, { from, to }) {
  const arrival = Boolean(PLACES[to]);
  const [x, y] = project(PLACES[arrival ? to : from]);
  // Łuk od miasta do lewej krawędzi mapy (x = 42), dalej prawie poziomo poza ekran.
  const run = x - 42;
  const edge = y - run * 0.42;
  const { number, month } = shortDate(day);
  return [
    svg("path", { d: `M${x} ${y}Q${x - run * 0.45} ${y - run * 0.38} 42 ${edge}L-258 ${edge - 22}`, class: "route plane abroad" }),
    ...[arrival ? "przylot" : "wylot", `${number}.${month}`].map((text, i) =>
      svg("text", { x: 46, y: edge - 18 + i * 11, class: "dates" }, text)),
  ];
}

function drawMap(stays) {
  const routes = new Map();
  for (const { from, to, mode } of DAYS.flatMap((day) => legs(day))) {
    if (PLACES[from] && PLACES[to]) routes.set([from, to].sort().join(), { from, to, mode });
  }
  const lines = [...routes.values()].map(({ from, to, mode }) => {
    const [x1, y1] = project(PLACES[from]), [x2, y2] = project(PLACES[to]);
    // Lot rysujemy łukiem, żeby nie nachodził na trasę lądową.
    const d = mode === "plane" ? `M${x1} ${y1}Q${Math.min(x1, x2) - 40} ${(y1 + y2) / 2} ${x2} ${y2}` : `M${x1} ${y1}L${x2} ${y2}`;
    return svg("path", { d, class: `route ${mode}` });
  });
  const abroad = DAYS.flatMap((day) => legs(day)
    .filter(({ mode, from, to }) => mode === "plane" && Boolean(PLACES[from]) !== Boolean(PLACES[to]))
    .flatMap((item) => drawAbroad(day, item)));
  const points = Object.entries(PLACES).map(([name, position]) => {
    const [x, y] = project(position);
    // Od pierwszego do ostatniego pobytu: na jednonocne wypady nie oddajemy noclegu.
    const here = stays.filter((stay) => stay.place === name);
    const label = name === "Phuket" ? { x: x + 2, y: y + 15, "text-anchor": "end" } : { x: x + 10, y: y + 4 };
    return svg("g", {}, svg("circle", { cx: x, cy: y, r: here.length ? 6 : 4 }), svg("text", label, name),
      here.length ? svg("text", { x: x + 10, y: y + 15, class: "dates" }, shortRange(here[0].first, here.at(-1).last)) : "");
  });
  return svg("svg", { class: "map", viewBox: "42 -4 280 460", role: "img", "aria-label": "Schemat trasy po Tajlandii, szczegóły w rozpisce poniżej" },
    svg("path", { d: OUTLINE, class: "land" }), ...lines, ...abroad, ...points);
}

const WHEELS = "M9 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm10 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0z";
const CAR = `M5 17H3v-4.5l2.5-1L8 7h7.5l3.5 4.5 2 1V17h-2M9 17h6M5.5 11.5H19${WHEELS}`;
const ICONS = {
  plane: "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z",
  train: "M8 3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM5 10.5h14M12 3v7.5M8.5 13.8h.01M15.5 13.8h.01M8 17l-2.5 4M16 17l2.5 4",
  bus: `M5 17H2.5V7a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v10H19M9 17h6M2.5 11h19M9 5v6M15 5v6${WHEELS}`,
  van: `M5 17H2.5V7.5A1.5 1.5 0 0 1 4 6h10.5l4.5 5.5 2.5 1V17H19M9 17h6M2.5 11.5H19M9.5 6v5.5${WHEELS}`,
  car: CAR,
  taxi: `${CAR}M10 7V4h3.5v3`,
  boat: "M3 15h18l-2.5 5h-13zM12 15V3.5l6 8.5h-6",
  transfer: "M12 4v16M6.5 14.5 12 20l5.5-5.5",
};

function modeIcon(mode, cls = "mode") {
  return svg("svg", { class: cls, viewBox: "0 0 24 24", role: "img", "aria-label": MODES[mode] },
    svg("path", { d: ICONS[mode] ?? ICONS.transfer, ...(mode === "plane" && { transform: "rotate(90 12 12)" }) }));
}

function legLink({ day, item }) {
  const { number, month } = info(day);
  // Lot prowadzi do śledzenia na żywo, pozostałe przejazdy do widoku dnia.
  const target = item.url ? { href: item.url, target: "_blank", rel: "noopener" } : { href: `#${day.date}` };
  return el("a", target,
    el("p", { class: "time" }, [`${number} ${month}`, item.time].filter(Boolean).join(" · ")),
    el("p", { class: "what" }, routeName(item)),
    item.note ? el("p", { class: "note" }, item.url ? `${item.note} ↗` : item.note) : null);
}

function iconLink(href, label, d) {
  return el("a", { class: "icon-link", href, target: "_blank", rel: "noopener", "aria-label": label },
    svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, svg("path", { d })));
}

function stayHead({ place, first, last }) {
  const hotel = HOTELS[place];
  const mapUrl = hotel && (hotel.mapUrl
    ?? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hotel.mapQuery ?? `${hotel.name}, ${hotel.address}, ${place}`)}`);
  return el("header", { class: "stay-head" },
    el("div", {}, el("h2", {}, place), el("p", {}, range(first, last))),
    hotel ? el("div", { class: "stay-links" },
      iconLink(mapUrl, `${hotel.name} w Google Maps`,
        "M12 21.5s7-6.4 7-11.8a7 7 0 1 0-14 0c0 5.4 7 11.8 7 11.8zM14.5 9.7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z"),
      iconLink(hotel.booking, `${hotel.name}: oferta`,
        "M3 5v14M3 16h18v3M21 16v-3a3 3 0 0 0-3-3h-7v6M8.5 11.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0z")) : null,
    el("div", { class: "hotel" },
      hotel ? el("p", {}, hotel.name) : null,
      el("p", { class: "address" }, hotel ? hotel.address : "Nocleg do uzupełnienia")));
}

function mapView() {
  const items = itinerary();
  document.title = "Mapa: Tajlandia 2027";
  app.replaceChildren(
    el("header", { class: "top" }, el("h1", {}, "Trasa")),
    el("div", { class: "map-box" },
      drawMap(items.flatMap((entry) => entry.stay ?? [])),
      el("p", { class: "legend", "aria-hidden": "true" }, el("span", { class: "air" }, "samolot"), el("span", {}, "lądem"))),
    el("ol", { class: "route-list" }, ...items.map(({ move, stay }) => move
      ? el("li", { class: "move" }, modeIcon(move.item.mode), legLink(move))
      : el("li", { class: "stay" }, stayHead(stay)))));
}
