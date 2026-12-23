/** Inläsning av CSV, SIE 4 och tabeller. Ingen koppling till sidan. */
import { catOf } from './calc.js';
import { day } from './dates.js';

/** Tolkar svenska och engelska tal: 1 234,50  1.234,50  1,234.50  (5)  5-  −5 */
export function num(s) {
  if (typeof s === 'number') return s;
  s = String(s ?? '').trim();
  if (!s) return NaN;
  const neg = /^\(.*\)$/.test(s) || /\d\s*[-−]$/.test(s);
  s = s.replace(/[−–]/g, '-').replace(/[()\s\u00a0\u202f']|kr|sek/gi, '').replace(/-$/, '');
  const c = s.lastIndexOf(','), d = s.lastIndexOf('.');
  if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c >= 0) s = s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
  else if (s.split('.').length > 2) s = s.replace(/\./g, '');
  if (!/^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(s)) return NaN;
  return neg ? -Math.abs(+s) : +s;
}
const ore = x => Math.round(x * 100);

export function csv(t) {
  const head = t.slice(0, t.search(/\r?\n|$/));
  const sep = [';', '\t', ',', '|'].map(s => ({ s, n: head.split(s).length })).sort((a, b) => b.n - a.n)[0].s;
  const R = [];
  let r = [], c = '', q = false;
  const end = () => { r.push(c); c = ''; };
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) {
      if (x !== '"') c += x;
      else if (t[i + 1] === '"') { c += '"'; i++; } else q = false;
    } else if (x === '"' && !c) q = true;
    else if (x === sep) end();
    else if (x === '\n') { end(); R.push(r); r = []; }
    else if (x !== '\r') c += x;
  }
  if (c || r.length) { end(); R.push(r); }
  return R.filter(r => r.some(x => x.trim()));
}

const CP437 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»';
export function decode(buf, sie = false) {
  const u = new Uint8Array(buf);
  if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder('utf-16le').decode(u);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u); } catch { /* inte UTF-8 */ }
  if (!sie) return new TextDecoder('windows-1252').decode(u);
  let s = '';
  for (const b of u) s += b < 128 ? String.fromCharCode(b) : CP437[b - 128] || '?';
  return s;
}

