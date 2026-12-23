import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import { store } from '../app/model.js';
import { opt } from './parts.js';
import { an, badge, gapText, ruleActual, ruleFields, targets } from './rparts.js';

export default function krav() {
  const { Q, R } = store, A = an();
  const field = (k, label, html) => `<label>${esc(label)}${html}</label>`, inp = (k, v, type = 'number') => `<input id="q-${k}" data-q="${k}" type="${type}" ${type === 'number' ? 'step="any" min="0"' : 'maxlength="12"'} value="${esc(v)}">`;
  return `<h1>${esc(t('kr.title'))}</h1><p>${esc(t('kr.sub'))}</p>
  <section class="pan"><div class="chips"><label class="grow">${esc(t('kr.what'))}<select id="newrule">${targets('row:' + (A.levels.at(-1)?.code || ''))}</select></label><button class="pri low" data-act="addRule">${esc(t('kr.add'))}</button></div>
  ${A.rules.length ? A.rules.map(r => `<div class="rule line" data-key="${esc(r.id)}"><label class="t">${esc(t('kr.what'))}<select id="t-${esc(r.id)}" data-rule="${esc(r.id)}" data-f="target">${targets(r.type ? 'type:' + r.type : 'row:' + r.row)}</select></label>${ruleFields(r, 'k')}<p>${badge(r.status)} ${esc(ruleActual(r))}<br><span class="mut sm">${r.status ? esc(gapText(r)) : ''}</span></p><button data-act="delRule" data-id="${esc(r.id)}">${esc(t('kr.remove'))}</button></div>`).join('') : `<p class="gap">${esc(t('kr.none'))}</p>`}</section>
  <div class="two"><section class="pan"><h2>${esc(t('kr.general'))}</h2><div class="map">
  ${field('base', t('kr.base'), `<select id="q-base" data-q="base">${A.rows.filter(r => r.v > 0).map(r => opt(r.code, `${r.code} ${r.label}`, r === A.base)).join('')}</select>`)}
  ${field('unit', t('kr.unitname'), inp('unit', Q.unit, 'text'))}${field('tol', t('kr.deftol'), inp('tol', Q.tol))}</div></section>
  <section class="pan"${R.cols.length > 1 ? '' : ' hidden'}><h2>${esc(t('kr.dev'))}</h2><p class="mut sm">${esc(t('kr.dev2'))}</p><div class="map">
  ${field('col', t('kr.col'), `<select id="q-col" data-q="col">${R.cols.map((c, i) => opt(i, c, i === Q.col)).join('')}</select>`)}
  ${field('cmp', t('kr.cmp'), `<select id="q-cmp" data-q="cmp">${opt(-1, t('kr.nocmp'), Q.cmp < 0)}${R.cols.map((c, i) => i === Q.col ? '' : opt(i, c, i === Q.cmp)).join('')}</select>`)}
  ${field('pct', t('kr.thrp'), inp('pct', Q.thr.pct))}${field('amt', t('kr.thra', { u: Q.unit }), inp('amt', Q.thr.amt))}</div></section></div>`;
}
