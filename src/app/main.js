import { catOf, DIMS } from '../core/calc.js';
import { csv, decode, parseSIE, guess, findTable, readTable, normalizeSigns } from '../core/parse.js';
import { months } from '../core/dates.js';
import { readXlsx } from '../core/xlsx.js';
import { sample } from '../core/sample.js';
import { parseReport } from '../core/report.js';
import { sampleReport } from '../core/sample-report.js';
import { esc, paint, toast, dialog } from './dom.js';
import { t, setLang, lang } from './i18n.js';
import * as F from './format.js';
import { store, now, total, val, accName, cat, selNow, distinct } from './model.js';
import { opt, setFold } from '../views/parts.js';
import resultat, { found, asText } from '../views/resultat.js';
import forandring from '../views/forandring.js';
import atgarder, { SLIDERS } from '../views/atgarder.js';
import fordelning from '../views/fordelning.js';
import data, { job } from '../views/data.js';
import rapport from '../views/rapport.js';
import dashboard from '../views/dashboard.js';
import krav, { newRuleForm } from '../views/krav.js';
import settings from '../views/settings.js';
import { canUpdate, check, reload, tried, update } from './update.js';
import { ic } from './icons.js';
import tabeller, { quick, tableForCopy } from '../views/tabeller.js';
import { an, codeWidth } from '../views/rparts.js';

/** Två lägen: en färdig rapport med krav, eller transaktioner som går att borra i. */
const MODES = { report: { rapport, dashboard, krav, tabeller, data, settings }, trans: { resultat, forandring, atgarder, fordelning, data, settings } };
const $ = i => /** @type {any} */ (document.getElementById(i));
const S = () => store.S;
const TABS = { report: ['rapport', 'dashboard', 'krav', 'data'], trans: ['resultat', 'forandring', 'atgarder', 'fordelning', 'data'] };
const views = () => MODES[store.mode];
const view = () => { const h = location.hash.slice(1); return Object.hasOwn(views(), h) ? h : Object.keys(views())[0]; };
let downloads = null, before = '';

