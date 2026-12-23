/**
 * Färdig resultaträkning: rader i rapportordning med en kolumn per period.
 * Summor kommer efter sina delar, och känns igen genom att räkna efter, inte genom sina namn.
 * @typedef {{code:string,label:string,v:number[]}} RRow
 * @typedef {{title:string,demo?:boolean,cols:string[],rows:RRow[]}} Report
 * @typedef {{id:string,row?:string,type?:string,op:'min'|'max',unit:'pct'|'amt',value:number,tol:number,base?:string}} Rule
 */
import { num } from './parse.js';
import { day } from './dates.js';

export const TYPES = ['rev', 'mat', 'trans', 'pers', 'energy', 'prop', 'it', 'cons', 'depr', 'other'];
/** @type {[string, RegExp][]} */
const PATTERNS = [
  ['depr', /avskriv|deprec|amorti|goodwill/i], ['rev', /intäkt|revenue|försäljning(?!skost)|(^|\s)sales(?!.*cost)/i],
  ['pers', /\blön|salar|personal|personnel|employee|förare|driver|wage/i], ['energy', /energi|energy|elkost|electric|fuel|bränsle/i],
  ['trans', /transport|frakt|freight|fordon|vehicle|container/i], ['prop', /hyr(a|or)|fastighet|real estate|rent(?!ed)|lokal/i],
  ['it', /\bIT\b|software|programvar/], ['cons', /konsult|consult/i], ['mat', /material|inköp|purchas|inventory|lager|sales, cost|försäljningskost/i],
];
export function guessType(row, col) {
  const hit = PATTERNS.find(([, re]) => re.test(row.label));
  return hit ? (hit[0] === 'rev' && row.v[col] < 0 ? 'mat' : hit[0]) : 'other';
}

/** Hittar vilka rader varje summa består av. Alla kolumner måste stämma, med plats för avrundning. */
export function structure(rows) {
  const n = rows.map((r, i) => ({ i, code: r.code, kids: [], parent: -1, role: 'row' }));
  const open = [];
  rows.forEach((r, i) => {
    if (r.v.some(x => x)) for (let k = 2; k <= open.length; k++) {
      const part = open.slice(-k);
      if (part.filter(j => rows[j].v.some(x => x)).length < 2) continue;
      if (r.v.every((x, c) => Math.abs(part.reduce((s, j) => s + rows[j].v[c], 0) - x) <= Math.max(1, k * .5) + 1e-6)) {
        n[i].kids = part;
        n[i].role = part.some(j => n[j].kids.length) ? 'level' : 'sum';
        for (const j of part) n[j].parent = i;
        open.splice(-k);
        break;
      }
    }
    open.push(i);
  });
  const main = n.filter(x => x.role === 'level').at(-1);
  if (main) for (const j of open) if (j !== main.i) n[j].role = 'memo';
  return n;
}

const cellText = x => String(x ?? '').trim();
/** Läser en tabell med radnamn först och bara tal därefter. Returnerar null om det är något annat. */
export function parseReport(T) {
  const numeric = r => r.slice(1).map(cellText).filter(Boolean), isRow = r => { const c = numeric(r); return cellText(r[0]) && isNaN(num(r[0])) && !day(r[0]) && c.length > 0 && c.every(x => !isNaN(num(x))); };
  const first = T.findIndex(isRow);
  if (first < 0) return null;
  const body = T.slice(first).filter(r => r.some(x => cellText(x)));
  if (body.length < 4 || body.filter(isRow).length < body.length * .8) return null;
  const width = Math.max(...body.filter(isRow).map(r => r.length)), head = first ? T[first - 1] : [];
  const used = []; for (let c = 1; c < width; c++) if (body.some(r => cellText(r[c]))) used.push(c);
  const seen = new Set();
  const rows = body.filter(isRow).map(r => {
    const s = cellText(r[0]), m = s.match(/^([A-ZÅÄÖ]{1,5}\d*(?:\.\d+)*|\d[\d.]*)\s+(\S.*)$/);
    let code = m ? m[1] : s; const base = code;
    for (let i = 2; seen.has(code); i++) code = base + '#' + i;
    seen.add(code);
    return { code, label: m ? m[2] : s, v: used.map(c => num(r[c]) || 0) };
  });
  return { cols: used.map((c, i) => cellText(head[c]) || String(i + 1)), rows };
}
/** Räkenskapsåret 25/26 i de former det brukar skrivas. */
const FY = /25\/26|2509\s*[-–]\s*2608|2025\/(20)?26/;
export function pickColumns(cols) {
  const fy = cols.map((c, i) => ({ c, i })).filter(x => FY.test(x.c) && !/ytd|ack/i.test(x.c)), bud = fy.find(x => /budget/i.test(x.c));
  const act = fy.find(x => x !== bud) || fy[0];
  return { col: act ? act.i : 0, cmp: bud && bud !== act ? bud.i : -1 };
}
/** Förvald bas för marginaler: en fristående rad överst, annars den första summan. */
export function defaultBase(rows, tree) {
  const first = tree[0];
  if (first?.role === 'memo' && rows[0].v.some(x => x > 0)) return rows[0].code;
  return rows[(tree.find(x => x.kids.length) || first).i].code;
}

/** Allt vyerna behöver, uträknat för vald kolumn. */
export function analyse(R, q) {
  const tree = structure(R.rows), at = Object.fromEntries(R.rows.map((r, i) => [r.code, i]));
  const base = at[q.base] ?? at[defaultBase(R.rows, tree)];
  const share = (x, b = base) => R.rows[b].v[q.col] ? x / Math.abs(R.rows[b].v[q.col]) * 100 : null;
  const rows = R.rows.map((r, i) => {
    const v = r.v[q.col], c = q.cmp >= 0 ? r.v[q.cmp] : null, d = c == null ? null : v - c, dp = c ? d / Math.abs(c) * 100 : null;
    const far = d != null && Math.abs(d) >= q.thr.amt && (dp == null ? d !== 0 : Math.abs(dp) >= q.thr.pct);
    return { ...tree[i], label: r.label, v, c, d, dp, far, pct: share(v), type: tree[i].role === 'row' ? q.types[r.code] || guessType(r, q.col) : null };
  });
  const types = Object.fromEntries(TYPES.map(t => [t, rows.filter(r => r.type === t)]).filter(([, l]) => l.length).map(([t, l]) => [t, l.reduce((s, r) => s + r.v, 0)]));
  const rules = q.rules.map(rule => {
    const v = rule.type ? types[rule.type] : rows[at[rule.row]]?.v;
    if (v == null) return { ...rule, status: null };
    const b = at[rule.base] ?? base, x = rule.op === 'max' ? -v : v, B = Math.abs(R.rows[b].v[q.col]);
    if (rule.unit === 'pct' && !B) return { ...rule, status: null };
    const actual = rule.unit === 'pct' ? x / B * 100 : x, miss = rule.op === 'max' ? actual - rule.value : rule.value - actual;
    return { ...rule, actual, miss, gap: Math.max(0, rule.unit === 'pct' ? miss / 100 * B : miss), status: miss <= 1e-9 ? 'ok' : miss <= rule.tol + 1e-9 ? 'warn' : 'bad' };
  });
  const status = {};
  for (const r of rules) if (r.row && r.status && RANK[r.status] > (RANK[status[r.row]] || 0)) status[r.row] = r.status;
  return { rows, at, base: rows[base], types, rules, status, share, levels: rows.filter(r => r.role === 'level') };
}
export const RANK = { ok: 1, warn: 2, bad: 3 };
