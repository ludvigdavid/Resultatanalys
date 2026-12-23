import { KEYS, DIMS, groupBy } from '../core/calc.js';
import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import * as F from '../app/format.js';
import { store, now, range, total, dimName, val, accName, distinct } from '../app/model.js';
import { opt } from './parts.js';

const SHOW = 100;
export default function fordelning() {
  const { S } = store, A = now(), shared = Object.entries(A.shared).sort((a, b) => a[1] - b[1]);
  if (!shared.length) return `<h1>${esc(t('al.none'))}</h1><p>${esc(t('al.none2'))}</p>`;
  const d = DIMS.find(d => distinct(A.cells, d) > 1) || 'k';
  const G = [A, ...KEYS.map(k => range(S.from, S.to, Object.fromEntries(shared.map(([a]) => [a, k]))))].map(x => groupBy(x.cells, d));
  const L = [...G[0].keys()].map(k => { const v = G.map(g => total(g.get(k)).res); return { k, v, flip: v.some(x => x < 0) && v.some(x => x >= 0) }; }).sort((a, b) => a.v[0] - b.v[0]);
  const n = L.filter(r => r.flip).length;
  return `<h1>${esc(n ? t('al.flip', { a: n, b: L.length }) : t('al.same'))}</h1><p>${esc(t('al.sub'))}</p>
  <div class="two"><section class="pan"><h2>${esc(t('al.title'))}</h2>${shared.map(([a, x]) => `<div class="row" data-key="${esc(a)}"><span>${esc(accName(a))}<br><span class="mut sm">${F.kr(x)} ${F.unit()}</span></span><select id="key-${esc(a)}" data-key-for="${esc(a)}" aria-label="${esc(t('al.for', { a: accName(a) }))}">${KEYS.map(k => opt(k, t('key.' + k), (S.keys[a] || 'int') === k)).join('')}</select></div>`).join('')}</section>
  <section class="pan"><h2>${esc(t('al.per', { x: F.low(dimName(d)) }))}</h2><p class="mut sm">${esc(t('al.help', { u: F.unit() }))}</p>
  <div class="scroll"><table class="bd"><thead><tr><th>${esc(dimName(d))}</th><th>${esc(t('al.yours'))}</th>${KEYS.map(k => `<th>${esc(t('key.' + k))}</th>`).join('')}</tr></thead><tbody>${L.slice(0, SHOW).map(r => `<tr data-key="${esc(r.k)}" class="${r.flip ? 'on' : ''}"><td>${esc(val(r.k))}</td>${r.v.map((v, i) => `<td class="${v < 0 ? 'neg' : ''}">${i ? F.kr(v) : `<b>${F.kr(v)}</b>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  ${L.length > SHOW ? `<p class="mut sm">${esc(t('ch.top', { a: SHOW, b: L.length }))}</p>` : ''}</section></div>`;
}
