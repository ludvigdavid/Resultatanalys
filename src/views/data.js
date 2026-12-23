import { CATS } from '../core/calc.js';
import { FIELDS } from '../core/parse.js';
import { months } from '../core/dates.js';
import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import * as F from '../app/format.js';
import { store, accName, cat } from '../app/model.js';
import { opt } from './parts.js';

/** Läget för pågående inläsning. Hör till den här vyn och nollställs när man lämnar den. */
export const job = { imp: null, msg: '', link: false };

function mode() {
  return `<label class="gap">${esc(t('da.mode'))}<select id="mode">${(store.D.demo ? ['ny'] : ['ny', 'saknas', 'alla']).map(m => opt(m, t('mode.' + m), job.imp.mode === m)).join('')}</select></label>
  <div class="chips"><button class="pri" data-act="load">${esc(t('da.load'))}</button><button data-act="cancel">${esc(t('da.cancel'))}</button></div>`;
}
function pending() {
  const { sie, T, map, name, sheets, sheet } = job.imp;
  if (sie) return `<h3>${esc(sie.firm || name)}</h3><p>${[t('da.sie', { n: F.n(sie.rows.length) }), sie.financial ? t('da.sie8', { n: F.n(sie.financial) }) : '', sie.skipped ? t('da.sieskip', { n: F.n(sie.skipped) }) : ''].map(esc).join(' ')}</p>${mode()}`;
  const head = T.rows[0].slice(0, 200);
  return `<h3>${esc(t('da.map'))}</h3>${sheets ? `<label class="gap">${esc(t('da.sheet'))}<select id="sheet">${sheets.map((s, i) => opt(i, s.name, i === sheet)).join('')}</select></label>` : ''}<p class="sm">${esc(t('da.map2', { n: F.n(T.rows.length - 1), f: name }))}</p>
  <div class="map">${FIELDS.map(([f]) => `<label>${esc(t('f.' + f))}<select id="map-${f}" data-map="${f}">${opt(-1, t('da.nocol'), !(map[f] >= 0))}${head.map((c, i) => opt(i, String(c).trim() || t('da.col', { n: i + 1 }), map[f] === i)).join('')}</select></label>`).join('')}</div>${mode()}`;
}
const status = () => `<div class="msg" role="status"${job.msg ? '' : ' hidden'}>${esc(job.msg)}${job.link ? ` <a href="#${store.mode === 'trans' ? 'resultat' : 'rapport'}">${esc(t('ok.show'))}</a>` : ''}</div>`;
const drop = (label = t('da.pick')) => `<div class="drop" id="drop"><label class="file"><span class="btn">${esc(t('rd.choose'))}</span><span>${esc(label)}</span><input type="file" id="file" accept=".xlsx,.xls,.csv,.txt,.tsv,.se,.si,.sie,.json"></label></div>`;
function report() {
  const { R, Q } = store;
  return `<h1>${esc(t('nav.data'))}</h1>${status()}
  <div class="two"><section class="pan"><h2>${esc(t('rd.load'))}</h2><p>${esc(t('rd.paste2'))}</p><textarea id="paste" rows="3" placeholder="${esc(t('rd.ph'))}" aria-label="${esc(t('da.paste1'))}"></textarea><button class="pri full" data-act="paste">${esc(t('da.load'))}</button>
  ${drop(t('rd.drop'))}${job.imp ? `<div data-key="pending">${pending()}</div>` : ''}<p class="mut sm">${esc(t('rd.sub'))}</p></section>
  <section class="pan"><h2>${esc(t('rd.title'))}</h2><p><b>${esc(R.title || t('nav.rapport'))}</b><br><span class="mut sm">${esc(t('rd.info', { n: R.rows.length, c: R.cols[Q.col] }))} ${R.demo ? esc(t('da.demo')) : ''}</span></p>
  <div class="chips"><button data-act="save">${esc(t('da.save'))}</button>${R.demo ? '' : `<button data-act="demoReport">${esc(t('da.back'))}</button>`}</div>
  <details class="more" data-key="fmt"><summary>${esc(t('rd.what'))}</summary><p>${esc(t('rd.what2'))}</p><button data-act="toTrans">${esc(t('rd.trans'))}</button></details></section></div>`;
}
export default function data() {
  if (store.mode === 'report') return report();
  const { D } = store, M = months(D.rows), net = {};
  for (const r of D.rows) net[r.a] = (net[r.a] || 0) + r.x;
  return `<h1>${esc(t('da.title'))}</h1><p>${esc(t('da.sub'))}</p>
  ${status()}
  <div class="two"><section class="pan"><h2>${esc(t('da.file'))}</h2>${drop()}
  ${job.imp ? `<div data-key="pending">${pending()}</div>` : `<div data-key="help"><h3>${esc(t('da.what'))}</h3><p>${esc(t('da.what2'))}</p><button data-act="template">${esc(t('da.tmpl'))}</button></div>`}
  <h3>${esc(t('da.paste'))}</h3><textarea id="paste" rows="4" aria-label="${esc(t('da.paste1'))}"></textarea><button data-act="paste">${esc(t('da.paste2'))}</button></section>
  <section class="pan"><h2>${esc(D.firm || t('company'))}</h2><p>${esc(t('da.rows', { n: F.n(D.rows.length), a: F.month(M[0]), b: F.month(M.at(-1)) }))} ${D.demo ? esc(t('da.demo')) : ''}</p>
  <div class="chips"><button data-act="toReport">${esc(t('rd.report'))}</button><button data-act="save">${esc(t('da.save'))}</button>${D.demo ? '' : `<button data-act="demo">${esc(t('da.back'))}</button>`}</div><p class="mut sm gap">${esc(t('da.save2'))}</p>
  <label class="gap">${esc(t('da.unit'))}<input id="unit" value="${esc(D.unit)}" maxlength="20"></label>
  <h3>${esc(t('da.acc'))}</h3><p class="mut sm">${esc(t('da.acc2'))}</p>
  ${Object.keys(net).sort().slice(0, 400).map(a => `<div class="row" data-key="${esc(a)}"><span>${esc(accName(a))}<br><span class="mut sm">${F.full(net[a])} ${esc(t('unit.1'))}</span></span><select id="cat-${esc(a)}" data-cat="${esc(a)}" aria-label="${esc(t('da.asfor', { a: accName(a) }))}">${CATS.map(c => opt(c, t('cat.' + c), cat(a) === c)).join('')}</select></div>`).join('')}</section></div>`;
}
