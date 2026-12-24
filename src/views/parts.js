import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import * as F from '../app/format.js';
import { EFFECTS } from '../core/calc.js';
import { store, val } from '../app/model.js';

export const opt = (v, label, sel) => `<option value="${esc(v)}"${sel ? ' selected' : ''}>${esc(label)}</option>`;
/** Stapel från a till b på en skala lo–hi. */
export function track(a, b, lo, hi, color) {
  const w = x => (x - lo) / ((hi - lo) || 1) * 100;
  return `<span class="trk"><i style="left:${w(Math.min(a, b)).toFixed(2)}%;width:${Math.abs(w(b) - w(a)).toFixed(2)}%;background:var(--${color})"></i>${lo < 0 ? `<u style="left:${w(0).toFixed(2)}%"></u>` : ''}</span>`;
}
export function headline(T0, T1, effects) {
  const { D, S } = store, w = Object.keys(S.f).length ? Object.values(S.f).map(val).join(', ') : D.firm || t('company'), d = T1.res - T0.res;
  if (!T0.int && !T0.res) return t('head.only', { w, x: F.short(T1.res) });
  const e = effects.filter(e => e.v * d > 0).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
  if (!e) return t('head.same', { w });
  return t(d < 0 ? 'head.down' : 'head.up', { w, x: F.short(Math.abs(d)), e: F.low(t('eff.' + e.id)) });
}
export const effHelp = id => EFFECTS.includes(id) && id.startsWith('u_') ? t('help.u') : t('help.' + id);

const folds = new Map();
/** En ruta som fälls ut från rubriken. Vad som är öppet minns appen tills den laddas om. */
export const fold = (key, title, body, { open = false, cls = 'pan' } = {}) => `<details class="fold ${cls}" data-key="${key}" data-fold="${key}"${folds.get(key) ?? open ? ' open' : ''}><summary><h2>${esc(title)}</h2></summary>${body}</details>`;
export const setFold = (key, open) => folds.set(key, open);
