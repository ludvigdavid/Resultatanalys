import { catOf, DIMS } from '../core/calc.js';
import { csv, decode, parseSIE, guess, findTable, readTable, normalizeSigns } from '../core/parse.js';
import { months } from '../core/dates.js';
import { readXlsx } from '../core/xlsx.js';
import { sample } from '../core/sample.js';
import { esc, paint, toast, dialog } from './dom.js';
import { t, setLang, lang } from './i18n.js';
import * as F from './format.js';
import { store, now, total, val, accName, cat, selNow, distinct } from './model.js';
import { opt } from '../views/parts.js';
import resultat, { found, asText } from '../views/resultat.js';
import forandring from '../views/forandring.js';
import atgarder, { SLIDERS } from '../views/atgarder.js';
import fordelning from '../views/fordelning.js';
import data, { job } from '../views/data.js';

const VIEWS = { resultat, forandring, atgarder, fordelning, data };
const $ = i => /** @type {any} */ (document.getElementById(i));
const S = () => store.S;
const view = () => { const h = location.hash.slice(1); return Object.hasOwn(VIEWS, h) ? h : 'resultat'; };
let downloads = null;

/* ---------- Rita ---------- */
function bar() {
  const s = S(), M = months(store.D.rows), sel = v => M.map(m => opt(m, F.month(m), m === v)).join('');
  const chips = DIMS.filter(d => s.f[d] != null).map(d => ({ act: 'unfilter', d, x: val(s.f[d]) }));
  if (s.a) chips.push({ act: 'unaccount', d: 'a', x: accName(s.a) });
  return `<label>${esc(t('bar.from'))}<select id="from">${sel(s.from)}</select></label><label>${esc(t('bar.to'))}<select id="to">${sel(s.to)}</select></label>
  <label>${esc(t('bar.cmp'))}<select id="cmp">${opt('ar', t('bar.year'), s.cmp === 'ar')}${opt('fore', t('bar.prev'), s.cmp === 'fore')}</select></label>
  <div class="chips">${chips.map(c => `<button data-act="${c.act}" data-d="${c.d}" aria-label="${esc(t('bar.remove', c))}">${esc(c.x)} ×</button>`).join('')}${chips.length > 1 ? `<button data-act="clear">${esc(t('bar.clear'))}</button>` : ''}</div>`;
}
function render(force = false) {
  const v = view(), D = store.D;
  document.documentElement.lang = lang();
  F.setScale(total(now().cells).int);
  paint($('head'), `<b>${esc(t('title'))}</b><span class="chips"><button data-act="undo"${store.canUndo ? '' : ' disabled'}>${esc(t('undo'))}</button><button data-act="redo"${store.canRedo ? '' : ' disabled'}>${esc(t('redo'))}</button><button data-act="settings">${esc(t('settings'))}</button></span>`);
  $('nav').setAttribute('aria-label', t('nav.label'));
  paint($('nav'), Object.keys(VIEWS).map(k => `<a href="#${k}"${k === v ? ' aria-current="page"' : ''}>${esc(t('nav.' + k))}</a>`).join(''));
  $('bar').hidden = v === 'data';
  paint($('bar'), bar());
  let html;
  try { html = VIEWS[v](); } catch (e) {
    console.error(e);
    html = `<h1>${esc(t('err.view'))}</h1><p>${esc(t('err.view2'))}</p>`;
  }
  paint($('view'), `<div data-key="${v}">${html}</div>`, force);
  paint($('foot'), esc(D.demo ? t('foot.demo', { f: D.firm }) : t('foot.own')));
}
let queued = false;
const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; render(); }); } };
function go(v) { if (view() === v) render(); else location.hash = v; scrollTo(0, 0); }
function theme() {
  const p = store.P.theme, r = document.documentElement;
  if (p !== 'auto') r.dataset.theme = p; else if (r.dataset.theme === r.dataset.own) delete r.dataset.theme;
  if (p === 'auto') delete r.dataset.own; else r.dataset.own = p;
}
function settings() {
  dialog.open(`<form method="dialog"><h2>${esc(t('settings'))}</h2><label class="gap">${esc(t('settings.lang'))}<select id="lang">${opt('sv', 'Svenska', lang() === 'sv')}${opt('en', 'English', lang() === 'en')}</select></label>
  <label class="gap">${esc(t('settings.theme'))}<select id="theme">${['auto', 'light', 'dark'].map(x => opt(x, t('theme.' + x), store.P.theme === x)).join('')}</select></label>
  <p class="mut sm">${esc(t('settings.about', { v: APP_VERSION }))}</p><button class="pri">${esc(t('close'))}</button></form>`);
}

