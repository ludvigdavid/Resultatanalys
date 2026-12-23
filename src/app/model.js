/** Det vyerna läser: store plus härledda värden. Beräkningar sparas tills data, period eller nycklar ändras. */
import { aggregate, pick, total, catOf } from '../core/calc.js';
import { compareRange } from '../core/dates.js';
import { t } from './i18n.js';
import { createStore } from './store.js';

let storage; try { storage = window.localStorage; } catch { storage = null; }
export const store = createStore(storage);

let memoFor = null, memo = {};
export function range(from, to, keys = store.S.keys) {
  if (memoFor !== store.D) { memoFor = store.D; memo = {}; }
  return memo[from + to + JSON.stringify(keys)] ??= aggregate(store.D, from, to, keys);
}
export const now = () => range(store.S.from, store.S.to);
export const cmp = () => compareRange(store.S.from, store.S.to, store.S.cmp);
export const before = () => { const [a, b] = cmp(); return range(a, b); };
export const selNow = () => pick(now().cells, store.S.f);
export const selBefore = () => pick(before().cells, store.S.f);

export const dimName = d => store.D.labels[d] || t('dim.' + d);
export const val = x => x || t('none');
export const accName = a => a[0] === '@' ? t('cat.' + a.slice(1)) : a + (store.D.names[a] ? ' ' + store.D.names[a] : '');
export const scope = f => ['k', 'p', 'r'].filter(d => f[d] != null).map(d => val(f[d])).join(', ') || t('whole');
export const cat = a => catOf(store.D, a);
export const hasFilter = () => Object.keys(store.S.f).length > 0;
export const distinct = (cells, d) => new Set(cells.map(c => c[d])).size;
export { total };
