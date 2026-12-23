import { LINES, DIMS, pick, simulate, breakEvenVolume, priceForMargin } from '../core/calc.js';
import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import * as F from '../app/format.js';
import { store, now, total, dimName, scope } from '../app/model.js';
import { opt } from './parts.js';

export const SLIDERS = [['p', -20, 20], ['v', -50, 50], ['m', -20, 20], ['t', -50, 50]];
const text = a => SLIDERS.filter(([k]) => a[k]).map(([k]) => `${F.low(t('ac.' + k))} ${F.signed(a[k], x => F.n(x, 1))} %`).join(', ') || t('ac.nochange');
const slider = (id, lo, hi, v) => `<div class="sl"><label for="num-${id}">${esc(t('ac.' + id))}, %</label><input type="range" id="rng-${id}" data-sl="${id}" min="${lo}" max="${hi}" step="0.5" value="${v}" aria-label="${esc(t('ac.' + id))}"><input type="number" id="num-${id}" data-sl="${id}" min="-99" max="500" step="0.5" value="${v}" inputmode="decimal"></div>`;

export default function atgarder() {
  const { S } = store, C = now().cells, N = simulate(C, [...S.acts, { f: S.f, ...S.dr }], S.g), base = total(pick(simulate(C, S.acts, S.g), S.f));
  const A = total(C), B = total(N), a = total(pick(C, S.f)), b = total(pick(N, S.f));
  const be = S.dr.p > 0 ? breakEvenVolume(base, S.dr.p) : null, need = priceForMargin(base, S.goal);
  const pickers = DIMS.map(d => { const L = [...new Set(C.map(c => c[d]))].filter(Boolean).sort((x, y) => x.localeCompare(y, 'sv')); return L.length ? `<label>${esc(dimName(d))}<select id="sc-${d}" data-scope="${d}">${opt('', t('ac.all'), S.f[d] == null)}${L.map(x => opt(x, x, S.f[d] === x)).join('')}</select></label>` : ''; }).join('');
  return `<h1>${esc(t('ac.title'))}</h1><p>${esc(t('ac.sub'))}</p>
  <div class="two"><section class="pan"><h2>${esc(t('ac.action'))}</h2><div class="map">${pickers}</div>${SLIDERS.map(([k, lo, hi]) => slider(k, lo, hi, S.dr[k])).join('')}
  <div class="chips"><button class="pri" data-act="addAction">${esc(t('ac.add'))}</button><button data-act="resetActions">${esc(t('ac.reset'))}</button></div>
  <div id="acts"${S.acts.length ? '' : ' hidden'}><h3>${esc(t('ac.list'))}</h3>${S.acts.map((x, i) => `<div class="row"><span>${esc(scope(x.f))}<br><span class="mut sm">${esc(text(x))}</span></span><button data-act="removeAction" data-i="${i}">${esc(t('ac.remove'))}</button></div>`).join('')}</div>
  <h3>${esc(t('whole'))}</h3>${slider('g', -30, 30, S.g)}</section>
  <section class="pan"><h2>${esc(t('ac.company'))}</h2><div class="big">${F.delta(B.res - A.res)} <small>${F.unit()}</small></div><p>${esc(t('ac.from', { a: F.short(A.res), b: F.short(B.res), c: F.pct(A.res, A.int), d: F.pct(B.res, B.int) }))}</p>
  <h3>${esc(scope(S.f))}</h3><table class="bd"><thead><tr><th>${F.unit()}</th><th>${esc(t('ac.today'))}</th><th>${esc(t('ac.after'))}</th><th>${esc(t('pl.diff'))}</th></tr></thead><tbody>${LINES.map(({ id, sum }) => `<tr class="${sum ? 'tot' : ''}"><td>${esc(t('line.' + id))}</td><td>${F.kr(a[id])}</td><td>${F.kr(b[id])}</td><td>${F.delta(b[id] - a[id])}</td></tr>`).join('')}<tr><td>${esc(t('ac.margin'))}</td><td class="pc">${F.pct(a.res, a.int)}</td><td class="pc">${F.pct(b.res, b.int)}</td><td></td></tr></tbody></table>
  <div id="be"${be == null ? ' hidden' : ''}><h3>${esc(t('ac.be'))}</h3><p>${be == null ? '' : esc(t('ac.be2', { v: F.n(-be, 1), p: F.n(S.dr.p, 1) }))}</p></div>
  <h3>${esc(t('ac.need'))}</h3><div class="chips"><label>${esc(t('ac.goal'))}<input id="goal" type="number" step="0.5" min="-99" max="90" value="${S.goal}" inputmode="decimal"></label><p class="grow">${esc(need == null || !isFinite(need) ? t('ac.cant') : t(need >= 0 ? 'ac.up' : 'ac.down', { x: F.n(Math.abs(need), 1) }))}</p></div>
  <p class="mut sm">${esc(t('ac.note'))}</p></section></div>`;
}