/* ---------- Rita ---------- */
function bar() {
  const s = S(), M = months(store.D.rows), sel = v => M.map(m => opt(m, F.month(m), m === v)).join('');
  const chips = DIMS.filter(d => s.f[d] != null).map(d => ({ act: 'unfilter', d, x: val(s.f[d]) }));
  if (s.a) chips.push({ act: 'unaccount', d: 'a', x: accName(s.a) });
  return `<details class="pan period"><summary>${esc(t('bar.period', { a: F.month(s.from), b: F.month(s.to), c: t(s.cmp === 'ar' ? 'bar.vyear' : 'bar.vprev') }))}</summary><div class="map"><label>${esc(t('bar.from'))}<select id="from">${sel(s.from)}</select></label><label>${esc(t('bar.to'))}<select id="to">${sel(s.to)}</select></label>
  <label>${esc(t('bar.cmp'))}<select id="cmp">${opt('ar', t('bar.year'), s.cmp === 'ar')}${opt('fore', t('bar.prev'), s.cmp === 'fore')}</select></label></div></details>
  <div class="chips">${chips.map(c => `<button data-act="${c.act}" data-d="${c.d}" aria-label="${esc(t('bar.remove', c))}">${esc(c.x)} ×</button>`).join('')}${chips.length > 1 ? `<button data-act="clear">${esc(t('bar.clear'))}</button>` : ''}</div>`;
}
function render(force = false) {
  const v = view(), D = store.D;
  document.documentElement.lang = lang();
  const trans = store.mode === 'trans';
  if (trans) F.setScale(total(now().cells).int);
  const btn = (act, label, icon = act) => `<button class="icon" data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}">${ic(icon)}</button>`;
  paint($('head'), `<b class="app">${esc(t('title'))}</b><b class="here">${esc(t(v === 'settings' ? 'settings' : v === 'rapport' ? 'rp.h1' : v === 'tabeller' ? 'rp.table' : 'nav.' + v))}</b><span class="chips">${v === 'rapport' ? btn('toTables', t('rp.table'), 'table') : ''}${store.canUndo ? btn('undo', t('undo')) : ''}${store.canRedo ? btn('redo', t('redo')) : ''}${btn('settings', t('settings'))}</span>`);
  $('nav').setAttribute('aria-label', t('nav.label'));
  const tab = v === 'tabeller' ? 'rapport' : v, missed = trans ? 0 : an().rules.filter(r => r.status === 'bad').length;
  paint($('nav'), TABS[store.mode].map(k => `<a href="#${k}" data-key="${k}"${k === tab ? ' aria-current="page"' : ''}><span>${ic(k)}${k === 'krav' && missed ? `<i>${missed}</i>` : ''}</span>${esc(t('nav.' + k))}</a>`).join(''));
  $('bar').hidden = v === 'data' || v === 'settings' || !trans;
  if (trans) paint($('bar'), bar());
  let html;
  try { html = views()[v](); } catch (e) {
    console.error(e);
    html = `<h1>${esc(t('err.view'))}</h1><p>${esc(t('err.view2'))}</p>`;
  }
  if (!trans) $('view').style.setProperty('--code', codeWidth(an()));
  paint($('view'), `<div data-key="${v}">${html}</div>`, force);
  paint($('foot'), esc((trans ? D.demo : store.R.demo) ? t('foot.demo', { f: D.demo ? D.firm : store.R.title }) : t('foot.own')));
}
let queued = false;
const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; render(); }); } };
function go(v) { if (view() === v) render(); else location.hash = v; scrollTo(0, 0); }
function theme() {
  const p = store.P.theme, r = document.documentElement;
  if (p !== 'auto') r.dataset.theme = p; else if (r.dataset.theme === r.dataset.own) delete r.dataset.theme;
  r.dataset.accent = store.P.accent;
  if (p === 'auto') delete r.dataset.own; else r.dataset.own = p;
  const bg = getComputedStyle(document.body).backgroundColor;
  document.querySelectorAll('meta[name=theme-color]').forEach(m => m.setAttribute('content', bg));
}
/* ---------- Läs in ---------- */
const say = (msg, link = false) => { job.msg = msg; job.link = link; render(); $('view').querySelector('.msg')?.scrollIntoView({ block: 'nearest' }); };
function openReport(raw, name) {
  const r = parseReport(raw);
  if (!r) return false;
  store.mark(); store.setReport({ title: name, ...r }); job.imp = null;
  const k = an().rows.filter(x => x.kids.length).length;
  say(`${t('rd.loaded', { n: r.rows.length, k, c: r.cols[store.Q.col] })}${k ? '' : ' ' + t('rd.nosum')}`, true);
  return true;
}
function openTable(raw, name, sheets = null, sheet = 0) {
  if (openReport(raw, name === t('da.pasted') ? '' : name.replace(/\.\w+$/, ''))) return;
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
      const rep = sheets.findIndex(s => s.rows.length < 2000 && parseReport(s.rows));
      const best = rep >= 0 ? rep : sheets.reduce((b, s, i) => s.rows.length > sheets[b].rows.length ? i : b, 0);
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
  const name = store.mode === 'trans' ? `resultatanalys-${S().from}-${S().to}.json` : 'resultatanalys.json', body = store.toFile();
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
const copyRich = ({ html, text }) => {
  if (!window.ClipboardItem || !navigator.clipboard.write) return clip(text);
  navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]).then(() => toast(t('copied')), () => clip(text));
};
const setup = q => { store.mark(); store.patchSetup(q); render(); };
const newId = () => { const L = store.Q.rules.map(r => r.id); let i = L.length + 1; while (L.includes('r' + i)) i++; return 'r' + i; };
const target = v => { const i = v.indexOf(':'); return { [v.slice(0, i)]: v.slice(i + 1) }; };
const round1 = x => Math.round(x * 10) / 10;
/** Nytt krav utgår från dagens nivå, så att man justerar i stället för att börja från noll. */
function addRule(v) {
  const g = target(v), A = an(), x = g.type ? A.types[g.type] : A.rows[A.at[g.row]].v, cost = x < 0 && !A.rows[A.at[g.row]]?.kids.some(i => A.rows[i].v > 0);
  setup({ rules: [...store.Q.rules, { id: newId(), ...g, op: cost ? 'max' : 'min', unit: 'pct', value: round1((cost ? -1 : 1) * (A.share(x) || 0)), tol: store.Q.tol }] });
}
const editTable = p => { const L = store.Q.tables, i = Math.min(S().table, L.length - 1); setup({ tables: L.map((x, j) => j === i ? { ...x, ...(typeof p === 'function' ? p(x) : p) } : x) }); };
const clip = text => navigator.clipboard.writeText(text).then(() => toast(t('copied')), () => toast(t('copy.fail')));

