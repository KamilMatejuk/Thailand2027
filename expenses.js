// Zakładka Wydatki. Dane to PEOPLE i EXPENSES z wydatki.js, zdjęcia paragonów leżą zaszyfrowane w paragony/.
// Liczymy w satangach (1/100 THB), żeby podziały sumowały się co do grosza.
const satang = (amount) => Math.round(amount * 100);
const baht = (value) => {
  const rounded = Math.round(value / 100);
  return `${rounded < 0 ? "−" : ""}${Math.abs(rounded)}`;
};

// Kto ile: { osoba: kwota } wprost albo lista osób, które dzielą kwotę po równo.
function split(amount, who) {
  if (!Array.isArray(who)) return Object.entries(who).map(([name, part]) => [name, satang(part)]);
  const total = satang(amount), base = Math.floor(total / who.length), rest = total - base * who.length;
  return who.map((name, i) => [name, base + (i < rest ? 1 : 0)]);
}
const payers = ({ amount, paid }) => split(amount, typeof paid === "string" ? [paid] : paid);
const shares = (item) => split(item.amount, item.for ?? PEOPLE);

// Para z COUPLES to jeden wiersz i jedno saldo, reszta osób osobno.
function units() {
  return PEOPLE.filter((name) => !COUPLES.some((couple) => couple.indexOf(name) > 0))
    .map((name) => COUPLES.find((couple) => couple[0] === name) ?? [name]);
}

// paid: ile ktoś wyłożył, cost: ile przypada na niego, balance: ile ma odzyskać (plus) albo oddać (minus).
function summary() {
  const rows = units().map((names) => ({ names, name: names.join(" i "), paid: 0, cost: 0, balance: 0 }));
  const people = new Map(rows.flatMap((row) => row.names.map((name) => [name, row])));
  let total = 0;
  for (const item of EXPENSES) {
    if (item.to) { // zwrot między osobami, nie wydatek
      people.get(item.from).balance += satang(item.amount);
      people.get(item.to).balance -= satang(item.amount);
      continue;
    }
    total += satang(item.amount);
    for (const [name, part] of payers(item)) { people.get(name).paid += part; people.get(name).balance += part; }
    for (const [name, part] of shares(item)) { people.get(name).cost += part; people.get(name).balance -= part; }
  }
  return { total, people: rows };
}

// Kto komu ile: największy dług spłaca największą należność, więc przelewów jest mało. Reszty poniżej 1 THB pomijamy.
function transfers(people) {
  const left = people.map(({ name, balance }) => ({ name, balance }));
  const result = [];
  for (;;) {
    left.sort((a, b) => b.balance - a.balance);
    const to = left[0], from = left.at(-1);
    const amount = Math.min(to.balance, -from.balance);
    if (amount < 100) return result;
    to.balance -= amount;
    from.balance += amount;
    result.push({ from: from.name, to: to.name, amount });
  }
}

// Paragon pobieramy i odszyfrowujemy dopiero, gdy wjeżdża na ekran.
const receiptUrls = new Map();
function receiptUrl(name) {
  if (!receiptUrls.has(name)) {
    const loading = (async () => {
      const response = await fetch(`paragony/${name}.bin`);
      if (!response.ok) throw new Error(`${name}: ${response.status}`);
      return URL.createObjectURL(new Blob([await decryptBytes(PLAN_KEY, new Uint8Array(await response.arrayBuffer()))], { type: "image/jpeg" }));
    })();
    loading.catch(() => receiptUrls.delete(name)); // bez zasięgu: spróbuje przy następnym wejściu
    receiptUrls.set(name, loading);
  }
  return receiptUrls.get(name);
}

