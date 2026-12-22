# Tajlandia 2027

Planer wyjazdu na telefon: https://kamilmatejuk.github.io/Thailand2027/

- `plan.json`: cała treść, zaszyfrowana hasłem (AES-256-GCM, klucz z PBKDF2)
- `days.js`: ta sama treść jawnie, jeden obiekt na dzień; tylko na komputerze, git ją pomija
- `szyfruj.mjs`: zamienia `days.js` na `plan.json` i z powrotem
- `lock.js`: ekran hasła i odszyfrowanie w przeglądarce
- `app.js`, `style.css`: kalendarz, widok dnia i zakładki
- `map.js`: schemat trasy i rozpiska przejazdów, liczone z `days.js`
- `attractions.js`: zakładka Atrakcje z filtrami; wpis planu z polem `attraction` prowadzi do karty
- `foto/`: zdjęcia atrakcji z Wikimedia Commons, autorzy i licencje w `foto/AUTORZY.md`

Zmiana planu: popraw `days.js`, uruchom `node szyfruj.mjs`, zacommituj `plan.json`. Hasło leży poza repo, w `../haslo.txt`.

Podgląd: `npx live-server --host=127.0.0.1`. Adres `127.0.0.1` pokazuje jawny `days.js`, a `localhost` wersję z hasłem.

Każdy push lub merge do `main` publikuje stronę przez GitHub Actions.

Repo jest publiczne. Nie commituj `days.js` ani hasła, a numerów rezerwacji i PIN-ów nie wpisuj nawet do planu.