function tokens(l) {
  const T = [];
  let i = 0;
  while (i < l.length) {
    const c = l[i];
    if (/\s/.test(c)) i++;
    else if (c === '{') { const e = l.indexOf('}', i); if (e < 0) break; T.push(tokens(l.slice(i + 1, e))); i = e + 1; }
    else if (c === '"') {
      let s = ''; i++;
      while (i < l.length && l[i] !== '"') { if (l[i] === '\\' && l[i + 1] === '"') i++; s += l[i++]; }
      i++; T.push(s);
    } else { let s = ''; while (i < l.length && !/[\s{]/.test(l[i])) s += l[i++]; T.push(s); }
  }
  return T;
}
/** SIE 4. Bara #TRANS räknas; #BTRANS och #RTRANS är rättelsehistorik och skulle dubbelräkna. */
export function parseSIE(text) {
  const names = {}, objects = {}, dims = {}, rows = [], used = new Set();
  let ver = null, firm = '', skipped = 0, financial = 0;
  for (const line of text.split(/\r?\n/)) {
    const w = tokens(line.trim());
    switch ((typeof w[0] === 'string' ? w[0] : '').toUpperCase()) {
      case '#FNAMN': firm = w[1] || ''; break;
      case '#KONTO': names[w[1]] = w[2] || ''; break;
      case '#DIM': dims[w[1]] = w[2]; break;
      case '#OBJEKT': objects[w[1] + '|' + w[2]] = w[3]; break;
      case '#VER': ver = { id: [w[1], w[2]].filter(Boolean).join(' '), d: day(w[3]) }; break;
      case '#TRANS': {
        const a = w[1];
        if (!/^[3-8]/.test(a)) break;
        if (a[0] === '8') { financial++; break; }
        const d = day(w[4]) || ver?.d, x = num(w[3]);
        if (!d || isNaN(x) || !Array.isArray(w[2])) { skipped++; break; }
        const o = {};
        for (let i = 0; i + 1 < w[2].length; i += 2) {
          o[w[2][i]] = objects[w[2][i] + '|' + w[2][i + 1]] || w[2][i + 1];
          used.add(w[2][i]);
        }
        rows.push({ d, v: ver?.id || '', a, k: o[8] || '', p: o[2] || o[6] || '', r: o[1] || '', q: a[0] === '3' ? (Math.abs(num(w[6])) || 0) * (x > 0 ? -1 : 1) : 0, x: -ore(x) || 0 });
      }
    }
  }
  const labels = {};
  if (dims[8]) labels.k = dims[8];
  if (used.has('2')) labels.p = dims[2] || 'Kostnadsbärare'; else if (used.has('6')) labels.p = dims[6] || 'Projekt';
  if (used.has('1')) labels.r = dims[1] || 'Kostnadsställe';
  return { rows, names, firm, skipped, financial, labels };
}

/** Kolumner som kan paras ihop, med mönster för att gissa från rubriken. */
/** @type {[string, RegExp][]} */
export const FIELDS = [
  ['d', /^(datum|date|fakturadatum|bokf|period|månad|trans.*dat)/i],
  ['v', /verifikat|ver\.?\s*nr|voucher|(faktura|invoice).*(nr|nummer|no|number)|^(faktura|invoice)$|order/i],
  ['k', /kund|customer/i],
  ['p', /produkt|artikel|vara|material(slag|typ)|product|item/i],
  ['r', /region|^ort|kostnadsst|anläggning|site|område|cost cent/i],
  ['q', /volym|\bton|kvant|antal|vikt|qty|quantity|volume|\bkg\b/i],
  ['a', /^konto|^account/i],
  ['x', /belopp|amount|summa|saldo/i],
  ['int', /intäkt|försäljning|omsättning|sales|revenue/i],
  ['mat', /material|inköp|varukostnad|cogs/i],
  ['frt', /frakt|transport|freight/i],
  ['prod', /produktion|bearbet|behandl|production/i],
  ['gem', /gemensam|overhead|omkost|shared/i],
];
const WIDE = ['int', 'mat', 'frt', 'prod', 'gem'];
export function guess(head) {
  const m = {}, taken = new Set();
  for (const [f, re] of FIELDS) {
    const i = head.findIndex((h, i) => !taken.has(i) && re.test(String(h).trim()));
    if (i >= 0) { m[f] = i; taken.add(i); }
  }
  return m;
}
/** Hoppar över titelrader ovanför tabellen. Returnerar null om ingen tabell finns. */
export function findTable(T) {
  const i = T.findIndex(r => r.filter(x => String(x ?? '').trim()).length >= 3);
  if (i < 0 || T.length - i < 2) return null;
  return { rows: T.slice(i).map(r => Array.from(r, x => x ?? '')), offset: i };
}
/** m: fält → kolumnindex. Fel: 'date' eller 'amount' när ett krav saknas. */
export function readTable(T, m, offset = 0) {
  const has = f => m[f] >= 0, wide = WIDE.filter(has), ledger = has('a') && has('x');
  if (!has('d')) return { error: 'date' };
  if (!ledger && !wide.length) return { error: 'amount' };
  const rows = [], bad = [], names = {}, text = (r, f) => has(f) ? String(r[m[f]] ?? '').trim() : '';
  T.slice(1).forEach((r, i) => {
    const nr = i + 2 + offset, d = day(r[m.d]);
    let ok = false;
    if (d) {
      const base = { d, v: text(r, 'v') || '#' + nr, k: text(r, 'k'), p: text(r, 'p'), r: text(r, 'r') };
      const q = has('q') ? num(r[m.q]) || 0 : 0;
      if (ledger) {
        const raw = text(r, 'a'), n = raw.match(/^(\d{4,})\s+(.+)$/), x = num(r[m.x]);
        if (raw && !isNaN(x)) {
          const a = n ? n[1] : raw;
          if (n) names[a] = n[2];
          rows.push({ ...base, a, q, x: ore(x) }); ok = true;
        }
      } else for (const g of wide) {
        const x = num(r[m[g]]);
        if (isNaN(x)) continue;
        ok = true;
        if (x || g === 'int') rows.push({ ...base, a: '@' + g, q: g === 'int' ? q : 0, x: ore(x) });
      }
    }
    if (!ok) bad.push(nr);
  });
  return { rows, bad, names, map: ledger ? {} : Object.fromEntries(wide.map(g => ['@' + g, g])) };
}
/** Vänder tecken gruppvis så att intäkter blir plus och kostnader minus. Krediter behåller sin riktning mot gruppen. */
export function normalizeSigns(D) {
  const s = { i: 0, c: 0 }, g = t => catOf(D, t.a) === 'int' ? 'i' : 'c';
  for (const t of D.rows) s[g(t)] += t.x;
  const flip = { i: s.i < 0, c: s.c > 0 };
  const rows = D.rows.map(t => {
    const x = flip[g(t)] ? -t.x || 0 : t.x;
    return { ...t, x, q: g(t) === 'i' ? Math.abs(t.q || 0) * (x < 0 ? -1 : 1) : 0 };
  });
  return { rows, flip };
}
