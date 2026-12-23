/**
 * Beräkningar utan koppling till sidan.
 * Rad: {d:'2026-03-14', v:verifikat, a:konto, k:kund, p:produkt, r:region, q:volym, x:belopp}
 * Belopp är heltal i ören och lagras som resultatpåverkan: intäkt plus, kostnad minus.
 * Tomt k, p eller r betyder "ej angiven".
 */
/**
 * @typedef {{d:string,v:string,a:string,k:string,p:string,r:string,q:number,x:number}} Row
 * @typedef {{firm:string,demo?:boolean,unit:string,rows:Row[],map:Record<string,string>,names:Record<string,string>,labels:Record<string,string>}} Data
 * @typedef {{k?:string,p?:string,r?:string}} Filter
 * @typedef {{f:Filter,p:number,v:number,m:number,t:number}} Action
 */
export const CATS = ['int', 'mat', 'frt', 'prod', 'gem', 'ej'];
export const COST = ['mat', 'frt', 'prod'];
export const DIMS = ['k', 'p', 'r'];
/** Resultaträkningens rader. Summor anger vilka kostnadsslag de består av. */
export const LINES = [
  { id: 'int', cats: ['int'] },
  { id: 'mat', cats: ['mat'] },
  { id: 'tb1', cats: ['int', 'mat'], sum: true },
  { id: 'frt', cats: ['frt'] },
  { id: 'tb2', cats: ['int', 'mat', 'frt'], sum: true },
  { id: 'prod', cats: ['prod'] },
  { id: 'tb3', cats: ['int', 'mat', 'frt', 'prod'], sum: true },
  { id: 'gem', cats: ['gem'] },
  { id: 'res', cats: ['int', 'mat', 'frt', 'prod', 'gem'], sum: true },
];
export const lineCats = id => LINES.find(l => l.id === id).cats;
export const KEYS = ['int', 'ton', 'ord'];

/** Förslag enligt BAS-kontoplanen. */
export function basCat(a) {
  const n = parseInt(a, 10);
  if (!(n >= 1000)) return 'gem';
  const first = +String(a)[0], two = +String(a).slice(0, 2);
  if (first === 3) return 'int';
  if (first === 4) return 'mat';
  if (two === 57) return 'frt';
  return first >= 5 && first <= 7 ? 'gem' : 'ej';
}
export const catOf = (D, a) => D.map[a] || basCat(a);

const blank = () => ({ q: 0, int: 0, mat: 0, frt: 0, prod: 0, gem: 0 });
export function sums(o) {
  o.tb1 = o.int + o.mat;
  o.tb2 = o.tb1 + o.frt;
  o.tb3 = o.tb2 + o.prod;
  o.res = o.tb3 + o.gem;
  return o;
}

/** Fördelar ett heltal efter vikter så att delarna alltid summerar exakt. */
export function split(amount, weights) {
  const s = weights.reduce((a, b) => a + b, 0);
  let given = 0, acc = 0;
  return weights.map(w => {
    acc += w;
    const part = Math.round(amount * (acc / s)) - given;
    given += part;
    return part;
  });
}

/** Summerar perioden till celler (kund × produkt × region) och fördelar gemensamma kostnader. */
export function aggregate(D, from, to, keys) {
  const M = new Map(), shared = {};
  const cell = (k, p, r) => {
    const id = JSON.stringify([k, p, r]);
    let c = M.get(id);
    if (!c) M.set(id, c = { id, k, p, r, ...blank(), v: new Set(), a: {} });
    return c;
  };
  for (const t of D.rows) {
    const m = t.d.slice(0, 7);
    if (m < from || m > to) continue;
    const g = catOf(D, t.a);
    if (g === 'ej') continue;
    if (g === 'gem') { shared[t.a] = (shared[t.a] || 0) + t.x; continue; }
    const c = cell(t.k, t.p, t.r);
    c[g] += t.x;
    c.a[t.a] = (c.a[t.a] || 0) + t.x;
    if (g === 'int') { c.q += t.q || 0; c.v.add(t.v); }
  }
  if (!M.size && Object.keys(shared).length) cell('', '', '');
  const cells = [...M.values()], fell = [];
  const weight = { int: c => Math.max(0, c.int), ton: c => Math.max(0, c.q), ord: c => c.v.size };
  for (const a in shared) {
    const key = keys[a] || 'int';
    let w = cells.map(weight[key]);
    const none = () => !w.some(x => x > 0);
    if (none() && key !== 'int') { fell.push(a); w = cells.map(weight.int); }
    if (none()) w = cells.map(() => 1);
    split(shared[a], w).forEach((x, i) => {
      cells[i].gem += x;
      cells[i].a[a] = (cells[i].a[a] || 0) + x;
    });
  }
  cells.forEach(sums);
  return { cells, shared, fell };
}

export const pick = (cells, f) => cells.filter(c => DIMS.every(d => f[d] == null || c[d] === f[d]));
export function total(cells) {
  const o = blank();
  for (const c of cells) for (const g in o) o[g] += c[g];
  return sums(o);
}
export function groupBy(cells, dim) {
  const M = new Map();
  for (const c of cells) {
    if (!M.has(c[dim])) M.set(c[dim], []);
    M.get(c[dim]).push(c);
  }
  return M;
}

