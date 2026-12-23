import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import { ic } from '../app/icons.js';
import { store } from '../app/model.js';
import { opt } from './parts.js';
import { an, badge, gapText, name, ruleActual, ruleEditor, ruleText, targets } from './rparts.js';

export default function krav() {
  const A = an();
  return `<div class="top"><h1>${esc(t('nav.krav'))}</h1><button class="pri" data-act="newRule">${ic('plus', 20)}${esc(t('kr.new'))}</button></div>
  ${A.rules.length ? `<div class="rules">${A.rules.map(r => `<details class="pan card" data-key="${esc(r.id)}"><summary><span><b>${esc(name(r))}</b><span class="mut sm">${esc(ruleText(r))}</span></span><span><b>${esc(ruleActual(r))}</b>${badge(r.status)}</span></summary><p class="sm">${r.status ? esc(gapText(r)) : ''}</p>${ruleEditor(r, 'k')}</details>`).join('')}</div><p class="mut sm gap">${esc(t('kr.leg'))}</p>`
    : `<section class="pan"><h2>${esc(t('kr.empty'))}</h2><p>${esc(t('kr.empty2'))}</p></section>`}`;
}
/** Dialogen för ett nytt krav. */
export const newRuleForm = () => `<form method="dialog"><div class="top"><h2>${esc(t('kr.new'))}</h2><button class="icon" aria-label="${esc(t('close'))}">${ic('close')}</button></div><label class="gap">${esc(t('kr.pick'))}<select id="newrule">${targets('row:' + (an().levels.at(-1)?.code || ''))}</select></label><button class="pri full" type="button" data-act="addRule">${esc(t('kr.add'))}</button></form>`;
/** Inställningar som hör till rapporten. Visas under kugghjulet. */
export function reportSettings() {
  const { Q, R } = store, A = an();
  const inp = (k, label, v, type = 'number') => `<label>${esc(label)}<input id="q-${k}" data-q="${k}" type="${type}" ${type === 'number' ? 'step="any" min="0" inputmode="decimal"' : 'maxlength="12"'} value="${esc(v)}"></label>`;
  return `<label class="gap">${esc(t('kr.base'))}<select id="q-base" data-q="base">${A.rows.filter(r => r.v > 0).map(r => opt(r.code, `${r.code} ${r.label}`, r === A.base)).join('')}</select></label>
  <div class="map">${inp('unit', t('kr.unitname'), Q.unit, 'text')}${inp('tol', t('kr.tol') + ', %', Q.tol)}</div>
  ${R.cols.length > 1 ? `<label class="gap">${esc(t('kr.col'))}<select id="q-col" data-q="col">${R.cols.map((c, i) => opt(i, c, i === Q.col)).join('')}</select></label><label class="gap">${esc(t('kr.cmp'))}<select id="q-cmp" data-q="cmp">${opt(-1, t('kr.nocmp'), Q.cmp < 0)}${R.cols.map((c, i) => i === Q.col ? '' : opt(i, c, i === Q.cmp)).join('')}</select></label>${Q.cmp < 0 ? '' : `<div class="map">${inp('pct', t('kr.thrp'), Q.thr.pct)}${inp('amt', t('kr.thra', { u: Q.unit }), Q.thr.amt)}</div>`}` : ''}`;
}