/* ---------- Läs in ---------- */
const say = (msg, link = false) => { job.msg = msg; job.link = link; render(); $('view').querySelector('.msg')?.scrollIntoView({ block: 'nearest' }); };
function openTable(raw, name, sheets = null, sheet = 0) {
  const T = findTable(raw);
  if (!T && !sheets) return say(t('err.table'));
  job.imp = { T: T || { rows: [[]], offset: 0 }, map: T ? guess(T.rows[0]) : {}, name, sheets, sheet, mode: 'ny' };
  say(T ? '' : t('err.table'));
}
async function openFile(f) {
  try {
    const buf = await f.arrayBuffer(), ext = (f.name.match(/\.(\w+)$/) || [])[1]?.toLowerCase();
    if (ext === 'json') {
      if (!store.fromFile(decode(buf))) return say(t('err.work'));
      job.imp = null; return say(t('ok.work'), true);
    }
    if (ext === 'xls') return say(t('err.xls'));
    if (ext === 'xlsx') {
      let sheets; try { sheets = await readXlsx(buf); } catch (e) { console.error(e); return say(t('err.xlsx')); }
      if (!sheets.length) return say(t('err.xlsx'));
      const best = sheets.reduce((b, s, i) => s.rows.length > sheets[b].rows.length ? i : b, 0);
      return openTable(sheets[best].rows, f.name, sheets, best);
    }
    if (['se', 'si', 'sie'].includes(ext) || /^\s*#FLAGGA/.test(decode(buf.slice(0, 200), true))) {
      const sie = parseSIE(decode(buf, true));
      if (!sie.rows.length) return say(t('err.sie'));
      job.imp = { sie, name: f.name, mode: 'ny' }; return say('');
    }
    openTable(csv(decode(buf)), f.name);
  } catch (e) { console.error(e); say(t('err.any')); }
}
function load() {
  const { sie, T, map, name, mode } = job.imp, notes = [];
  let N;
  if (sie) N = { firm: sie.firm || name, demo: false, unit: 'enhet', rows: sie.rows, map: {}, names: sie.names, labels: sie.labels };
  else {
    const r = readTable(T.rows, map, T.offset);
    if (r.error) return say(t('err.' + r.error));
    if (!r.rows.length) return say(t('err.norows'));
    const head = map.q >= 0 ? String(T.rows[0][map.q]) : '';
    N = { firm: name.replace(/\.\w+$/, ''), demo: false, unit: /\bton/i.test(head) ? 'ton' : /\bkg\b/i.test(head) ? 'kg' : 'enhet', rows: r.rows, map: r.map, names: r.names, labels: {} };
    const s = normalizeSigns({ ...N, map: { ...store.P.map, ...N.map } });
    N.rows = s.rows;
    if (r.bad.length) notes.push(t('ok.bad', { n: F.n(r.bad.length), r: r.bad.slice(0, 5).join(', ') }));
    if (s.flip.i || s.flip.c) notes.push(t('ok.flip'));
  }
  let added = N.rows;
  if (mode === 'ny') { store.mark(); store.setData(N); }
  else {
    const D = store.D;
    if (mode === 'saknas') { const has = new Set(D.rows.map(r => catOf(D, r.a))); added = N.rows.filter(r => !has.has(catOf({ map: { ...N.map, ...D.map } }, r.a))); }
    if (!added.length) return say(t('err.nothing'));
    store.mark();
    store.setData({ ...D, rows: D.rows.concat(added), map: { ...N.map, ...D.map }, names: { ...N.names, ...D.names }, labels: { ...N.labels, ...D.labels } });
  }
  job.imp = null;
  say([t('ok.loaded', { n: F.n(added.length) }), ...notes].join(' '), true);
}
async function saveFile() {
  const name = `resultatanalys-${S().from}-${S().to}.json`, body = store.toFile();
  try {
    if (downloads) await downloads.save({ filename: name, data: new Blob([body], { type: 'application/json' }) });
    else {
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([body], { type: 'application/json' }));
      a.href = url; a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      if (IS_ARTIFACT) return toast(t('err.save'));
    }
    toast(t('ok.saved'));
  } catch (e) { console.error(e); toast(t('err.save')); }
}
const clip = text => navigator.clipboard.writeText(text).then(() => toast(t('copied')), () => toast(t('copy.fail')));

