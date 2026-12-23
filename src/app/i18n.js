import sv from './lang/sv.js';
import en from './lang/en.js';
const L = { sv, en };
let cur = 'sv';
export const lang = () => cur;
export const setLang = l => { cur = L[l] ? l : 'sv'; };
/** Hämtar en text på valt språk och fyller i variabler. Okända nycklar syns som nyckeln och fångas av testet. */
export const t = (key, p = {}) => (L[cur][key] ?? sv[key] ?? key).replace(/\{(\w+)\}/g, (m, k) => p[k] ?? m);
