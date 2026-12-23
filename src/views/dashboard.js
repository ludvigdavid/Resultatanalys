import { RANK } from '../core/report.js';
import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import * as F from '../app/format.js';
import { store } from '../app/model.js';
import { an, p1, amount, badge, ruleText, ruleActual, name, baseName, meter, color } from './rparts.js';

const strict = L => L.sort((a, b) => RANK[b.status] - RANK[a.status])[0];
export default function dashboard() {
  const { Q, R } = store, A = an(), judged = A.rules.filter(r => r.status), missed = judged.filter(r => r.status !== 'ok').sort((a, b) => b.gap - a.gap);
  const pins = Q.pins.map(k => A.rows[A.at[k]]).filter(Boolean).map(r => ({ r, u: strict(A.rules.filter(x => x.row === r.code && x.status)) }));
  const mark = u => u && u.unit === 'pct' && !u.base ? (u.op === 'max' ? -u.value : u.value) : null, all = pins.flatMap(x => [x.r.pct || 0, mark(x.u) ?? 0]), lo = Math.min(0, ...all), hi = Math.max(1, ...all) * 1.05;
  const costs = Object.entries(A.types).filter(([k, v]) => k !== 'rev' && v < 0).map(([k, v]) => ({ k, p: -A.share(v), rule: strict(A.rules.filter(x => x.type === k && x.op === 'max' && x.unit === 'pct' && x.status && !x.base)) })).sort((x, y) => y.p - x.p), c = Math.max(1, ...costs.flatMap(x => [x.p, x.rule?.value ?? 0]));
  const far = A.rows.filter(r => r.far && r.role === 'row').sort((x, y) => x.d - y.d), m = Math.max(1, ...far.map(x => Math.abs(x.d)));
  const line = (key, act, label, bar, val, st) => `<button class="wf st" data-key="${esc(key)}" ${act}><span>${esc(label)}</span>${bar}<span>${val} ${badge(st, true)}</span></button>`;
  return `<h1>${esc(!judged.length ? t('nav.dashboard') : missed.length ? t('db.bad', { n: missed.length, m: judged.length }) : t('db.ok', { m: judged.length }))}</h1>
  <div class="two"><div class="stack">${judged.length ? `<section class="pan"${missed.length ? '' : ' hidden'}><h2>${esc(t('db.act'))}</h2>${missed.map(r => `<button class="todo" data-key="${esc(r.id)}" ${r.row ? `data-act="open" data-r="${esc(r.row)}"` : 'data-act="toRules"'}><b>${esc(name(r))}</b>${badge(r.status)}<span class="mut sm">${esc(ruleActual(r))}, ${esc(F.low(ruleText(r)))}</span></button>`).join('')}</section>`
    : `<section class="pan"><h2>${esc(t('kr.empty'))}</h2><p>${esc(t('kr.empty2'))}</p><button class="pri full" data-act="newRule">${esc(t('kr.new'))}</button></section>`}
  ${Q.cmp < 0 ? '' : `<section class="pan"><h2>${esc(t('db.dev'))}</h2><p class="mut sm">${esc(t('db.dev2', { c: R.cols[Q.cmp] }))}</p>${far.length ? [...far.filter(r => r.d < 0).slice(0, 5), ...far.filter(r => r.d > 0).slice(-3)].map(r => line(r.code, `data-act="open" data-r="${esc(r.code)}"`, r.label, meter(r.d, -m, m, r.d < 0 ? 'neg' : 'pos'), F.signed(r.d, amount), null)).join('') : `<p>${esc(t('db.nodev'))}</p>`}</section>`}</div>
  <div class="stack"><section${pins.length ? '' : ' hidden'}><h2>${esc(t('db.pinned'))}</h2><div class="tiles">${pins.map(({ r, u }) => `<button data-key="${esc(r.code)}" data-act="open" data-r="${esc(r.code)}"><span class="lbl">${esc(r.label)}</span><strong>${p1(r.pct)}</strong>${meter(r.pct || 0, lo, hi, color(u?.status), mark(u))}<span class="mut sm">${amount(r.v)} ${esc(Q.unit)}</span>${u ? badge(u.status) : ''}</button>`).join('')}</div></section>
  <section class="pan"><h2>${esc(t('db.types', { b: baseName() }))}</h2>${costs.map(x => line(x.k, 'data-act="toRules"', t('type.' + x.k), meter(x.p, 0, c * 1.05, color(x.rule?.status), x.rule?.value), p1(x.p), x.rule?.status)).join('')}</section></div></div>`;
}