/* ---------- Åtgärder: en tabell, en lyssnare ---------- */
const select = p => Object.assign(S(), { a: null, search: '' }, p);
const nextDim = () => { const C = selNow(); S().dim = DIMS.find(d => S().f[d] == null && distinct(C, d) > 1) || 'v'; };
const remember = p => { if (!store.D.demo) store.setPrefs(p); };
const ACT = {
  undo() { if (store.undo()) render(true); },
  redo() { if (store.redo()) render(true); },
  settings,
  line(e) { Object.assign(S(), { line: e.l, a: null }); render(); },
  dim(e) { Object.assign(S(), { dim: e.d, search: '' }); render(); },
  unfilter(e) { store.mark(); delete S().f[e.d]; S().dim = e.d; render(); },
  unaccount() { store.mark(); S().a = null; render(); },
  clear() { store.mark(); select({ f: {}, dim: 'k' }); render(); },
  drill(e) {
    store.mark();
    if (S().dim === 'a') Object.assign(S(), { a: e.k, line: cat(e.k), search: '' }); else { S().f[S().dim] = e.k; S().search = ''; }
    nextDim(); render();
  },
  find(e) { const f = found()[e.i]; if (!f) return; store.mark(); select({ ...f.set, eff: null }); go(f.go); },
  eff(e) { S().eff = e.e; render(); },
  cell(e) { const [k, p, r] = JSON.parse(e.k); store.mark(); select({ f: { k, p, r }, line: 'res', dim: 'a' }); go('resultat'); },
  addAction() {
    const s = S();
    if (!SLIDERS.some(([k]) => s.dr[k])) return toast(t('ac.empty'));
    store.mark(); s.acts = [...s.acts, { f: { ...s.f }, ...s.dr }]; s.dr = { p: 0, v: 0, m: 0, t: 0 }; render();
  },
  removeAction(e) { store.mark(); S().acts = S().acts.filter((_, i) => i !== +e.i); render(); },
  resetActions() { store.mark(); Object.assign(S(), { acts: [], dr: { p: 0, v: 0, m: 0, t: 0 }, g: 0 }); render(); },
  copy() { clip(asText()); },
  template() { clip(['Datum\tFakturanr\tKund\tProdukt\tRegion\tTon\tIntäkt\tMaterialkostnad\tFraktkostnad\tProduktionskostnad', '2026-01-15\t1001\tKund A\tAluminium\tVäst\t12,5\t242500\t203750\t2375\t8000'].join('\n')); },
  paste() { const x = $('paste').value; if (x.trim()) openTable(csv(x), t('da.pasted')); },
  load, save: saveFile,
  cancel() { job.imp = null; say(''); },
  demo() { store.mark(); store.setData(sample()); job.imp = null; say(''); },
};
document.addEventListener('click', e => {
  const b = /** @type {HTMLElement} */ (e.target).closest?.('[data-act]');
  if (b instanceof HTMLElement && Object.hasOwn(ACT, b.dataset.act)) ACT[b.dataset.act](b.dataset);
  else if (e.target === $('dialog')) dialog.close();
});
document.addEventListener('change', e => {
  const x = /** @type {any} */ (e.target), i = x.id, d = x.dataset, s = S();
  if (i === 'from' || i === 'to') { store.mark(); s[i] = x.value; if (s.from > s.to) s[i === 'from' ? 'to' : 'from'] = x.value; }
  else if (i === 'cmp') { store.mark(); s.cmp = x.value; }
  else if (i === 'sort') s.sort = x.value;
  else if (i === 'file') { const f = x.files[0]; if (f) openFile(f); x.value = ''; return; }
  else if (i === 'sheet') return openTable(job.imp.sheets[+x.value].rows, job.imp.name, job.imp.sheets, +x.value);
  else if (i === 'mode') job.imp.mode = x.value;
  else if (i === 'unit') { store.mark(); store.patchData({ unit: x.value.trim() || 'enhet' }); }
  else if (i === 'lang') { store.setPrefs({ lang: x.value }); setLang(x.value); settings(); }
  else if (i === 'theme') { store.setPrefs({ theme: x.value }); theme(); }
  else if (d.scope) { store.mark(); if (x.value) s.f = { ...s.f, [d.scope]: x.value }; else delete s.f[d.scope]; }
  else if (d.keyFor) { store.mark(); s.keys = { ...s.keys, [d.keyFor]: x.value }; remember({ keys: { ...store.P.keys, [d.keyFor]: x.value } }); }
  else if (d.cat) { store.mark(); store.patchData({ map: { ...store.D.map, [d.cat]: x.value } }); if (d.cat[0] !== '@') remember({ map: { ...store.P.map, [d.cat]: x.value } }); }
  else if (d.map) job.imp.map[d.map] = +x.value;
  else return;
  render();
});
document.addEventListener('input', e => {
  const x = /** @type {any} */ (e.target), k = x.dataset.sl, s = S();
  if (x.id === 'search') s.search = x.value;
  else if (x.id === 'goal') { const v = parseFloat(x.value); if (isNaN(v)) return; store.mark('goal'); s.goal = Math.min(90, Math.max(-99, v)); }
  else if (k) { store.mark('sl-' + k); const v = Math.min(500, Math.max(-99, parseFloat(x.value) || 0)); if (k === 'g') s.g = v; else s.dr = { ...s.dr, [k]: v }; }
  else return;
  later();
});
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z' || $('dialog').open) return;
  const x = /** @type {any} */ (e.target);
  if (x.matches?.('textarea,input:not([type=range]):not([type=number])')) return;
  e.preventDefault(); ACT[e.shiftKey ? 'redo' : 'undo']();
});
for (const n of ['dragover', 'dragleave', 'drop']) document.addEventListener(n, e => {
  const f = /** @type {DragEvent} */ (e).dataTransfer;
  if (!f?.types.includes('Files')) return;
  e.preventDefault();
  $('drop')?.classList.toggle('over', n === 'dragover');
  if (n === 'drop' && f.files[0]) { if (view() !== 'data') location.hash = 'data'; openFile(f.files[0]); }
});
addEventListener('hashchange', () => { if (view() !== 'data') Object.assign(job, { imp: null, msg: '', link: false }); render(); scrollTo(0, 0); });
addEventListener('error', e => { console.error(e.error); toast(t('err.any'), 'undo', t('undo')); });
addEventListener('unhandledrejection', e => { console.error(e.reason); toast(t('err.any'), 'undo', t('undo')); });
/* Fråga innan fliken stängs om egna siffror finns inlästa. */
addEventListener('beforeunload', e => { if (!store.D.demo && !IS_ARTIFACT) e.preventDefault(); });

/* ---------- Start ---------- */
function start(saved) { if (saved?.S && store.D.demo) store.restore(saved.S); setLang(store.P.lang); theme(); render(); }
const claude = /** @type {any} */ (window).claude;
if (IS_ARTIFACT && claude) {
  claude.use?.('downloads').then(d => { downloads = d; }, () => {});
  /* Bara vyvalen för exemplet följer med vid en ny version, aldrig inlästa siffror. */
  claude.hot?.snapshot?.(() => store.D.demo ? { S: S() } : {});
  if (claude.hot?.ready) claude.hot.ready(start); else start(claude.hot?.data);
} else start();
