/**
 * All data i appen: D (siffrorna), S (vad som visas), P (inställningar som sparas).
 * D byts alltid ut, den ändras aldrig på plats, så att ångra kan spara referenser.
 * Siffror skrivs aldrig till webbläsarens lagring. De lämnar minnet bara i en arbetsfil som personen själv sparar.
 */
import { CATS, KEYS, LINES, DIMS } from '../core/calc.js';
import { day, months } from '../core/dates.js';
import { sample } from '../core/sample.js';
import { TYPES, structure, defaultBase, pickColumns } from '../core/report.js';
import { sampleReport, sampleRules } from '../core/sample-report.js';

export const VERSION = 2;
const STORE = 'resultatanalys';
/** Steg n tar data från version n till n+1. Ta aldrig bort ett steg. */
const MIGRATIONS = [
  /* 1 → 2: färdig resultaträkning med krav tillkom. En gammal arbetsfil innehåller bara transaktioner. */
  o => ({ ...o, report: null, setup: null, mode: o.data ? 'trans' : 'report' }),
];
export function migrate(o, steps = MIGRATIONS, to = VERSION) {
  if (!o || !Number.isInteger(o.v) || o.v < 1 || o.v > to) return null;
  while (o.v < to) o = { ...steps[o.v - 1](o), v: o.v + 1 };
  return o;
}

const obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
const only = (o, ok) => Object.fromEntries(Object.entries(obj(o)).filter(([, v]) => ok(v)));
const isStr = x => typeof x === 'string';
const finite = (x, d, lo = -99, hi = 500) => Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d;

