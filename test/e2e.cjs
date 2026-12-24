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
    const c = await b.newContext({ viewport: { width: 1280, height: 950 }, locale: 'sv-SE', timezoneId: 'Europe/Stockholm', reducedMotion: o.splash ? 'no-preference' : 'reduce', ...o }), p = await c.newPage();
    p.setDefaultTimeout(8000);
    p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
    p.on('request', r => /^https?:/.test(r.url()) && requests.push(r.url())); p.on('dialog', d => d.accept());
    await p.goto(URL); if (!o.splash) await p.waitForSelector('#splash', { state: 'detached' }); return p;
  };
  const step = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { console.log('FEL ', name, '\n', e.message); process.exitCode = 1; } };
  const nav = async (p, v) => { if (v === 'tabeller') { await nav(p, 'rapport'); await p.click('[data-act=toTables]'); } else await p.click(v === 'settings' ? '[data-act=settings]' : `nav a[href="#${v}"]`); await p.waitForSelector(`#view > [data-key="${v}"]`); }, txt = (p, s) => p.locator(s).first().innerText();
  const views = ['resultat', 'forandring', 'atgarder', 'fordelning', 'data'], reports = ['rapport', 'dashboard', 'krav', 'tabeller', 'settings', 'data'];
  const toTrans = async p => { await nav(p, 'data'); await unfold(p, 'fmt'); await p.click('[data-act=toTrans]'); await p.waitForSelector('#pl'); };
  const unfold = (p, key) => p.evaluate(k => { for (const d of document.querySelectorAll('.fold')) if (!k || d.dataset.fold === k) d.open = true; }, key);
  const setting = async (p, fn) => { await p.click('[data-act=settings]'); await p.waitForSelector('#view > [data-key=settings]'); await unfold(p); await fn(); await p.click('[data-act=back]'); await p.waitForSelector('#view > :not([data-key=settings])'); };
  const newRule = async (p, v) => { await p.click('[data-act=newRule]'); await p.selectOption('#newrule', v); await p.click('#dialog [data-act=addRule]'); await p.waitForSelector('.card[open]'); };

  /* Fyra oberoende spår i var sin flik, så att testet går snabbt. */
  const layout = async sizes => { for (const [w, scheme] of sizes) for (const lang of ['sv', 'en']) await step(`inget sticker ut: ${w}px ${scheme} ${lang}`, async () => {
    const p = await open({ viewport: { width: w, height: 900 }, colorScheme: scheme, isMobile: w < 600, hasTouch: w < 600 });
    if (lang === 'en') { await setting(p, () => p.click('#pref-lang-en')); }
    for (const v of [...reports, ...views]) {
      if (v === 'resultat') await toTrans(p); else await nav(p, v);
      await unfold(p);
      const over = await p.evaluate(() => { const W = document.documentElement.clientWidth; return [document.documentElement.scrollWidth > W, ...[...document.querySelectorAll('main *')].filter(e => !e.closest('.scroll') && e.getBoundingClientRect().right > Math.min(W, e.closest('.pan')?.getBoundingClientRect().right ?? W) + 1).map(e => e.outerHTML.slice(0, 80))].filter(Boolean); });
      if (lang === 'sv') await p.screenshot({ path: `shots/${w}-${scheme}-${v === 'data' && await p.locator('[data-act=toTrans]').count() ? 'inlasning' : v}.png`, fullPage: true });
      assert.deepEqual(over.slice(0, 4), [], v);
    }
    await p.context().close();
  }); };

  const reportFlow = async () => {
  const q = await open();
  await step('rapport: rad, marginal, krav och status hänger ihop', async () => {
    assert.equal(await txt(q, 'h1'), 'Resultaträkning'); assert.equal(await q.locator('#view .pan').count(), 0, 'bara tabellen');
    assert.match(await txt(q, '#rp tr[data-r=N5]'), /1.740\s+!?\s*0,4.%/);
    assert.deepEqual(await q.evaluate(() => [...new Set([...document.querySelectorAll('#rp tr')].map(r => getComputedStyle(r).display))]), ['table-row']);
    await q.click('#rp [data-r=N1]'); assert.match(await txt(q, '.side'), /22,7/); assert.match(await txt(q, '.side'), /5.302 tkr saknas/);
    await q.fill('#side-a-value', '22'); await q.keyboard.press('Tab'); await q.waitForSelector('.side .badge.ok'); assert.ok(await q.isVisible('#rp tr[data-r=N1] .pill.ok'));
    await q.click('[data-act=undo]'); await q.waitForSelector('.side .badge.bad'); assert.equal(await q.inputValue('#side-a-value'), '24');
    await q.click('.side .wf[data-r=B]'); assert.match(await txt(q, '.side h2'), /Kostnad sålt material/);
    await q.click('.side [data-act=addRule]'); assert.ok(await q.isVisible('.side .badge.ok'));
    await setting(q, () => q.click('#show-level')); assert.equal(await q.locator('#rp tbody tr').count(), 6); await setting(q, () => q.click('#show-all'));
    await q.click('#rp [data-r=N3]'); for (let i = 0; i < 3; i++) await q.click('.side [data-act=step][data-by="-1"]'); const val = q.locator('.side [data-f=value]'); assert.equal(await val.inputValue(), '13.5');
    await q.click('[data-act=undo]'); assert.equal(await val.inputValue(), '15'); await q.keyboard.press('Escape'); assert.equal(await q.locator('.side').count(), 0);
  });
  await step('lika stora kodrutor och lika höga rader, mobil och dator', async () => {
    const q = await open();
    for (const w of [360, 390, 1280]) {
      await q.setViewportSize({ width: w, height: 900 });
      const m = await q.evaluate(() => { const u = (s, f) => [...new Set([...document.querySelectorAll(s)].map(e => Math.round(f(e.getBoundingClientRect()))))]; return { code: u('#rp .code', r => r.width), left: u('#rp td.nm button', r => r.left), row: u('#rp tbody tr', r => r.height), cut: [...document.querySelectorAll('#rp .code')].filter(e => e.scrollWidth > e.clientWidth).length }; });
      assert.equal(m.code.length, 1, w + ' ' + m.code); assert.equal(m.left.length, 1); assert.ok(Math.max(...m.row) - Math.min(...m.row) <= 1, w + ' ' + m.row); assert.equal(m.cut, 0);
    }
    await q.context().close();
  });
  await step('kontotyp går att ändra från raden', async () => {
    await q.click('#rp [data-r=G20]'); await q.selectOption('#rtype', 'cons'); await q.click('[data-act=undo]'); assert.equal(await q.inputValue('#rtype'), 'pers');
  });
  await step('dashboard länkar till raden och tillbaka', async () => {
    await q.click('#rp [data-r=G40]'); await q.click('[data-act=pin]'); await nav(q, 'dashboard'); assert.equal(await q.locator('.tiles button').count(), 6);
    assert.match(await txt(q, 'h1'), /5 av 9 krav missas/); await q.screenshot({ path: 'shots/dashboard.png', fullPage: true });
    await q.click('.tiles [data-r=G40]'); assert.match(await txt(q, '.side h2'), /Energi/); assert.equal(await q.evaluate(() => location.hash), '#rapport');
  });
  await step('kravsidan: lägg till på kontotyp, byt enhet, byt bas', async () => {
    await nav(q, 'krav'); const n = await q.locator('.card').count(); await newRule(q, 'type:it'); assert.equal(await q.locator('.card').count(), n + 1); await q.locator('.card').last().locator('.more summary').click();
    const id = (await q.locator('.card').last().locator('[data-f=unit]').getAttribute('id')).replace('-unit', '');
    assert.equal(await q.inputValue(`#${id}-value`), '1.7'); await q.selectOption(`#${id}-unit`, 'amt'); assert.equal(await q.inputValue(`#${id}-value`), '7009');
    await setting(q, () => q.selectOption('#q-base', 'A')); await nav(q, 'rapport'); assert.match(await txt(q, '#rp tr[data-r=N1]'), /24,5/); await q.click('[data-act=undo]');
  });
  await step('egen tabell kopieras med formatering', async () => {
    await q.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await nav(q, 'tabeller'); await q.click('.more summary'); await q.click('[data-act=newTable]'); await q.fill('#tname', 'Till <ledningen>'); await q.keyboard.press('Tab'); await q.click('[data-act=quick][data-k=level]'); await q.check('#tcol-rule'); await q.uncheck('#trow-N2');
    assert.equal(await q.locator('#tb tbody tr').count(), 4); await q.click('[data-act=copyTable]'); await q.waitForSelector('#toast:not([hidden])');
    const c = await q.evaluate(async () => { const [i] = await navigator.clipboard.read(); return Promise.all(['text/html', 'text/plain'].map(async x => (await i.getType(x)).text())); });
    assert.match(c[0], /Bruttoresultat 1/); assert.match(c[0], /Till &(lt|#60);ledningen/); assert.match(c[1], /N1 Bruttoresultat 1\t93650\t22,7/);
  });
  await step('egen rapport: inklistrad med budget, trösklar, inga gamla krav', async () => {
    await nav(q, 'data'); await q.screenshot({ path: 'shots/inlasning.png', fullPage: true });
    await q.fill('#paste', 'Rad\tUtfall 2509 - 2608\tBudget 2509 - 2608\nT Omsättning\t1 000\t1 100\nR1 Intäkter\t900\t1 000\nR2 Material\t-500\t-510\nB1 Bruttoresultat\t400\t490\nR3 Löner\t-300\t-200\nR4 Hyra\t-50\t-50\nR5 Kostnader\t-350\t-250\nB2 Resultat\t50\t240\n');
    await q.click('[data-act=paste]'); assert.match(await txt(q, '.msg'), /8 rader inlästa, 3 summor går ihop. Kolumn: Utfall 2509 - 2608/);
    await q.click('.msg a'); assert.equal(await q.locator('main .badge,main .pill').count(), 0); assert.match(await txt(q, '#rp tr[data-r=R3]'), /▼/); assert.doesNotMatch(await txt(q, '#rp tr[data-r=R2]'), /[▲▼]/);
    await nav(q, 'dashboard'); assert.match(await txt(q, 'main'), /Största avvikelserna/); assert.match(await txt(q, 'main'), /Inga krav/); await q.screenshot({ path: 'shots/budget.png', fullPage: true });
    await setting(q, async () => { await q.fill('#q-pct', '60'); await q.keyboard.press('Tab'); }); await nav(q, 'dashboard'); assert.match(await txt(q, 'main'), /Ingen rad passerar/);
    assert.doesNotMatch(await q.evaluate(() => JSON.stringify(localStorage)), /1100|"v":\[|Bruttoresultat/);
    for (const v of reports) { await nav(q, v); assert.doesNotMatch(await txt(q, 'main'), /NaN|undefined|Infinity|gick inte att visa/); }
  });
  await step('mobil: raden öppnar en panel som går att stänga', async () => {
    const m = await open({ viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true });
    const bar = await m.evaluate(() => ({ bottom: document.querySelector('nav').getBoundingClientRect().bottom, H: innerHeight, low: [...document.querySelectorAll('nav a,header button')].filter(a => a.getBoundingClientRect().height < 44).length }));
    assert.ok(bar.bottom <= bar.H && bar.bottom >= bar.H - 24); assert.equal(bar.low, 0);
    assert.equal(await m.isVisible('.side'), false); await m.tap('#rp [data-r=N3]'); assert.ok(await m.isVisible('.side')); await m.screenshot({ path: 'shots/mobil-panel.png' });
    await m.tap('.closer'); assert.equal(await m.isVisible('.side'), false); await m.tap('#rp [data-r=N1]'); await m.waitForSelector('.side'); await m.touchscreen.tap(180, 90); assert.equal(await m.isVisible('.side'), false); await m.context().close();
  });
  await step('laddningssidan täcker appen, tonar bort och lämnar den klickbar', async () => {
    const m = await open({ viewport: { width: 390, height: 844 }, splash: true }); assert.ok(await m.isVisible('#splash'));
    assert.equal(await m.evaluate(() => document.elementFromPoint(195, 820).closest('#splash')?.id), 'splash'); await m.waitForTimeout(700); await m.screenshot({ path: 'shots/laddning.png' });
    await m.waitForSelector('#splash', { state: 'detached', timeout: 3000 }); await nav(m, 'krav'); await m.context().close();
  });
  await step('ny version: laddar om av sig själv, frågar när egna siffror finns och tar med dem', async () => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'sv-SE', reducedMotion: 'reduce' }), m = await c.newPage(), now = JSON.parse(fs.readFileSync('dist/version.json', 'utf8')).version;
    m.setDefaultTimeout(8000); m.on('pageerror', e => errors.push(e.message));
    let page = fs.readFileSync('dist/index.html', 'utf8').replaceAll(`"${now}"`, '"0.0.1"'), latest = now, loads = 0;
    await c.route('http://app.test/**', r => { const u = r.request().url(); if (u.includes('version.json')) return r.fulfill({ json: { version: latest } }); if (r.request().resourceType() !== 'document') return r.fulfill({ status: 204 }); loads++; return r.fulfill({ contentType: 'text/html', body: page }); });
    /* Servern har kvar den gamla sidan: en omladdning, ingen slinga. */
    await m.goto('http://app.test/'); await m.waitForURL(/v=/); await m.waitForSelector('#splash', { state: 'detached' }); await m.waitForTimeout(300); assert.equal(loads, 2);
    page = fs.readFileSync('dist/index.html', 'utf8'); await m.click('[data-act=settings]'); await unfold(m, 'about'); await m.waitForSelector('[data-fold=about] [data-act=updateNow]'); await m.click('[data-fold=about] [data-act=updateNow]');
    await m.waitForFunction(v => document.querySelector('[data-fold=about]')?.textContent.includes('Version ' + v), now); await unfold(m, 'about'); await m.click('[data-act=checkUpdate]'); await m.waitForFunction(() => /senaste versionen/.test(document.querySelector('[data-fold=about]').textContent));
    await nav(m, 'data'); await m.fill('#paste', 'Rad\tUtfall\nT Omsättning\t1000\nR1 Intäkter\t900\nR2 Material\t-500\nB1 Bruttoresultat\t400\n'); await m.click('[data-act=paste]'); await m.waitForSelector('.msg a');
    latest = '99.0.0'; await nav(m, 'krav'); await m.click('[data-act=settings]'); await unfold(m, 'about'); await m.click('[data-act=checkUpdate]'); await m.click('[data-fold=about] [data-act=updateNow]'); await m.waitForURL(/v=99/);
    await m.waitForSelector('#splash', { state: 'detached' }); await nav(m, 'rapport'); assert.match(await txt(m, '#rp'), /Bruttoresultat/); assert.equal(await m.locator('#rp tbody tr').count(), 4); assert.equal(await m.evaluate(() => sessionStorage.length), 0);
    await c.close();
  });
  await step('utfällbara rutor: stängda från början, öppnas med rubriken och minns läget', async () => {
    const m = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); await m.tap('[data-act=settings]'); await m.waitForSelector('[data-fold=look]');
    assert.equal(await m.locator('.fold[open]').count(), 0); assert.equal(await m.isVisible('#pref-theme-dark'), false);
    await m.tap('[data-fold=look] summary'); await m.tap('#pref-theme-dark'); assert.ok(await m.isVisible('#pref-theme-dark'), 'står kvar öppen efter ett val');
    await nav(m, 'dashboard'); await m.tap('[data-fold=act] summary'); await m.tap('[data-act=settings]'); await m.waitForSelector('#pref-theme-dark'); await nav(m, 'dashboard'); assert.equal(await m.locator('[data-fold=act][open]').count(), 0); await m.context().close();
  });
  await step('mobil: bakgrunden står still medan panelen är öppen', async () => {
    const m = await open({ viewport: { width: 390, height: 600 }, isMobile: true, hasTouch: true }), cdp = await m.context().newCDPSession(m);
    const touch = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const drag = async (x, y, d) => { await touch('touchStart', [{ x, y }]); for (let i = 1; i <= 10; i++) { await touch('touchMove', [{ x, y: y + d * i / 10 }]); await m.waitForTimeout(16); } await touch('touchEnd', []); await m.waitForTimeout(400); }, at = () => m.evaluate(() => [Math.round(scrollY), Math.round(document.querySelector('.side')?.scrollTop ?? -1)]);
    await drag(190, 500, -300); const start = (await at())[0]; assert.ok(start > 100);
    await m.locator('#rp [data-r=N3]').tap(); await m.waitForSelector('.side'); const y = (await at())[0];
    await drag(190, 90, -80); await drag(190, 550, -350); await drag(190, 550, -350); let s = await at(); assert.equal(s[0], y); assert.ok(s[1] > 0, 'panelen rullar');
    await drag(190, 200, 60); s = await at(); assert.equal(s[0], y); await m.evaluate(() => { document.querySelector('.side').scrollTop = 0; });
    await drag(190, 200, 50); assert.ok(await m.isVisible('.side'), 'kort drag fjädrar tillbaka'); await drag(190, 200, 250); assert.equal(await m.locator('.side').count(), 0, 'långt drag stänger'); assert.equal((await at())[0], y); await drag(190, 500, -200); assert.ok((await at())[0] > y); await m.context().close();
  });
  await q.context().close();
  };
  const transFlow = async () => {
  const p = await open(); await toTrans(p);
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
    await setting(p, async () => { assert.equal(await p.evaluate(() => document.documentElement.dataset.accent), 'blue'); await p.click('#pref-theme-dark'); await p.click('#pref-accent-stone'); await p.click('#pref-lang-en'); });
    assert.doesNotMatch(await p.evaluate(() => JSON.stringify(localStorage)), /Kund|1000/);
    await p.waitForTimeout(1200); /* webbläsaren skriver lagringen med liten fördröjning */ await p.reload(); await p.waitForSelector('#rp, #paste'); assert.equal(await p.evaluate(() => document.documentElement.dataset.theme), 'dark'); assert.equal(await p.evaluate(() => document.documentElement.dataset.accent), 'stone'); assert.match(await txt(p, 'nav'), /Results/); assert.match(await txt(p, '#foot'), /invented/);
  });
  };
  await Promise.all([layout([[1280, 'light'], [360, 'light']]), layout([[720, 'dark'], [360, 'dark']]), reportFlow(), transFlow()]);
  await step('inga nätanrop och inga fel i konsolen', async () => { assert.deepEqual(requests, []); assert.deepEqual(errors, []); });
  await b.close();
})();
