/** Enda stället där belopp, procent och datum blir text. Belopp kommer in i ören. */
import { t, lang } from './i18n.js';
let k = 1;
const loc = () => lang() === 'en' ? 'en-GB' : 'sv-SE';
const cache = {};
export function n(x, d = 0) {
  const f = cache[loc() + d] ??= new Intl.NumberFormat(loc(), { minimumFractionDigits: d, maximumFractionDigits: d });
  const s = f.format(x);
  return /^[−-]0([.,]0+)?$/.test(s) ? s.slice(1) : s;
}
export const setScale = revenueOre => { k = Math.abs(revenueOre) >= 2e8 ? 1000 : 1; };
export const unit = () => t(k > 1 ? 'unit.k' : 'unit.1');
export const kr = o => n(o / 100 / k);
export const full = o => n(o / 100);
export const signed = (x, f) => { const s = f(x); return x > 0 && /[1-9]/.test(s) ? '+' + s : s; };
export const short = o => k > 1 && Math.abs(o) >= 1e8 ? n(o / 1e8, 1) + ' ' + t('unit.m') : kr(o) + ' ' + unit();
export const pct = (x, base) => base > 0 ? n(x / base * 100, 1) + (lang() === 'en' ? '%' : '\u00a0%') : '–';
export const per = (o, q) => q > 0 ? n(o / 100 / q) : '–';
export const month = m => new Intl.DateTimeFormat(loc(), { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(m + '-01T00:00:00Z')).replace('.', '');
export const low = s => s ? s[0].toLowerCase() + s.slice(1) : s;
/** Färg och tecken tillsammans: färgen är aldrig enda signalen. */
export const delta = o => { const s = signed(o, kr); return `<span class="${o < 0 ? 'neg' : o > 0 ? 'pos' : ''}">${s}</span>`; };
