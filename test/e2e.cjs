/** Klickar igenom den byggda filen i en riktig webbläsare. Skärmbilder läggs i shots/. */
const { execSync } = require('node:child_process');
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const URL = 'file://' + path.resolve('dist/index.html');
fs.mkdirSync('shots', { recursive: true });

/** Minimal .xlsx för testet: riktiga datumceller, delade strängar och en titelrad. */
function xlsx(rows) {
  const S = [], ref = c => { let s = ''; for (c++; c; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; };
  const x = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const cell = (v, r, c) => v instanceof Date ? `<c r="${ref(c)}${r}" s="1"><v>${v / 864e5 + 25569}</v></c>` : typeof v === 'number' ? `<c r="${ref(c)}${r}"><v>${v}</v></c>` : v === '' ? `<c r="${ref(c)}${r}"/>` : `<c r="${ref(c)}${r}" t="s"><v>${S.push(v) - 1}</v></c>`;
  const body = rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i + 1, c)).join('')}</row>`).join('');
  const f = { 'xl/workbook.xml': '<workbook xmlns:r="x"><sheets><sheet name="Blad1" sheetId="1" r:id="rId1"/></sheets></workbook>', 'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>', 'xl/styles.xml': '<styleSheet><numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="164"/></cellXfs></styleSheet>', 'xl/worksheets/sheet1.xml': `<worksheet><sheetData>${body}</sheetData></worksheet>` };
  f['xl/sharedStrings.xml'] = `<sst>${S.map(s => `<si><t xml:space="preserve">${x(s)}</t></si>`).join('')}</sst>`;
  const L = [], C = []; let at = 0;
  for (const n in f) {
    const d = zlib.deflateRawSync(Buffer.from(f[n])), h = Buffer.alloc(30), c = Buffer.alloc(46), N = Buffer.from(n);
    h.writeUInt32LE(0x04034b50); h.writeUInt16LE(8, 8); h.writeUInt32LE(d.length, 18); h.writeUInt16LE(N.length, 26);
    c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(d.length, 20); c.writeUInt16LE(N.length, 28); c.writeUInt32LE(at, 42);
    L.push(h, N, d); C.push(c, N); at += 30 + N.length + d.length;
  }
  const cd = Buffer.concat(C), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(C.length / 2, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...L, cd, e]);
}
const file = (name, body) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(body) });

(async () => {
  const b = await pw.chromium.launch(), errors = [], requests = [];
  const open = async (o = {}) => {
    const c = await b.newContext({ viewport: { width: 1280, height: 950 }, locale: 'sv-SE', timezoneId: 'Europe/Stockholm', ...o }), p = await c.newPage();
    p.setDefaultTimeout(8000);
    p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    p.on('request', r => /^https?:/.test(r.url()) && requests.push(r.url())); p.on('dialog', d => d.accept());
    await p.goto(URL); return p;
  };
  const step = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { console.log('FEL ', name, '\n', e.message); process.exitCode = 1; } };
  const nav = (p, v) => p.click(`nav a[href="#${v}"]`), txt = (p, s) => p.locator(s).first().innerText();
  const views = ['resultat', 'forandring', 'atgarder', 'fordelning', 'data'];

  for (const [w, scheme] of [[1280, 'light'], [720, 'dark'], [360, 'light'], [360, 'dark']]) for (const lang of ['sv', 'en']) await step(`inget sticker ut: ${w}px ${scheme} ${lang}`, async () => {
    const p = await open({ viewport: { width: w, height: 900 }, colorScheme: scheme, isMobile: w < 600, hasTouch: w < 600 });
    if (lang === 'en') { await p.click('[data-act=settings]'); await p.selectOption('#lang', 'en'); await p.keyboard.press('Escape'); }
    for (const v of views) {
      await nav(p, v);
      const over = await p.evaluate(() => { const W = document.documentElement.clientWidth; return [document.documentElement.scrollWidth > W, ...[...document.querySelectorAll('main *')].filter(e => !e.closest('.scroll') && e.getBoundingClientRect().right > Math.min(W, e.closest('.pan')?.getBoundingClientRect().right ?? W) + 1).map(e => e.outerHTML.slice(0, 80))].filter(Boolean); });
      if (lang === 'sv') await p.screenshot({ path: `shots/${w}-${scheme}-${v}.png`, fullPage: true });
      assert.deepEqual(over, [], v);
    }
    await p.context().close();
  });

  const p = await open();
  await step('borra från resultat till verifikat, och backa med Ångra', async () => {
    const h = await txt(p, 'h1');
    await p.click('#pl [data-l=frt]'); await p.click('[data-k="Norrfors Stålverk"]');
    await p.click('#dim-v'); await p.click('#bd details summary');
    assert.match(await txt(p, '#bd details[open] table'), /5710 Frakter/);
    await p.click('[data-act=undo]'); assert.equal(await txt(p, 'h1'), h);
    await p.click('[data-act=redo]'); await p.click('[data-act=unfilter]'); assert.equal(await txt(p, 'h1'), h);
  });
  await step('sökfältet behåller fokus och markör medan listan ritas om', async () => {
    await p.click('#dim-k'); await p.click('#search'); await p.keyboard.type('norr', { delay: 40 });
    assert.equal(await p.inputValue('#search'), 'norr');
    assert.equal(await p.evaluate(() => document.activeElement.id), 'search');
    assert.equal(await p.locator('#bd tbody tr').count(), 1);
    await p.fill('#search', '');
  });
  await step('varje fynd leder någonstans', async () => {
    const n = await p.locator('.find button').count(); assert.ok(n >= 2);
    for (let i = 0; i < n; i++) { await nav(p, 'resultat'); const c = p.locator('[data-act=clear],[data-act=unfilter]'); while (await c.count()) await c.first().click(); await p.locator('.find button').nth(i).click(); assert.ok((await txt(p, 'h1')).length > 10); }
  });
  await step('förändring: effekt och affär', async () => {
    await nav(p, 'forandring'); await p.click('#eff-frt'); assert.match(await txt(p, '.pan:nth-child(2) h2'), /Fraktkostnad/);
    await p.locator('[data-act=cell]').first().click(); assert.equal(await p.evaluate(() => location.hash), '#resultat');
    await p.click('[data-act=clear]');
  });
  await step('reglage: siffran följer med, ett drag är ett ångra-steg', async () => {
    await nav(p, 'atgarder'); const a = await txt(p, '.big');
    await p.focus('#rng-p'); for (let i = 0; i < 6; i++) await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => document.getElementById('num-p').value === '3');
    assert.notEqual(await txt(p, '.big'), a); assert.ok(await p.isVisible('#be'));
    await p.keyboard.press('Control+z'); await p.waitForFunction(() => document.getElementById('num-p').value === '0');
    assert.equal(await txt(p, '.big'), a); assert.equal(await p.inputValue('#rng-p'), '0');
    await p.fill('#num-p', '-2.5'); assert.equal(await p.inputValue('#num-p'), '-2.5');
    await p.click('[data-act=addAction]'); assert.equal(await p.locator('#acts .row').count(), 2);
    await p.click('[data-act=resetActions]'); assert.equal((await txt(p, '.big')).trim(), '0 tkr');
  });
  await step('fördelningsnyckel ändrar kund men inte bolag', async () => {
    await nav(p, 'fordelning'); const c = await txt(p, 'tbody tr:first-child td:nth-child(2)');
    await p.selectOption('#key-7210', 'ord'); assert.notEqual(await txt(p, 'tbody tr:first-child td:nth-child(2)'), c);
  });
  const rows = [['Rapport från systemet'], ['Fakturadatum', 'Fakturanr', 'Kund', 'Produkt', 'Region', 'Ton', 'Intäkt', 'Materialkostnad', 'Fraktkostnad']];
  for (let i = 0; i < 40; i++) rows.push([new Date(Date.UTC(2025 + (i % 2), i % 6, 1 + i % 28)), i, i % 3 ? 'Kund ' + i % 3 : '<img src=x onerror=alert(1)>', 'P' + i % 2, 'Väst', 10 + i, (10 + i) * 100, (10 + i) * 70, (10 + i) * 5]);
  await step('Excel in: datum, tecken och farlig text', async () => {
    await nav(p, 'data'); await p.setInputFiles('#file', file('Fakturor.xlsx', xlsx(rows))); await p.waitForSelector('[data-act=load]');
    await p.screenshot({ path: 'shots/import.png', fullPage: true });
    await p.click('[data-act=load]'); assert.match(await txt(p, '.msg'), /120 rader inlästa/); assert.match(await txt(p, '.msg'), /bytt tecken/);
    assert.match(await txt(p, 'main'), /jan 2025 till juni 2026/);
    await p.click('.msg a'); assert.equal(await p.locator('main img').count(), 0); assert.match(await txt(p, '#bd'), /<img src=x/);
    // 2026: udda i, summa (10+i) för i=1,3..39 = 600; 600 × (100−70−5) kr = 15 000
    assert.equal((await txt(p, '#pl [data-l=res] td:nth-child(3)')).replace(/\s/g, ''), '15000');
  });
  const sie = '#FLAGGA 0\n#FNAMN "Prov AB"\n#KONTO 5010 "Lokalhyra"\n#VER A 1 20260215 ""\n{\n#TRANS 3010 {} -5000.00\n#TRANS 5010 {} 1200.00\n#TRANS 1930 {} 3800.00\n}\n';
  await step('SIE kompletterar bara det som saknas', async () => {
    await nav(p, 'data'); await p.setInputFiles('#file', file('bok.se', sie)); await p.waitForSelector('[data-act=load]');
    await p.selectOption('#mode', 'saknas'); await p.click('[data-act=load]'); assert.match(await txt(p, '.msg'), /^1 rader inlästa/);
    await nav(p, 'resultat'); assert.equal((await txt(p, '#pl [data-l=res] td:nth-child(3)')).replace(/\s/g, ''), '13800');
  });
  let work;
  await step('arbetsfil sparas och öppnas igen', async () => {
    await nav(p, 'data'); await p.selectOption('[data-cat="5010"]', 'ej');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-act=save]')]); work = fs.readFileSync(await d.path(), 'utf8');
    await p.click('[data-act=demo]'); await p.setInputFiles('#file', file('x.json', work)); await p.waitForSelector('.msg a');
    await nav(p, 'resultat'); assert.equal((await txt(p, '#pl [data-l=res] td:nth-child(3)')).replace(/\s/g, ''), '15000');
  });
  await step('trasiga filer ger besked och rör inte datan', async () => {
    await nav(p, 'data');
    for (const [n, body, re] of [['a.xlsx', 'inte en zip', /gick inte att läsa/], ['a.xls', 'x', /\.xls stöds inte/], ['a.json', '{}', /Inget har ändrats/], ['a.csv', 'x', /ingen tabell/], ['a.se', '#FLAGGA 0\n', /SIE typ 4/]]) {
      await p.setInputFiles('#file', file(n, body)); await p.waitForFunction(s => new RegExp(s).test(document.querySelector('.msg').textContent), re.source);
    }
    assert.match(await txt(p, '.pan:nth-child(2) h2'), /Fakturor/); errors.splice(0, errors.length, ...errors.filter(e => !/Error: xlsx|^xlsx/.test(e)));
  });
  await step('inklistrat från Excel', async () => {
    await p.fill('#paste', 'Datum\tKonto\tBelopp\n2026-01-02\t3010\t-500\n2026-01-02\t4010\t200\n'); await p.click('[data-act=paste]'); await p.click('[data-act=load]');
    for (const v of views) { await nav(p, v); assert.ok((await txt(p, 'h1')).length > 5); assert.doesNotMatch(await txt(p, 'main'), /NaN|undefined|Infinity|kunde inte visas|gick inte att visa/); }
  });
  await step('200 000 rader', async () => {
    let s = 'Datum;Kund;Produkt;Region;Ton;Intäkt;Materialkostnad\n';
    for (let i = 0; i < 1e5; i++) s += `2026-0${1 + i % 9}-1${i % 9};Kund ${i % 800};Produkt ${i % 40};R${i % 5};${1 + i % 7};${1000 + i % 90};${800 + i % 70}\n`;
    await nav(p, 'data'); const t0 = Date.now(); await p.setInputFiles('#file', file('stor.csv', s)); await p.waitForSelector('[data-act=load]'); const t1 = Date.now();
    await p.click('[data-act=load]'); await p.waitForSelector('.msg a'); const t2 = Date.now(); await nav(p, 'resultat'); await p.waitForSelector('#pl'); const t3 = Date.now();
    await nav(p, 'atgarder'); await p.waitForSelector('#rng-p'); const drag = await p.evaluate(async () => { const r = document.getElementById('rng-p'); const a = performance.now(); for (let i = 1; i <= 10; i++) { r.value = i; r.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(requestAnimationFrame); } return (performance.now() - a) / 10; });
    console.log(`     fil ${t1 - t0} ms, inläsning ${t2 - t1} ms, vy ${t3 - t2} ms, reglage ${drag.toFixed(0)} ms per steg`); assert.ok(t2 - t0 < 15000 && drag < 250);
  });
  await step('inställningar minns språk och tema, siffror sparas inte', async () => {
    await p.click('[data-act=settings]'); await p.selectOption('#theme', 'dark'); await p.selectOption('#lang', 'en'); await p.keyboard.press('Escape');
    assert.doesNotMatch(await p.evaluate(() => JSON.stringify(localStorage)), /Kund|1000/);
    await p.reload(); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'dark'); assert.match(await txt(p, 'nav'), /Income statement/); assert.match(await txt(p, '#foot'), /invented/);
  });
  await step('inga nätanrop och inga fel i konsolen', async () => { assert.deepEqual(requests, []); assert.deepEqual(errors, []); });
  await b.close();
})();
