# Resultatanalys

Ett webbverktyg som visar var marginalen försvinner i en resultaträkning.

- **Resultaträkning:** marginalen steg för steg, med nedbrytning till kund, produkt, region, konto och verifikat.
- **Vad ändrades?** Skillnaden mot en annan period uppdelad i volym, mix, pris och kostnad.
- **Räkna på åtgärder:** ändra pris, volym och kostnader, och se effekten på hela bolaget.
- **Fördela kostnader:** välj nyckel per konto och se vilka kunder som byter tecken.
- **Data:** läser Excel (.xlsx), CSV och SIE 4.

Filer läses i webbläsaren. Den byggda sidan blockerar alla nätanrop, och siffrorna sparas bara om användaren själv sparar en arbetsfil. Exempelbolaget är påhittat. Lägg aldrig riktiga bolagsuppgifter i det här repot.

## Kom igång

```
npm install
npm run check   # typkontroll, tester, bygge och klicktest
```

Klicktestet kräver Playwright med Chromium. Öppna sedan `dist/index.html`.

## Struktur

| Mapp | Innehåll |
|---|---|
| `src/core` | Beräkningar och filinläsning. Rena funktioner, aldrig kod som rör sidan. |
| `src/app` | Datalager med ångra och migreringar, språk, format, uppdatering av sidan, händelser. |
| `src/views` | En fil per vy. Varje vy är en funktion som returnerar HTML. |
| `test` | Enhetstester och ett klicktest i riktig webbläsare. |

## Regler

- Belopp är heltal i ören. Avrundning sker bara i `format.js`.
- All text som visas går genom `esc()`, och alla fasta texter genom `t()` med nyckel i både `sv.js` och `en.js`.
- Färger används bara via variablerna överst i `style.css`.
- Ändras det sparade formatet: höj `VERSION` i `store.js` och lägg till ett steg i `MIGRATIONS`.
- Versionsnumret finns bara i `package.json`.

## Så räknas förändringen

För varje kombination av kund, produkt och region som såldes i båda perioderna:

- **Volym:** ändrad volym × förra periodens genomsnittliga marginal per enhet
- **Mix:** ändrad volym × (kombinationens egen marginal − genomsnittet)
- **Pris och kostnader:** ändring per enhet × den nya volymen

Nya och tappade affärer visas för sig. Delarna summerar till hela skillnaden.