/** @param {import('../core/calc.js').Data} D */
export function defaults(D) {
  const M = months(D.rows), to = M.at(-1), jan = to.slice(0, 4) + '-01';
  return {
    from: jan < M[0] ? M[0] : jan, to, cmp: 'ar', f: {}, a: null, line: 'res', dim: 'k', sort: 'worst', eff: null, search: '', row: null, show: null, table: 0,
    keys: D.demo ? { 5010: 'ton', 7832: 'ton', 5420: 'ord' } : {},
    acts: /** @type {import('../core/calc.js').Action[]} */ (D.demo ? [{ f: { k: 'Norrfors Stålverk' }, p: 4, v: -8, m: 0, t: 0 }] : []),
    dr: { p: 0, v: 0, m: 0, t: 0 }, g: 0, goal: 5,
  };
}
const COLS = ['amt', 'pct', 'rule', 'status', 'cmp', 'diff'];
/** Förval för en resultaträkning: vilka rader som följs på dashboarden, inga krav. */
export function setupFor(R, saved = {}) {
  const tree = structure(R.rows), levels = tree.filter(x => x.role === 'level').map(x => x.code);
  const own = { rules: R.demo ? sampleRules() : [], pins: levels, types: {}, tables: [{ name: '', rows: tree.filter(x => x.role !== 'row').map(x => x.code), cols: ['amt', 'pct', 'rule', 'status'] }] };
  return cleanSetup({ ...pickColumns(R.cols), ...own, ...saved }, R);
}
export function cleanSetup(q, R) {
  q = obj(q);
  const codes = new Set(R.rows.map(r => r.code)), has = c => codes.has(c), col = (x, lo) => Number.isInteger(x) && x >= lo && x < R.cols.length ? x : lo;
  const rules = (Array.isArray(q.rules) ? q.rules : []).filter(r => r && (has(r.row) || TYPES.includes(r.type))).slice(0, 200).map((r, i) => ({
    id: isStr(r.id) ? r.id : 'r' + i, ...(has(r.row) ? { row: r.row } : { type: r.type }), op: r.op === 'max' ? 'max' : 'min', unit: r.unit === 'amt' ? 'amt' : 'pct',
    value: finite(r.value, 0, -1e15, 1e15), tol: finite(r.tol, 0, 0, 1e15), ...(has(r.base) ? { base: r.base } : {}),
  }));
  const tables = (Array.isArray(q.tables) ? q.tables : []).filter(t => t && Array.isArray(t.rows)).slice(0, 30).map(t => ({ name: isStr(t.name) ? t.name.slice(0, 80) : '', rows: t.rows.filter(has), cols: COLS.filter(c => Array.isArray(t.cols) && t.cols.includes(c)) }));
  return {
    col: col(q.col, 0), cmp: q.cmp === q.col ? -1 : col(q.cmp, -1), base: has(q.base) ? q.base : defaultBase(R.rows, structure(R.rows)), unit: isStr(q.unit) ? q.unit.slice(0, 12) : 'tkr',
    rules, pins: (Array.isArray(q.pins) ? q.pins : []).filter(has), types: only(q.types, v => TYPES.includes(v)), tol: finite(q.tol, 1, 0, 100),
    thr: { pct: finite(obj(q.thr).pct, 5, 0, 1000), amt: finite(obj(q.thr).amt, 0, 0, 1e15) }, tables: tables.length ? tables : [{ name: '', rows: [], cols: ['amt', 'pct'] }],
  };
}
export function cleanReport(x) {
  x = obj(x);
  if (!Array.isArray(x.cols) || !x.cols.length || !x.cols.every(isStr) || !Array.isArray(x.rows)) return null;
  const seen = new Set(), rows = [];
  for (const r of x.rows) if (r && isStr(r.code) && !seen.has(r.code) && Array.isArray(r.v)) { seen.add(r.code); rows.push({ code: r.code, label: isStr(r.label) ? r.label : r.code, v: x.cols.map((_, i) => Number.isFinite(r.v[i]) ? r.v[i] : 0) }); }
  return rows.length ? { title: isStr(x.title) ? x.title : '', demo: x.demo === true, cols: x.cols, rows } : null;
}
const cleanAct = a => ({ f: only(a.f, isStr), p: finite(a.p, 0), v: finite(a.v, 0), m: finite(a.m, 0), t: finite(a.t, 0) });
/** Släpper bara igenom kända värden, så att en gammal eller skadad fil inte kan sätta appen i ett omöjligt läge. */
export function cleanState(s, D) {
  const d = defaults(D), M = months(D.rows), one = (v, L, x) => L.includes(v) ? v : x;
  s = obj(s);
  const o = {
    ...d, from: one(s.from, M, d.from), to: one(s.to, M, d.to), cmp: one(s.cmp, ['ar', 'fore'], d.cmp),
    f: Object.fromEntries(DIMS.filter(k => isStr(obj(s.f)[k])).map(k => [k, s.f[k]])),
    a: isStr(s.a) ? s.a : null, line: one(s.line, LINES.map(l => l.id), d.line), dim: one(s.dim, [...DIMS, 'a', 'v'], d.dim),
    sort: one(s.sort, ['worst', 'best', 'drop', 'pct'], d.sort), eff: isStr(s.eff) ? s.eff : null, row: isStr(s.row) ? s.row : null, show: one(s.show, ['all', 'sum', 'level'], null), table: Number.isInteger(s.table) && s.table >= 0 ? s.table : 0,
    keys: s.keys ? only(s.keys, v => KEYS.includes(v)) : d.keys,
    acts: Array.isArray(s.acts) ? s.acts.filter(a => a && typeof a === 'object').slice(0, 50).map(cleanAct) : d.acts,
    dr: s.dr ? (({ p, v, m, t }) => ({ p, v, m, t }))(cleanAct(s.dr)) : d.dr, g: finite(s.g, 0), goal: finite(s.goal, 5, -99, 90),
  };
  if (o.from > o.to) o.from = d.from, o.to = d.to;
  return o;
}
export function cleanData(x) {
  x = obj(x);
  if (!Array.isArray(x.rows)) return null;
  const s = v => isStr(v) ? v : '', rows = [];
  for (const t of x.rows) if (t && isStr(t.a) && t.a && day(t.d) && Number.isFinite(t.x))
    rows.push({ d: day(t.d), v: s(t.v), a: t.a, k: s(t.k), p: s(t.p), r: s(t.r), q: Number.isFinite(t.q) ? t.q : 0, x: Math.round(t.x) });
  if (!rows.length) return null;
  return { firm: s(x.firm), demo: x.demo === true, unit: s(x.unit) || 'enhet', rows, map: only(x.map, v => CATS.includes(v)), names: only(x.names, isStr), labels: only(x.labels, isStr) };
}

