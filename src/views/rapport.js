import { TYPES } from '../core/report.js';
import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import { ic } from '../app/icons.js';
import * as F from '../app/format.js';
import { store } from '../app/model.js';
import { opt, track, fold } from './parts.js';
import { an, rowClass, p1, amount, badge, ruleText, ruleActual, gapText, ruleEditor, rowHead, name, pill } from './rparts.js';

let was = false;
/** Bara resultaträkningen, en grupp per resultatnivå. Krav och uppbyggnad finns i panelen som öppnas när man väljer en rad. */
export default function rapport() {
  const { S, R, Q } = store, A = an(), top = A.levels.at(-1) || A.rows.at(-1), sel = A.rows[A.at[S.row]], cmp = Q.cmp >= 0, show = S.show || 'all', enter = sel && !was;
  const rows = A.rows.filter(r => show === 'all' || r.role !== 'row' && (show === 'sum' || r.role === 'level' || r === A.base));
  const groups = rows.reduce((G, r) => { G.at(-1).push(r); if (show !== 'level' && (r.role === 'level' || r === A.base)) G.push([]); return G; }, [[]]).filter(g => g.length);
  was = !!sel;
  const line = r => `<tr data-key="${esc(r.code)}" data-act="row" data-r="${esc(r.code)}" class="${r === A.base || r === top ? 'band' : rowClass(r)}${r === sel ? ' on' : ''}"><td class="cd"><span class="code">${esc(r.code)}</span></td><td class="nm"><button aria-pressed="${r === sel}"><span>${esc(r.label)}</span></button></td><td>${amount(r.v)}</td>${cmp ? `<td class="y">${amount(r.c)}</td><td class="dv">${r.far ? `<b class="${r.d < 0 ? 'neg' : 'pos'}">${r.d < 0 ? '▼' : '▲'} ${F.signed(r.d, amount)}</b>` : F.signed(r.d, amount)}</td>` : ''}<td class="pc">${pill(p1(r.pct), A.status[r.code])}</td></tr>`;
  return `<h1>${esc(t('rp.h1'))}</h1>
  <div class="${sel ? 'two wide' : 'sheet'}"><section class="list"><table id="rp"><thead><tr><th class="nm" colspan="2">${esc(R.cols[Q.col])}</th><th>${esc(Q.unit)}</th>${cmp ? `<th class="y">${esc(R.cols[Q.cmp])}</th><th class="dv">${esc(t('rp.diff'))}</th>` : ''}<th>%</th></tr></thead>${groups.map(g => `<tbody data-key="${esc(g[0].code)}">${g.map(line).join('')}</tbody>`).join('')}</table></section>
  ${sel ? `<div class="scrim" data-act="unrow"></div><aside class="pan side open${enter ? ' in' : ''}" aria-label="${esc(sel.label)}" data-key="side-${esc(sel.code)}">${detail(A, sel)}</aside>` : ''}</div>`;
}
function detail(A, r) {
  const { Q, R } = store, kids = r.kids.map(i => A.rows[i]), rules = A.rules.filter(x => x.row === r.code), typed = A.rules.filter(x => r.type && x.type === r.type);
  const bases = [A.base, A.rows.find(x => x.kids.length && x.v > 0), r.role === 'row' && A.rows[r.parent]].filter((x, i, L) => x && x !== r && x.v && L.indexOf(x) === i);
  let run = 0;
  const bars = kids.map(k => [run, run += k.v]), all = [0, r.v, ...bars.flat()], lo = Math.min(...all), hi = Math.max(...all), pinned = Q.pins.includes(r.code);
  return `<div class="grab"></div><div class="top"><h2>${rowHead(r)}</h2><span class="chips"><button class="icon${pinned ? ' lit' : ''}" data-act="pin" data-r="${esc(r.code)}" aria-pressed="${pinned}" aria-label="${esc(t(pinned ? 'rp.unpin' : 'rp.pin'))}" title="${esc(t(pinned ? 'rp.unpin' : 'rp.pin'))}">${ic('pin')}</button><button class="icon closer" data-act="unrow" aria-label="${esc(t('rp.close'))}">${ic('close')}</button></span></div>
  <div class="big">${amount(r.v)} <small>${esc(Q.unit)}</small></div>
  <dl>${bases.map(b => `<div><dt>${esc(t('rp.of', { b: F.low(b.label) }))}</dt><dd>${p1(r.v / Math.abs(b.v) * 100)}</dd></div>`).join('')}${r.c == null ? '' : `<div><dt>${esc(R.cols[Q.cmp])}</dt><dd>${amount(r.c)} (${F.signed(r.d, amount)}${r.dp == null ? '' : ', ' + F.signed(r.dp, p1)})</dd></div>`}</dl>
  ${rules.map(x => `<div class="rule ${x.status || ''}" data-key="${esc(x.id)}"><div class="chips">${badge(x.status)}<span class="sm">${x.status ? esc(gapText(x)) : ''}</span></div>${ruleEditor(x, 'side')}</div>`).join('')}
  ${rules.length ? '' : `<button class="pri full" data-key="set" data-act="addRule" data-t="row:${esc(r.code)}">${esc(t('rp.addrule'))}</button>`}
  ${kids.length ? fold('parts', t('rp.parts'), kids.map((k, i) => `<button class="wf" data-key="${esc(k.code)}" data-act="row" data-r="${esc(k.code)}"><span>${esc(k.label)}</span>${track(...bars[i], lo, hi, k.v < 0 ? 'neg' : 'pos')}<span>${amount(k.v)}</span></button>`).join(''), { open: true, cls: 'bare' }) : ''}
  ${r.type ? `<label class="gap" data-key="type">${esc(t('rp.type'))}<select id="rtype" data-code="${esc(r.code)}">${TYPES.map(k => opt(k, t('type.' + k), k === r.type)).join('')}</select></label>${typed.map(x => `<p class="sm">${esc(t('rp.typesum', { t: F.low(name(x)) }))}: ${ruleActual(x)}, ${esc(F.low(ruleText(x)))} ${badge(x.status)}</p>`).join('')}` : ''}`;
}