function openReceipt(url, alt) {
  const dialog = el("dialog", { class: "receipt-view", "aria-label": alt }, el("img", { src: url, alt }), el("button", { type: "button" }, "Zamknij"));
  dialog.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => dialog.remove());
  addEventListener("hashchange", () => dialog.close(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
}

function receipt(name, alt) {
  if (!window.PLAN_KEY) return el("p", { class: "note" }, "Paragon widać tylko w wersji zaszyfrowanej (localhost)");
  const button = el("button", { class: "receipt", type: "button", "aria-label": alt }, "Paragon");
  new IntersectionObserver(async (entries, observer) => {
    if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
    observer.disconnect();
    try {
      const url = await receiptUrl(name);
      button.replaceChildren(el("img", { src: url, alt: "" }));
      button.addEventListener("click", () => openReceipt(url, alt));
    } catch {
      button.textContent = "Brak zdjęcia. Sprawdź internet.";
    }
  }, { rootMargin: "200px" }).observe(button);
  return button;
}

// „Ania i Kamil 333, Iza 167”: pary z COUPLES razem. Gdy jest tylko jedna pozycja, sama nazwa, bo kwota jest w nagłówku.
function named(parts) {
  const rows = units().map((names) => ({
    name: names.join(" i "),
    sum: parts.filter(([name]) => names.includes(name)).reduce((sum, [, part]) => sum + part, 0),
  })).filter(({ sum }) => sum);
  return rows.length === 1 ? rows[0].name : rows.map(({ name, sum }) => `${name} ${baht(sum)}`).join(", ");
}
const unitName = (name) => units().find((names) => names.includes(name)).join(" i ");

function expense(item) {
  return el("li", { class: "expense" },
    el("div", { class: "head" },
      el("h3", {}, item.to ? `Zwrot: ${unitName(item.from)} → ${unitName(item.to)}` : item.what),
      el("p", { class: "amount" }, `${baht(satang(item.amount))} THB`)),
    item.to ? null : el("p", { class: "note" }, `Kto zapłacił: ${named(payers(item))}`),
    item.to ? null : el("p", { class: "note" }, `Czyj koszt: ${named(shares(item))}`),
    item.original ? el("p", { class: "note" }, `Na rachunku: ${item.original}`) : null,
    item.note ? el("p", { class: "note" }, item.note) : null,
    item.receipts ? el("div", { class: "receipts" }, ...item.receipts.map((name, i) =>
      receipt(name, `Paragon${item.receipts.length > 1 ? ` ${i + 1}` : ""}: ${item.what ?? "zwrot"}`))) : null);
}

function expensesView() {
  document.title = "Wydatki";
  const { total, people } = summary();
  const debts = transfers(people);
  // Najnowsze dni na górze, a w obrębie dnia ostatnio dopisane.
  const byDate = new Map();
  for (const item of [...EXPENSES].reverse()) byDate.set(item.date, [...byDate.get(item.date) ?? [], item]);
  const dates = [...byDate.keys()].sort().reverse();
  app.replaceChildren(
    el("header", { class: "top" }, el("h1", {}, "Wydatki"), el("p", {}, "Wspólne koszty na wyjeździe")),
    el("section", { class: "block" },
      el("div", { class: "total" }, el("h2", {}, "Razem"), el("p", {}, `${baht(total)} THB`))),
    el("section", { class: "block" }, el("h2", {}, "Kto ile wydał"),
      el("table", { class: "people" },
        el("thead", {}, el("tr", {}, ...["THB", "Zapłacone", "Koszt", "Saldo"].map((text) => el("th", { scope: "col" }, text)))),
        el("tbody", {}, ...people.map(({ name, paid, cost, balance }) => el("tr", {},
          el("th", { scope: "row" }, name), el("td", {}, baht(paid)), el("td", {}, baht(cost)),
          el("td", { class: "balance" }, `${Math.round(balance / 100) > 0 ? "+" : ""}${baht(balance)}`))))),
      el("p", { class: "note hint" }, "Koszt to udział w wydatkach. Saldo na plusie jest do odzyskania, na minusie do oddania.")),
    el("section", { class: "block" }, el("h2", {}, "Kto komu oddaje"),
      debts.length
        ? el("ul", { class: "plan debts" }, ...debts.map(({ from, to, amount }) => el("li", {}, el("span", {}, `${from} → ${to}`), el("strong", {}, `${baht(amount)} THB`))))
        : el("p", { class: "note" }, "Nikt nikomu nic nie jest winien.")),
    el("section", { class: "block" }, el("h2", {}, "Lista wydatków"),
      ...dates.length
        ? dates.flatMap((date) => {
            const { number, month, weekday } = info({ date });
            return [el("h3", { class: "expense-day" }, `${number} ${month}, ${WEEKDAYS[weekday]}`), el("ul", { class: "plan" }, ...byDate.get(date).map(expense))];
          })
        : [el("p", { class: "note" }, "Nie ma jeszcze żadnych wydatków.")]));
}
