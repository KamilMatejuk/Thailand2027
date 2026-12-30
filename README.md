# Tajlandia 2027

Planer wyjazdu na telefon: https://kamilmatejuk.github.io/Thailand2027/

- `plan.json`: cała treść, skompresowana i zaszyfrowana hasłem (AES-256-GCM, klucz z PBKDF2)
- `kopia.json`: to samo bez kompresji, razem z całym `days.js`; dla starszych telefonów i do odtworzenia `days.js`
- `days.js`: ta sama treść jawnie, jeden obiekt na dzień; tylko na komputerze, git ją pomija
- `wydatki.js`: wspólne wydatki, jawnie; tak samo tylko na komputerze, trafia do tych samych zaszyfrowanych plików
- `paragony/`: zdjęcia paragonów, każde zaszyfrowane osobno tym samym hasłem; oryginały leżą poza repo, w `../paragony/`
- `szyfruj.mjs`: zamienia `days.js`, `wydatki.js` i paragony na wersje zaszyfrowane, a z nich odtwarza oryginały
- `lock.js`: ekran hasła i odszyfrowanie w przeglądarce
- `app.js`, `style.css`: kalendarz, widok dnia i zakładki
- `map.js`: schemat trasy i rozpiska przejazdów, liczone z `days.js`
- `attractions.js`: zakładka Atrakcje z filtrami; wpis planu z polem `attraction` prowadzi do karty, a pole `more` daje okienko z historią i ciekawostkami
- `expenses.js`: zakładka Wydatki: suma, kto ile wydał, kto komu oddaje i lista z paragonami
- `sw.js`, `offline.js`: tryb offline; telefon zapisuje stronę i zdjęcia, a nową wersję podmienia w całości
- `foto/`: zdjęcia atrakcji z Wikimedia Commons (640 × 426, `.avif` i zapasowe `.webp`), autorzy i licencje w `foto/AUTORZY.md`; nowe zdjęcie musi mieć nową nazwę, bo telefony pamiętają stare

Zmiana planu lub wydatków: popraw `days.js` albo `wydatki.js`, uruchom `node szyfruj.mjs`, zacommituj `plan.json`, `kopia.json` i `paragony/`. Hasło leży poza repo, w `../haslo.txt`.
Ceny w `days.js` wpisuj tylko w THB (`200 THB`, `200–220 THB`). Złotówki dolicza strona według kursu `PLN_PER_THB` w `app.js`.

Podgląd: `npx live-server --host=127.0.0.1`. Adres `127.0.0.1` pokazuje jawny `days.js`, a `localhost` wersję z hasłem.

Każdy push lub merge do `main` publikuje stronę przez GitHub Actions.

Repo jest publiczne. Nie commituj `days.js`, `wydatki.js`, jawnych paragonów ani hasła, a numerów rezerwacji i PIN-ów nie wpisuj nawet do planu.
