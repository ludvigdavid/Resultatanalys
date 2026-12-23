import { RANK } from '../core/report.js';
import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import * as F from '../app/format.js';
import { store } from '../app/model.js';
import { an, p1, amount, badge, ruleText, ruleActual, gapText, name, baseName, meter, color } from './rparts.js';

const strict = L => L.sort((a, b) => RANK[b.status] - RANK[a.status])[0];
const pctRule = (A, f) => strict(A.rules.filter(r => r.status && r.unit === 'pct' && !r.base && f(r)));
export default function dashboard() {
  const { Q, R } = store, A = an(), judged = A.rules.filter(r => r.status), missed = judged.filter(r => r.status !== 'ok').sort((a, b) => b.gap - a.gap), b = baseName();
  const steps = A.levels.map(r => ({ r, rule: pctRule(A, x => x.row === r.code && x.op === 'min') })), s = steps.flatMap(x => [x.r.pct || 0, x.rule?.value ?? 0]);
  const costs = Object.entries(A.types).filter(([k, v]) => k !== 'rev' && v < 0).map(([k, v]) => ({ k, p: -A.share(v), v, rule: pctRule(A, x => x.type === k && x.op === 'max') })).sort((x, y) => y.p - x.p), c = Math.max(1, ...costs.flatMap(x => [x.p, x.rule?.value ?? 0]));
  const far = A.rows.filter(r => r.far && r.role === 'row').sort((x, y) => x.d - y.d);
  const line = (key, act, label, bar, val, st) => `<button class="wf st" data-key="${esc(key)}" ${act}><span>${esc(label)}</span>${bar}<span>${val} ${badge(st, true)}</span></button>`;
  return `<h1>${esc(!judged.length ? t('db.none') : missed.length ? t('db.bad', { n: missed.length, m: judged.length }) : t('db.ok', { m: judged.length }))}</h1><p>${esc(t(judged.length ? 'db.sub' : 'kr.none'))}</p>
  <div class="tiles">${Q.pins.map(k => A.rows[A.at[k]]).filter(Boolean).map(r => { const u = strict(A.rules.filter(x => x.row === r.code && x.status)); return `<button data-key="${esc(r.code)}" data-act="open" data-r="${esc(r.code)}" class="${u ? u.status : ''}"><span>${esc(r.label)}</span><strong>${p1(r.pct)}</strong><span class="mut">${amount(r.v)} ${esc(Q.unit)}</span>${u ? `<span>${badge(u.status)} <span class="mut">${esc(F.low(ruleText(u)))}</span></span>` : `<span class="mut">${esc(t('st.none'))}</span>`}</button>`; }).join('')}</div>
  <p class="mut sm">${esc(t('db.pins'))}</p>
  <div class="two"><div class="stack"><section class="pan"><h2>${esc(t('db.steps'))}</h2><p class="mut sm">${esc(t('db.steps2', { b }))}</p>${steps.map(({ r, rule }) => line(r.code, `data-act="open" data-r="${esc(r.code)}"`, r.label, meter(r.pct || 0, Math.min(0, ...s), Math.max(1, ...s) * 1.05, color(rule?.status), rule?.value), p1(r.pct), rule?.status)).join('')}</section>
  <section class="pan"><h2>${esc(t('db.types'))}</h2><p class="mut sm">${esc(t('db.types2', { b }))}</p>${costs.map(x => line(x.k, 'data-act="toRules"', t('type.' + x.k), meter(x.p, 0, c * 1.05, color(x.rule?.status), x.rule?.value), p1(x.p), x.rule?.status)).join('')}</section>
  </div><div class="stack">
  <section class="pan"><h2>${esc(t('db.act'))}</h2>${missed.length ? `<p class="mut sm">${esc(t('db.act2'))}</p>${missed.map(r => `<button class="todo" data-key="${esc(r.id)}" ${r.row ? `data-act="open" data-r="${esc(r.row)}"` : 'data-act="toRules"'}><span><b>${esc(name(r))}</b><br><span class="mut sm">${esc(ruleActual(r))}, ${esc(F.low(ruleText(r)))}</span></span><span>${badge(r.status)}<br><span class="sm">${esc(gapText(r))}</span></span></button>`).join('')}` : `<p>${esc(t(judged.length ? 'db.fine' : 'db.none'))}</p>`}</section>
  ${Q.cmp < 0 ? '' : `<section class="pan"><h2>${esc(t('db.dev'))}</h2><p class="mut sm">${esc(t('db.dev2', { c: R.cols[Q.cmp] }))}</p>${far.length ? [...far.filter(r => r.d < 0).slice(0, 6), ...far.filter(r => r.d > 0).slice(-4)].map(r => { const m = Math.max(...far.map(x => Math.abs(x.d))); return line(r.code, `data-act="open" data-r="${esc(r.code)}"`, r.label, meter(r.d, -m, m, r.d < 0 ? 'neg' : 'pos'), F.signed(r.d, amount), null); }).join('') : `<p>${esc(t('db.nodev'))}</p>`}</section>`}</div></div>`;
}
