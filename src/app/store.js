/**
 * All data i appen: D (siffrorna), S (vad som visas), P (inställningar som sparas).
 * D byts alltid ut, den ändras aldrig på plats, så att ångra kan spara referenser.
 * Siffror skrivs aldrig till webbläsarens lagring. De lämnar minnet bara i en arbetsfil som personen själv sparar.
 */
import { CATS, KEYS, LINES, DIMS } from '../core/calc.js';
import { day, months } from '../core/dates.js';
import { sample } from '../core/sample.js';

export const VERSION = 1;
const STORE = 'resultatanalys';
/** Steg n tar data från version n till n+1. Ta aldrig bort ett steg. */
const MIGRATIONS = [];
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
    from: jan < M[0] ? M[0] : jan, to, cmp: 'ar', f: {}, a: null, line: 'res', dim: 'k', sort: 'worst', eff: null, search: '',
    keys: D.demo ? { 5010: 'ton', 7832: 'ton', 5420: 'ord' } : {},
    acts: /** @type {import('../core/calc.js').Action[]} */ (D.demo ? [{ f: { k: 'Norrfors Stålverk' }, p: 4, v: -8, m: 0, t: 0 }] : []),
    dr: { p: 0, v: 0, m: 0, t: 0 }, g: 0, goal: 5,
  };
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
    sort: one(s.sort, ['worst', 'best', 'drop', 'pct'], d.sort), eff: isStr(s.eff) ? s.eff : null,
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
  let P = { v: VERSION, lang: 'sv', theme: 'auto', map: {}, keys: {} };
  try {
    const o = migrate(JSON.parse(storage.getItem(STORE)));
    if (o) P = { v: VERSION, lang: o.lang === 'en' ? 'en' : 'sv', theme: ['light', 'dark'].includes(o.theme) ? o.theme : 'auto', map: only(o.map, v => CATS.includes(v)), keys: only(o.keys, v => KEYS.includes(v)) };
  } catch { /* lagringen är blockerad eller skadad: börja om med standardval */ }
  let D = sample(), S = defaults(D), past = [], future = [], lastTag = null;
  const snap = () => ({ D, S: structuredClone(S) });
  return {
    get D() { return D; }, get S() { return S; }, get P() { return P; },
    get canUndo() { return past.length > 0; }, get canRedo() { return future.length > 0; },
    /** Spara läget före en ändring. Samma tag i följd (ett reglage som dras) blir ett enda steg. */
    mark(tag = null) {
      if (tag && tag === lastTag) return;
      lastTag = tag;
      past.push(snap());
      if (past.length > 50) past.shift();
      future = [];
    },
    undo() { const s = past.pop(); if (!s) return false; future.push(snap()); ({ D, S } = s); lastTag = null; return true; },
    redo() { const s = future.pop(); if (!s) return false; past.push(snap()); ({ D, S } = s); lastTag = null; return true; },
    setData(d) {
      D = d; S = defaults(d);
      if (!d.demo) { const use = new Set(d.rows.map(t => t.a)), keep = o => Object.fromEntries(Object.entries(o).filter(([a]) => use.has(a))); D = { ...d, map: { ...keep(P.map), ...d.map } }; S.keys = keep(P.keys); }
    },
    patchData(d) { D = { ...D, ...d }; },
    setPrefs(p) { P = { ...P, ...p }; try { storage.setItem(STORE, JSON.stringify(P)); } catch { /* fungerar ändå, men minns inte valet */ } },
    toFile: () => JSON.stringify({ app: STORE, v: VERSION, data: D, state: S }),
    /** Returnerar false och lämnar allt orört om filen inte duger. */
    fromFile(text) {
      let o; try { o = JSON.parse(text); } catch { return false; }
      if (o?.app !== STORE || !(o = migrate(o))) return false;
      const d = cleanData(o.data);
      if (!d) return false;
      this.mark(); D = d; S = cleanState(o.state, d);
      return true;
    },
    restore(s) { S = cleanState(s, D); },
  };
}
