# Tajlandia 2027

Planer wyjazdu na telefon: https://kamilmatejuk.github.io/Thailand2027/

- `plan.json`: cała treść, skompresowana i zaszyfrowana hasłem (AES-256-GCM, klucz z PBKDF2)
- `kopia.json`: to samo bez kompresji, razem z całym `days.js`; dla starszych telefonów i do odtworzenia `days.js`
- `days.js`: ta sama treść jawnie, jeden obiekt na dzień; tylko na komputerze, git ją pomija
- `szyfruj.mjs`: zamienia `days.js` na `plan.json` i `kopia.json`, a z kopii odtwarza `days.js`
- `lock.js`: ekran hasła i odszyfrowanie w przeglądarce
- `app.js`, `style.css`: kalendarz, widok dnia i zakładki
- `map.js`: schemat trasy i rozpiska przejazdów, liczone z `days.js`
- `attractions.js`: zakładka Atrakcje z filtrami; wpis planu z polem `attraction` prowadzi do karty
- `sw.js`, `offline.js`: tryb offline; telefon zapisuje stronę i zdjęcia, a nową wersję podmienia w całości
- `foto/`: zdjęcia atrakcji z Wikimedia Commons (640 × 426, `.avif` i zapasowe `.webp`), autorzy i licencje w `foto/AUTORZY.md`; nowe zdjęcie musi mieć nową nazwę, bo telefony pamiętają stare

Zmiana planu: popraw `days.js`, uruchom `node szyfruj.mjs`, zacommituj `plan.json` i `kopia.json`. Hasło leży poza repo, w `../haslo.txt`.
Ceny w `days.js` wpisuj tylko w THB (`200 THB`, `200–220 THB`). Złotówki dolicza strona według kursu `PLN_PER_THB` w `app.js`.

Podgląd: `npx live-server --host=127.0.0.1`. Adres `127.0.0.1` pokazuje jawny `days.js`, a `localhost` wersję z hasłem.

Każdy push lub merge do `main` publikuje stronę przez GitHub Actions.

Repo jest publiczne. Nie commituj `days.js` ani hasła, a numerów rezerwacji i PIN-ów nie wpisuj nawet do planu.
