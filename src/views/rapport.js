import { TYPES } from '../core/report.js';
import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import * as F from '../app/format.js';
import { store } from '../app/model.js';
import { opt, track } from './parts.js';
import { an, rowClass, p1, amount, badge, ruleText, ruleActual, gapText, ruleFields, baseName, rowHead, name } from './rparts.js';

const main = A => A.levels.at(-1) || A.rows.at(-1);
export default function rapport() {
  const { S, R, Q } = store, A = an(), top = main(A), sel = A.rows[A.at[S.row]] || top, cmp = Q.cmp >= 0;
  const rows = A.rows.filter(r => S.show === 'all' || r.role !== 'row' && (S.show === 'sum' || r.role === 'level' || r === A.base));
  const lead = Object.fromEntries(A.rules.filter(r => r.row).map(r => [r.row, r]).reverse());
  return `<h1>${esc(t(top.pct == null ? 'rp.head0' : 'rp.head', { l: top.label, v: amount(top.v), u: Q.unit, p: p1(top.pct), b: baseName() }))}</h1><p>${esc(t('rp.sub'))}</p>
  <div class="two wide"><section class="pan"><h2>${esc(R.title || t('nav.rapport'))}</h2>
  <div class="seg">${[['all', 'rp.all'], ['sum', 'rp.sums'], ['level', 'rp.levels']].map(([k, l]) => `<button id="show-${k}" data-act="show" data-s="${k}" aria-pressed="${S.show === k}">${esc(t(l))}</button>`).join('')}</div>
  <table id="rp"><thead><tr><th>${esc(t('pl.row'))}</th><th>${esc(R.cols[Q.col])}<br>${esc(Q.unit)}</th><th>${esc(t('rp.share', { b: baseName() }))}</th>${cmp ? `<th class="y">${esc(R.cols[Q.cmp])}</th><th>${esc(t('rp.diff'))}</th>` : `<th class="y">${esc(t('rp.rule'))}</th>`}<th><span class="sr">${esc(t('rp.status'))}</span></th></tr></thead><tbody>
  ${rows.map(r => `<tr data-key="${esc(r.code)}" data-act="row" data-r="${esc(r.code)}" class="${r === A.base || r === top ? 'band' : rowClass(r)}${r === sel ? ' on' : ''}"><td><button aria-pressed="${r === sel}">${rowHead(r)}</button></td><td>${amount(r.v)}</td><td class="pc">${p1(r.pct)}</td>${cmp ? `<td class="y">${amount(r.c)}</td><td>${r.far ? `<b class="${r.d < 0 ? 'neg' : 'pos'}">${r.d < 0 ? '▼' : '▲'} ${F.signed(r.d, amount)}</b>` : F.signed(r.d, amount)}</td>` : `<td class="y">${lead[r.code] ? esc(ruleText(lead[r.code])) : ''}</td>`}<td>${badge(A.status[r.code], true)}</td></tr>`).join('')}</tbody></table></section>
  <aside class="pan side${S.row ? ' open' : ''}" data-key="side-${esc(sel.code)}">${detail(A, sel)}</aside></div>`;
}
function detail(A, r) {
  const { Q, R } = store, kids = r.kids.map(i => A.rows[i]), parent = A.rows[r.parent], rules = A.rules.filter(x => x.row === r.code), typed = A.rules.filter(x => r.type && x.type === r.type);
  const bases = [A.base, A.rows.find(x => x.kids.length && x.v > 0), r.role === 'row' && parent].filter((x, i, L) => x && x !== r && x.v && L.indexOf(x) === i);
  let run = 0;
  const bars = kids.map(k => [run, run += k.v]), all = [0, r.v, ...bars.flat()], lo = Math.min(...all), hi = Math.max(...all);
  const pinned = Q.pins.includes(r.code);
  return `<button class="closer" data-act="unrow">${esc(t('rp.close'))}</button><h2>${rowHead(r)}</h2><div class="big">${amount(r.v)} <small>${esc(Q.unit)}</small></div>${badge(A.status[r.code])}
  <h3>${esc(t('rp.margins'))}</h3><dl>${bases.map(b => `<div><dt>${esc(t('rp.of', { b: F.low(b.label) }))}</dt><dd>${p1(r.v / Math.abs(b.v) * 100)}</dd></div>`).join('')}${r.c == null ? '' : `<div><dt>${esc(R.cols[Q.cmp])}</dt><dd>${amount(r.c)} (${F.signed(r.d, amount)}${r.dp == null ? '' : ', ' + F.signed(r.dp, p1)})</dd></div>`}</dl>
  ${rules.map(x => `<div class="rule" data-key="${esc(x.id)}"><p><b>${esc(ruleText(x))}</b> ${badge(x.status)}<br><span class="mut sm">${x.status ? esc(gapText(x)) : ''}</span></p><div class="map">${ruleFields(x, 'side')}</div><button data-act="delRule" data-id="${esc(x.id)}">${esc(t('kr.remove'))}</button></div>`).join('')}
  <div class="chips" data-key="tools"><button class="pri" data-act="addRule" data-t="row:${esc(r.code)}">${esc(t('rp.addrule'))}</button><button data-act="pin" data-r="${esc(r.code)}">${esc(t(pinned ? 'rp.unpin' : 'rp.pin'))}</button></div>
  ${kids.length ? `<h3>${esc(t('rp.parts'))}</h3>${kids.map((k, i) => `<button class="wf" data-key="${esc(k.code)}" data-act="row" data-r="${esc(k.code)}"><span>${esc(k.label)}</span>${track(...bars[i], lo, hi, k.v < 0 ? 'neg' : 'pos')}<span>${amount(k.v)}</span></button>`).join('')}<div class="wf tot"><span>${esc(r.label)}</span>${track(0, r.v, lo, hi, 'sum')}<span>${amount(r.v)}</span></div>` : ''}
  ${r.type ? `<label class="gap" data-key="type">${esc(t('rp.type'))}<select id="rtype" data-code="${esc(r.code)}">${TYPES.map(k => opt(k, t('type.' + k), k === r.type)).join('')}</select></label>${typed.map(x => `<p class="sm">${esc(t('rp.typesum', { t: F.low(name(x)) }))}: ${ruleActual(x)}, ${esc(F.low(ruleText(x)))} ${badge(x.status)}</p>`).join('')}` : ''}`;
}