/* ---------- Åtgärder: en tabell, en lyssnare ---------- */
const select = p => Object.assign(S(), { a: null, search: '' }, p);
const nextDim = () => { const C = selNow(); S().dim = DIMS.find(d => S().f[d] == null && distinct(C, d) > 1) || 'v'; };
const remember = p => { if (!store.D.demo) store.setPrefs(p); };
const ACT = {
  undo() { if (store.undo()) render(true); },
  redo() { if (store.redo()) render(true); },
  settings() { if (view() !== 'settings') { before = view(); go('settings'); } },
  back() { go(Object.hasOwn(views(), before) ? before : TABS[store.mode][0]); },
  pref(e) { store.setPrefs({ [e.k]: e.v }); if (e.k === 'lang') setLang(e.v); theme(); render(); },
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
  show(e) { S().show = e.s; render(); },
  row(e) { S().row = e.r; render(); },
  unrow() { S().row = null; render(); },
  open(e) { S().row = e.r; go('rapport'); document.querySelector('#rp tr.on')?.scrollIntoView({ block: 'center' }); },
  toRules() { go('krav'); },
  pin(e) { const p = store.Q.pins; setup({ pins: p.includes(e.r) ? p.filter(x => x !== e.r) : [...p, e.r] }); },
  newRule() { dialog.open(newRuleForm()); },
  addRule(e) {
    const v = e.t || $('newrule').value;
    addRule(v);
    if (!e.t) { dialog.close(); if (view() !== 'krav') go('krav'); setTimeout(() => { const c = [...document.querySelectorAll('.card')].at(-1); if (c instanceof HTMLDetailsElement) { c.open = true; c.scrollIntoView({ block: 'center' }); } }, 50); }
  },
  /** Ett tryck flyttar kravet ett lagom steg: en halv procentenhet, eller ungefär en tiondel av beloppets storlek. */
  step(e) {
    const r = store.Q.rules.find(x => x.id === e.id); if (!r) return;
    const size = Math.max(Math.abs(r.value), Math.abs(an().rules.find(x => x.id === e.id).actual || 0), 10), by = r.unit === 'pct' ? .5 : 10 ** Math.floor(Math.log10(size) - 1 + 1e-9);
    store.mark('step-' + e.id);
    store.patchSetup({ rules: store.Q.rules.map(x => x === r ? { ...r, value: Math.round((r.value + by * +e.by) * 100) / 100 } : x) });
    render(true);
  },
  async checkUpdate() { update.state = 'checking'; render(); await check(); render(); },
  updateNow,
  toTables() { go('tabeller'); },
  toReport2() { go('rapport'); },
  delRule(e) { setup({ rules: store.Q.rules.filter(r => r.id !== e.id) }); },
  quick(e) { editTable({ rows: quick(e.k) }); },
  newTable() { const L = store.Q.tables; store.mark(); store.patchSetup({ tables: [...L, { name: `${t('tb.pick')} ${L.length + 1}`, rows: quick('level'), cols: ['amt', 'pct'] }] }); S().table = L.length; render(true); },
  delTable() { const i = S().table; store.mark(); store.patchSetup({ tables: store.Q.tables.filter((_, j) => j !== i) }); S().table = 0; render(true); },
  copyTable() { copyRich(tableForCopy()); },
  toTrans() { store.mark(); store.setMode('trans'); job.msg = ''; go('resultat'); },
  toReport() { store.mark(); store.setMode('report'); job.msg = ''; go('rapport'); },
  demoReport() { store.mark(); store.setReport(sampleReport()); job.imp = null; say(''); },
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
  else if (d.scope) { store.mark(); if (x.value) s.f = { ...s.f, [d.scope]: x.value }; else delete s.f[d.scope]; }
  else if (d.keyFor) { store.mark(); s.keys = { ...s.keys, [d.keyFor]: x.value }; remember({ keys: { ...store.P.keys, [d.keyFor]: x.value } }); }
  else if (d.cat) { store.mark(); store.patchData({ map: { ...store.D.map, [d.cat]: x.value } }); if (d.cat[0] !== '@') remember({ map: { ...store.P.map, [d.cat]: x.value } }); }
  else if (d.rule) {
    let v = x.value;
    if (d.f === 'value' || d.f === 'tol') { v = parseFloat(v); if (isNaN(v)) return render(true); if (d.f === 'tol') v = Math.max(0, v); }
    const A = an();
    return setup({ rules: store.Q.rules.map(r => {
      if (r.id !== d.rule) return r;
      if (d.f === 'target') { const { row: _r, type: _t, ...rest } = r; return { ...rest, ...target(v) }; }
      const n = { ...r, [d.f]: v };
      if (d.f === 'unit') { const B = Math.abs((A.rows[A.at[r.base]] || A.base).v) / 100, k = v === 'amt' ? B : 1 / B; n.value = v === 'amt' ? Math.round(r.value * k) : round1(r.value * k); n.tol = v === 'amt' ? Math.round(r.tol * k) : round1(r.tol * k); }
      return n;
    }) });
  }
  else if (d.q) {
    const k = d.q, v = x.value;
    if (k === 'base' || k === 'unit') return setup({ [k]: v.trim() });
    if (k === 'col') return setup({ col: +v, cmp: store.Q.cmp === +v ? -1 : store.Q.cmp });
    if (k === 'cmp') return setup({ cmp: +v });
    const n = Math.max(0, parseFloat(v)); if (isNaN(n)) return render(true);
    return setup(k === 'tol' ? { tol: n } : { thr: { ...store.Q.thr, [k]: n } });
  }
  else if (i === 'rtype') return setup({ types: { ...store.Q.types, [d.code]: x.value } });
  else if (i === 'table') { s.table = +x.value; return render(true); }
  else if (i === 'tname') return editTable({ name: x.value.trim() });
  else if (d.tcol) return editTable(T => ({ cols: x.checked ? [...T.cols, d.tcol] : T.cols.filter(c => c !== d.tcol) }));
  else if (d.trow) return editTable(T => ({ rows: x.checked ? [...T.rows, d.trow] : T.rows.filter(c => c !== d.trow) }));
  else if (d.map) job.imp.map[d.map] = +x.value;
  else return;
  render();
});
document.addEventListener('toggle', e => { const d = /** @type {HTMLDetailsElement} */ (e.target); if (d.dataset?.fold) setFold(d.dataset.fold, d.open); }, true);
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
/* Safari på iPhone kan rulla sidan bakom en panel trots overflow:hidden. Släpp bara igenom drag som panelen själv kan ta emot. */
const small = matchMedia('(max-width:900px)');
let touchY = 0, pull = 0;
document.addEventListener('touchstart', e => { touchY = e.touches[0].clientY; }, { passive: true });
/* Dra panelen nedåt för att stänga den, som i andra appar på telefonen. */
for (const n of ['touchend', 'touchcancel']) document.addEventListener(n, () => {
  const panel = /** @type {HTMLElement} */ (document.querySelector('.side.open')), far = pull > 90;
  if (pull && panel) { panel.style.transition = 'transform .25s cubic-bezier(.32,.72,0,1)'; panel.style.transform = far ? 'translateY(100%)' : ''; if (far) setTimeout(ACT.unrow, 180); }
  pull = 0;
});
document.addEventListener('touchmove', e => {
  const panel = $('dialog').open ? $('dialog') : small.matches && document.querySelector('.side.open');
  if (!panel || e.touches.length > 1) return;
  const dy = touchY - e.touches[0].clientY, room = panel.scrollHeight - panel.clientHeight;
  touchY = e.touches[0].clientY;
  const inside = panel.contains(/** @type {Node} */ (e.target)), own = inside && !pull && (dy < 0 ? panel.scrollTop > 0 : panel.scrollTop < room - 1);
  if (own || !e.cancelable) return;
  e.preventDefault();
  if (inside && panel !== $('dialog') && panel.scrollTop <= 0) { pull = Math.max(0, pull - dy); panel.style.transition = 'none'; panel.style.transform = pull ? `translateY(${pull}px)` : ''; }
}, { passive: false });
const scrolled = () => document.querySelector('header').classList.toggle('scrolled', scrollY > 40);
addEventListener('scroll', scrolled, { passive: true });
small.addEventListener('change', () => render());
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S().row && !$('dialog').open) ACT.unrow(); });
addEventListener('hashchange', () => { if (view() !== 'data') Object.assign(job, { imp: null, msg: '', link: false }); render(); scrollTo(0, 0); });
addEventListener('error', e => { console.error(e.error); toast(t('err.any'), 'undo', t('undo')); });
addEventListener('unhandledrejection', e => { console.error(e.reason); toast(t('err.any'), 'undo', t('undo')); });
/* Fråga innan fliken stängs om egna siffror finns inlästa. */
addEventListener('beforeunload', e => { if (!updating && !(store.D.demo && store.R.demo) && !IS_ARTIFACT) e.preventDefault(); });