export function createStore(storage) {
  let P = { v: VERSION, lang: 'sv', theme: 'auto', accent: 'blue', map: {}, keys: {}, setup: null };
  try {
    const o = migrate(JSON.parse(storage.getItem(STORE)));
    if (o) P = { v: VERSION, lang: o.lang === 'en' ? 'en' : 'sv', theme: ['light', 'dark'].includes(o.theme) ? o.theme : 'auto', accent: o.accent === 'stone' ? 'stone' : 'blue', map: only(o.map, v => CATS.includes(v)), keys: only(o.keys, v => KEYS.includes(v)), setup: o.setup && typeof o.setup === 'object' ? o.setup : null };
  } catch { /* lagringen är blockerad eller skadad: börja om med standardval */ }
  let D = sample(), S = defaults(D), R = sampleReport(), Q = setupFor(R), mode = 'report', past = [], future = [], lastTag = null;
  const snap = () => ({ D, S: structuredClone(S), R, Q, mode });
  /** Krav och val sparas för egna rapporter, men aldrig själva siffrorna i rapporten. */
  const keepSetup = api => { if (!R.demo) api.setPrefs({ setup: { rules: Q.rules, pins: Q.pins, types: Q.types, tables: Q.tables, base: Q.base, unit: Q.unit, tol: Q.tol, thr: Q.thr } }); };
  return {
    get D() { return D; }, get S() { return S; }, get P() { return P; }, get R() { return R; }, get Q() { return Q; }, get mode() { return mode; },
    get canUndo() { return past.length > 0; }, get canRedo() { return future.length > 0; },
    /** Spara läget före en ändring. Samma tag i följd (ett reglage som dras) blir ett enda steg. */
    mark(tag = null) {
      if (tag && tag === lastTag) return;
      lastTag = tag;
      past.push(snap());
      if (past.length > 50) past.shift();
      future = [];
    },
    undo() { const s = past.pop(); if (!s) return false; future.push(snap()); ({ D, S, R, Q, mode } = s); lastTag = null; keepSetup(this); return true; },
    redo() { const s = future.pop(); if (!s) return false; past.push(snap()); ({ D, S, R, Q, mode } = s); lastTag = null; keepSetup(this); return true; },
    setMode(m) { mode = m; },
    setReport(r) { R = r; mode = 'report'; S = { ...S, row: null, table: 0 }; Q = setupFor(r, r.demo ? {} : obj(P.setup)); },
    /** Q byts alltid ut, precis som D. */
    patchSetup(q) { Q = { ...Q, ...q }; keepSetup(this); },
    setData(d) {
      D = d; S = defaults(d); mode = 'trans';
      if (!d.demo) { const use = new Set(d.rows.map(t => t.a)), keep = o => Object.fromEntries(Object.entries(o).filter(([a]) => use.has(a))); D = { ...d, map: { ...keep(P.map), ...d.map } }; S.keys = keep(P.keys); }
    },
    patchData(d) { D = { ...D, ...d }; },
    setPrefs(p) { P = { ...P, ...p }; try { storage.setItem(STORE, JSON.stringify(P)); } catch { /* fungerar ändå, men minns inte valet */ } },
    toFile: () => JSON.stringify({ app: STORE, v: VERSION, mode, ...(mode === 'trans' ? { data: D, state: S } : { report: R, setup: Q }) }),
    /** Returnerar false och lämnar allt orört om filen inte duger. */
    fromFile(text) {
      let o; try { o = JSON.parse(text); } catch { return false; }
      if (o?.app !== STORE || !(o = migrate(o))) return false;
      const r = o.mode !== 'trans' && cleanReport(o.report), d = o.mode === 'trans' && cleanData(o.data);
      if (!r && !d) return false;
      this.mark();
      if (r) { R = r; Q = cleanSetup(o.setup, r); mode = 'report'; keepSetup(this); } else { D = d; S = cleanState(o.state, d); mode = 'trans'; }
      return true;
    },
    /** Allt i minnet, för att följa med över en omladdning. Exempeldata skickas inte med. */
    pack: () => JSON.stringify({ D: D.demo ? null : D, R: R.demo ? null : R, S, Q, mode }),
    unpack(text) {
      let o; try { o = JSON.parse(text); } catch { return false; }
      const d = o?.D && cleanData(o.D), r = o?.R && cleanReport(o.R);
      if (!o?.S || o.D && !d || o.R && !r) return false;
      if (d) D = d; if (r) R = r;
      S = cleanState(o.S, D); Q = cleanSetup(o.Q, R); mode = o.mode === 'trans' ? 'trans' : 'report';
      return true;
    },
    restore(s, q) { S = cleanState(s, D); if (q) Q = cleanSetup(q, R); },
  };
}
