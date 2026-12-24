# Resultatanalys

Ett webbverktyg för att följa upp marginaler i en resultaträkning.

**Färdig rapport** (startläget)

- **Resultaträkning:** bara tabellen. Klicka på en rad för att se marginaler, vad raden består av och hur mycket som saknas till kravet.
- **Översikt:** marginal per resultatnivå, missade krav och kostnader per kontotyp. Allt leder till raden.
- **Krav och trösklar:** krav på en resultatnivå, en rad eller en kontotyp, i procent eller belopp, med tolerans.
- **Tabeller** (ikonen vid resultaträkningen)**:** välj rader och kolumner och kopiera med formatering till Excel eller PowerPoint.

Vyerna ligger i en ikonrad längst ner på mobilen och i huvudet på bredare skärmar. Färg, tema, språk och beräkningsbas väljs under kugghjulet.

Rapporten klistras in från Excel eller läses från fil: radnamn först, sedan en eller flera beloppskolumner. Summor och resultatnivåer hittas genom att räkna efter, inte genom radernas namn.

**Transaktioner** (öppnas under Data)

- Marginal per kund, produkt, region och verifikat, förklaring av förändringar, åtgärder och kostnadsfördelning. Läser Excel (.xlsx), CSV och SIE 4.

Filer läses i webbläsaren. Den byggda sidan får bara kontakta sin egen adress, för att se om det finns en ny version, och siffrorna sparas bara om användaren själv sparar en arbetsfil. Krav, trösklar och radkoder sparas i webbläsaren. Exempelbolaget är påhittat. Lägg aldrig riktiga bolagsuppgifter i det här repot.

## Kom igång

```
npm install
npm run check   # typkontroll, tester, bygge och klicktest
```

`npm run pages` lägger den byggda sidan i `docs`, som GitHub Pages visar.

Ikonen ritas i `src/icon.svg`. Kör `npm run icons` när den ändras.

Klicktestet kräver Playwright med Chromium. Öppna sedan `dist/index.html`.

## Struktur

| Mapp | Innehåll |
|---|---|
| `src/core` | Beräkningar och filinläsning. Rena funktioner, aldrig kod som rör sidan. |
| `src/app` | Datalager med ångra och migreringar, språk, format, uppdatering av sidan, händelser. |
| `src/views` | En fil per vy. Varje vy är en funktion som returnerar HTML. |
| `test` | Enhetstester och ett klicktest i riktig webbläsare. |

## Regler

- Belopp i transaktioner är heltal i ören, belopp i rapporter står i rapportens egen enhet. Avrundning sker bara i `format.js`.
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