/* ---------- Uppdatering ---------- */
/* Som i Lirakorpen: kollas vid start, när appen öppnas igen och var tionde minut. Omladdningen sker av sig själv när inget pågår,
   annars visas en knapp. Det som är inläst följer med i sessionStorage och tas bort därifrån direkt efteråt. */
let updating = false;
const CARRY = 'resultatanalys.carry';
function updateNow() {
  try { sessionStorage.setItem(CARRY, store.pack()); } catch { return toast(t('up.big')); }
  updating = true; reload();
}
const idle = () => store.D.demo && store.R.demo && !store.canUndo && !S().row && !job.imp && !$('dialog').open && !document.activeElement?.matches('input,select,textarea');
let checked = 0;
async function autoUpdate() {
  if (Date.now() - checked < 60e3) return;
  checked = Date.now();
  if (!await check() || tried()) return;
  if (idle()) updateNow(); else toast(t('up.new', { v: update.version }), 'updateNow', t('up.now'));
}
if (canUpdate) {
  autoUpdate(); setInterval(autoUpdate, 10 * 60e3);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') autoUpdate(); });
  addEventListener('pageshow', e => { if (e.persisted) autoUpdate(); });
}

/* ---------- Start ---------- */
/* Laddningssidan tonas bort av CSS, så den kan aldrig fastna. Här städas den bara undan. */
$('splash').addEventListener('animationend', e => { if (e.target === $('splash')) $('splash').remove(); });
function start(saved) {
  try { const c = sessionStorage.getItem(CARRY); if (c) { sessionStorage.removeItem(CARRY); store.unpack(c); } } catch { /* lagringen är blockerad: börja med exemplet */ }
  if (saved?.S) { store.restore(saved.S, saved.Q); if (saved.mode === 'trans') store.setMode('trans'); } setLang(store.P.lang); theme(); render(); }
const claude = /** @type {any} */ (window).claude;
if (IS_ARTIFACT && claude) {
  claude.use?.('downloads').then(d => { downloads = d; }, () => {});
  /* Bara vyvalen för exemplet följer med vid en ny version, aldrig inlästa siffror. */
  claude.hot?.snapshot?.(() => store.D.demo && store.R.demo ? { S: S(), Q: store.Q, mode: store.mode } : {});
  if (claude.hot?.ready) claude.hot.ready(start); else start(claude.hot?.data);
} else start();
