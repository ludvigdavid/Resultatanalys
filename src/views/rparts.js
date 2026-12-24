/** Gemensamt för vyerna som visar en färdig resultaträkning. */
import { analyse } from '../core/report.js';
import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import * as F from '../app/format.js';
import { store } from '../app/model.js';
import { opt } from './parts.js';
import { ic } from '../app/icons.js';

let forR = null, forQ = null, res = null;
/** @returns {ReturnType<typeof analyse>} */
export function an() {
  if (forR !== store.R || forQ !== store.Q) { forR = store.R; forQ = store.Q; res = analyse(forR, forQ); }
  return res;
}
export const dec = x => Number.isInteger(x) || Math.abs(x) >= 1000 ? 0 : 1;
export const amount = x => F.n(x, dec(Math.round(x * 10) / 10));
export const p1 = x => x == null ? '–' : F.pct(x, 100);
export const unitOf = r => r.unit === 'pct' ? '%' : store.Q.unit;
export const baseName = (r = {}) => { const A = an(); return F.low((A.rows[A.at[r.base]] || A.base).label); };
export const name = r => r.type ? t('type.' + r.type) : an().rows[an().at[r.row]]?.label || r.row;
export const ruleText = r => `${t('op.' + r.op)} ${F.n(r.value, dec(r.value))} ${unitOf(r)}`;
export const ruleActual = r => r.actual == null ? '–' : r.unit === 'pct' ? p1(r.actual) : `${amount(r.actual)} ${store.Q.unit}`;
export const gapText = r => r.status === 'ok' ? t('rp.room', { x: F.n(-r.miss * (r.unit === 'pct' ? Math.abs(baseValue(r)) / 100 : 1)), u: store.Q.unit }) : t(r.op === 'max' ? 'rp.over' : 'rp.gap', { x: F.n(r.gap), u: store.Q.unit });
const baseValue = r => { const A = an(); return (A.rows[A.at[r.base]] || A.base).v; };
const MARK = { ok: '✓', warn: '!', bad: '✕' };
/** Tecken och text, aldrig bara färg. */
export const badge = (s, short = false) => s ? `<span class="badge ${s}"><b aria-hidden="true">${MARK[s]}</b>${short ? `<span class="sr">${esc(t('st.' + s))}</span>` : esc(t('st.' + s))}</span>` : '';
/** Alla valbara mål för ett krav, grupperade. */
export function targets(sel) {
  const A = an(), g = (k, L) => L.length ? `<optgroup label="${esc(t('gr.' + k))}">${L.join('')}</optgroup>` : '';
  return ['level', 'sum', 'memo'].map(k => g(k, A.rows.filter(r => r.role === k).map(r => opt('row:' + r.code, `${r.code} ${r.label}`, sel === 'row:' + r.code)))).join('')
    + g('type', Object.keys(A.types).map(k => opt('type:' + k, t('type.' + k), sel === 'type:' + k)))
    + g('row', A.rows.filter(r => r.role === 'row').map(r => opt('row:' + r.code, `${r.code} ${r.label}`, sel === 'row:' + r.code)));
}
/** Redigera ett krav: värdet framme, resten bakom "Fler val". Samma i radens panel och på kravsidan. */
export function ruleEditor(r, where) {
  const id = `${where}-${esc(r.id)}`, d = k => `id="${id}-${k}" data-rule="${esc(r.id)}" data-f="${k}"`;
  const step = (by, label, icon) => `<button data-act="step" data-id="${esc(r.id)}" data-by="${by}" aria-label="${esc(t(label))}">${ic(icon)}</button>`;
  return `<div class="stepper">${step(-1, 'rp.less', 'minus')}<label><span>${esc(t('op.' + r.op))}</span><input ${d('value')} type="number" step="any" inputmode="decimal" value="${r.value}" aria-label="${esc(t('kr.value'))}"><span>${esc(unitOf(r))}</span></label>${step(1, 'rp.plus', 'plus')}</div>
  <details class="more" data-key="more-${esc(r.id)}"><summary>${esc(t('rp.more'))}</summary><div class="map"><label>${esc(t('kr.op'))}<select ${d('op')}>${['min', 'max'].map(o => opt(o, t('op.' + o), r.op === o)).join('')}</select></label>
  <label>${esc(t('kr.unit'))}<select ${d('unit')}>${opt('pct', t('kr.pct', { b: baseName(r) }), r.unit === 'pct')}${opt('amt', store.Q.unit, r.unit === 'amt')}</select></label>
  <label>${esc(t('kr.tol'))}<input ${d('tol')} type="number" step="any" min="0" inputmode="decimal" value="${r.tol}"></label></div><button data-act="delRule" data-id="${esc(r.id)}">${esc(t('kr.remove'))}</button></details>`;
}
export const rowClass = r => r.role === 'row' ? 'leaf' : r.role;
/** Kod i en ruta och namn bredvid. Rutan är lika bred överallt: den längsta koden i rapporten bestämmer (se codeWidth). */
export const rowHead = r => `<span class="rh"><span class="code" title="${esc(r.code)}">${esc(r.code)}</span> <span>${esc(r.label)}</span></span>`;
/** Marginalen, med tonad bakgrund och tecken när raden har ett krav. */
export const pill = (x, s) => s ? `<span class="pill ${s}"><i aria-hidden="true">${{ ok: '✓', warn: '!', bad: '✕' }[s]}</i>${x}<span class="sr"> ${esc(t('st.' + s))}</span></span>` : x;
export const codeWidth = A => Math.min(7, Math.max(3, ...A.rows.map(r => r.code.length)));
/** Stapel med kravstreck. */
export function meter(x, lo, hi, color, mark) {
  const w = v => Math.min(100, Math.max(0, (v - lo) / ((hi - lo) || 1) * 100));
  return `<span class="trk"><i style="left:${w(Math.min(0, x)).toFixed(1)}%;width:${(w(Math.max(0, x)) - w(Math.min(0, x))).toFixed(1)}%;background:var(--${color})"></i>${lo < 0 ? `<u style="left:${w(0).toFixed(1)}%"></u>` : ''}${mark == null ? '' : `<em style="left:${w(mark).toFixed(1)}%"></em>`}</span>`;
}
export const color = s => ({ ok: 'ok', warn: 'warn', bad: 'neg' })[s] || 'sum';