export const EFFECTS = ['vol', 'mix', 'pris', 'mat', 'frt', 'prod', 'ny', 'bort', 'u_int', 'u_mat', 'u_frt', 'u_prod', 'gem'];
/** Förklarar skillnaden i resultat mellan två perioder. Effekterna summerar till hela skillnaden. */
export function explain(before, after) {
  const A = new Map(before.map(c => [c.id, c])), B = new Map(after.map(c => [c.id, c]));
  const zero = sums(blank()), E = {};
  const add = (id, cell, v) => {
    const e = E[id] ??= { id, v: 0, by: [] };
    e.v += v;
    if (Math.abs(v) >= 1) e.by.push({ cell, v });
  };
  const pairs = [...new Set([...A.keys(), ...B.keys()])].map(i => ({ a: A.get(i) || zero, b: B.get(i) || zero, cell: B.get(i) || A.get(i) }));
  const comparable = pairs.filter(({ a, b }) => a.q > 0 && b.q > 0);
  const q0 = comparable.reduce((s, { a }) => s + a.q, 0);
  const avg = q0 ? comparable.reduce((s, { a }) => s + a.tb3, 0) / q0 : 0;
  for (const { a, b, cell } of pairs) {
    if (a.q > 0 && b.q > 0) {
      const unit = a.tb3 / a.q, dq = b.q - a.q;
      add('vol', cell, dq * avg);
      add('mix', cell, dq * (unit - avg));
      add('pris', cell, b.int - a.int / a.q * b.q);
      for (const g of COST) add(g, cell, b[g] - a[g] / a.q * b.q);
    } else if (b.q > 0 && a.q <= 0 && !a.int) add('ny', cell, b.tb3 - a.tb3);
    else if (a.q > 0 && b.q <= 0 && !b.int) add('bort', cell, b.tb3 - a.tb3);
    else for (const g of ['int', ...COST]) add('u_' + g, cell, b[g] - a[g]);
    add('gem', cell, b.gem - a.gem);
  }
  const effects = EFFECTS.filter(k => E[k] && Math.abs(E[k].v) >= 50).map(k => E[k]);
  for (const e of effects) e.by.sort((x, y) => Math.abs(y.v) - Math.abs(x.v));
  return { hasVol: comparable.length > 0, effects };
}

/** Åtgärder: {f:urval, p:pris, v:volym, m:material, t:frakt} i procent. Gemensamma kostnader följer inte volymen. */
export function simulate(cells, actions, shared = 0) {
  return cells.map(c => {
    const o = { ...c };
    for (const s of actions) {
      if (!pick([c], s.f).length) continue;
      const v = 1 + s.v / 100;
      o.int *= (1 + s.p / 100) * v;
      o.mat *= (1 + s.m / 100) * v;
      o.frt *= (1 + s.t / 100) * v;
      o.prod *= v;
      o.q *= v;
    }
    o.gem *= 1 + shared / 100;
    return sums(o);
  });
}
/** Hur många procent volymen kan ändras innan en prishöjning på p procent är uppäten. */
export function breakEvenVolume(T, p) {
  const d = T.int * p / 100;
  return T.tb3 > 0 && T.tb3 + d > 0 ? -d / (T.tb3 + d) * 100 : null;
}
/** Prisändring i procent som ger rörelsemarginalen m procent vid samma volym. */
export const priceForMargin = (T, m) => T.int > 0 && m < 100 ? (m / 100 * T.int - T.res) / (T.int * (1 - m / 100)) * 100 : null;

/** Avvikelser värda att titta på. Returnerar data, inte text. */
export function findings(c1, c0) {
  const T = total(c1), K1 = groupBy(c1, 'k'), K0 = groupBy(c0, 'k'), out = [];
  if (K1.size > 1) {
    const L = [...K1].map(([k, c]) => ({ k, t: total(c) }));
    const loss = L.filter(x => x.t.tb1 > 0 && x.t.tb3 < 0).sort((x, y) => x.t.tb3 - y.t.tb3)[0];
    if (loss) out.push({ id: 'loss', k: loss.k, now: loss.t });
    const under = L.filter(x => x.t.tb3 > 0 && x.t.res < 0);
    if (under.length) out.push({ id: 'under', n: under.length, k: under[0].k, v: under.reduce((s, x) => s + x.t.res, 0) });
    const fall = L.filter(x => K0.has(x.k) && x.t.int > T.int * .02)
      .map(x => { const o = total(K0.get(x.k)); return { ...x, o, d: o.int > 0 ? x.t.tb3 / x.t.int - o.tb3 / o.int : 0 }; })
      .sort((x, y) => x.d - y.d)[0];
    if (fall && fall.d < -.005 && fall.k !== loss?.k) out.push({ id: 'fall', k: fall.k, now: fall.t, then: fall.o });
  }
  const R0 = groupBy(c0, 'r');
  const freight = [...groupBy(c1, 'r')].filter(([r]) => r && R0.has(r))
    .map(([r, c]) => { const t = total(c), o = total(R0.get(r)); return { r, a: o.q > 0 ? -o.frt / o.q : 0, b: t.q > 0 ? -t.frt / t.q : 0 }; })
    .filter(x => x.a > 0 && x.b / x.a > 1.03).sort((x, y) => y.b / y.a - x.b / x.a)[0];
  if (freight) out.push({ id: 'freight', ...freight });
  return out;
}
