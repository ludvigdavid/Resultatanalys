import { explain } from '../core/calc.js';
import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import * as F from '../app/format.js';
import { store, cmp, selNow, selBefore, total, val } from '../app/model.js';
import { track, headline, effHelp } from './parts.js';

const TOP = 12;
export default function forandring() {
  const { S } = store, c1 = selNow(), c0 = selBefore(), T = total(c1), O = total(c0);
  if (!c0.length) return `<h1>${esc(t('ch.none'))}</h1><p>${esc(t('ch.none2'))}</p>`;
  const X = explain(c0, c1), [p0, p1] = cmp();
  let run = O.res;
  const bars = X.effects.map(e => [run, run += e.v]), all = [0, O.res, T.res, ...bars.flat()], lo = Math.min(...all), hi = Math.max(...all);
  const e = X.effects.find(e => e.id === S.eff) || [...X.effects].sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
  const m = e && e.by.length ? Math.abs(e.by[0].v) : 1;
  return `<h1>${esc(headline(O, T, X.effects))}</h1><p>${esc(t('ch.sub', { a: F.pct(O.res, O.int), b: F.pct(T.res, T.int), p0: F.month(p0), p1: F.month(p1), q0: F.month(S.from), q1: F.month(S.to) }))}</p>
  <div class="two"><section class="pan"><h2>${esc(t('ch.title'))}</h2><p class="mut sm">${esc(t('ch.help', { u: F.unit() }))}</p>
  <div class="wf tot"><span>${esc(t('ch.before'))}</span>${track(0, O.res, lo, hi, 'sum')}<span>${F.kr(O.res)}</span></div>
  ${X.effects.map((x, i) => `<button class="wf${x === e ? ' on' : ''}" id="eff-${x.id}" data-act="eff" data-e="${x.id}" aria-pressed="${x === e}"><span>${esc(t('eff.' + x.id))}</span>${track(...bars[i], lo, hi, x.v < 0 ? 'neg' : 'pos')}<span>${F.delta(x.v)}</span></button>`).join('')}
  <div class="wf tot" data-key="after"><span>${esc(t('ch.after'))}</span>${track(0, T.res, lo, hi, 'sum')}<span>${F.kr(T.res)}</span></div>
  ${X.hasVol ? '' : `<p class="sm">${esc(t('ch.novol'))}</p>`}</section>
  ${e ? `<section class="pan"><h2>${esc(t('eff.' + e.id))}: ${F.signed(e.v, F.kr)} ${F.unit()}</h2><p class="mut sm">${esc(effHelp(e.id))}</p>
  <table class="bd"><thead><tr><th>${esc(t('ch.deal'))}</th><th class="x"></th><th>${F.unit()}</th></tr></thead><tbody>${e.by.slice(0, TOP).map(({ cell: c, v }) => `<tr data-key="${esc(c.id)}" data-act="cell" data-k="${esc(c.id)}"><td><button>${esc(val(c.k))}</button><br><span class="mut sm">${esc([c.p, c.r].filter(Boolean).join(', '))}</span></td><td class="x">${track(0, v, -m, m, v < 0 ? 'neg' : 'pos')}</td><td>${F.delta(v)}</td></tr>`).join('')}</tbody></table>
  ${e.by.length > TOP ? `<p class="mut sm">${esc(t('ch.top', { a: TOP, b: e.by.length }))}</p>` : ''}</section>` : ''}</div>`;
}
