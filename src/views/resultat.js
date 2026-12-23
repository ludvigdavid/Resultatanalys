import { LINES, lineCats, explain, findings, groupBy, DIMS } from '../core/calc.js';
import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import * as F from '../app/format.js';
import { store, now, before, selNow, selBefore, total, dimName, val, accName, scope, cat, hasFilter } from '../app/model.js';
import { opt, track, headline } from './parts.js';

const SHOW = 60;
const lineTitle = () => store.S.a ? accName(store.S.a) : t('line.' + store.S.line);

/** Varje fynd: rubrik, text och vad som händer när man väljer det. */
export function found() {
  const u = store.D.unit, m = x => F.pct(x.tb3, x.int);
  return findings(now().cells, before().cells).map(f => ({
    loss: () => ({ h: t('find.loss', { k: val(f.k) }), p: t('find.loss2', { a: F.short(f.now.tb1), b: F.short(f.now.tb3) }), set: { f: { k: f.k }, line: 'tb3', dim: 'p' }, go: 'resultat' }),
    under: () => ({ h: t(f.n > 1 ? 'find.under' : 'find.under1', { n: f.n, k: val(f.k) }), p: t('find.under2', { x: F.short(f.v) }), set: {}, go: 'fordelning' }),
    fall: () => ({ h: t('find.fall', { k: val(f.k) }), p: t('find.fall2', { a: m(f.then), b: m(f.now) }), set: { f: { k: f.k } }, go: 'forandring' }),
    freight: () => ({ h: t('find.freight', { r: f.r, u, x: F.n((f.b / f.a - 1) * 100) }), p: t('find.freight2', { a: F.full(f.a), b: F.full(f.b), u }), set: { f: { r: f.r }, line: 'frt', dim: 'k' }, go: 'resultat' }),
  })[f.id]());
}

export function rows() {
  const { S, D } = store, c1 = selNow(), c0 = selBefore(), q = S.search.toLowerCase();
  let L;
  if (S.dim === 'a') {
    const ok = lineCats(S.line), A = {}, rev = total(c1).int;
    [c1, c0].forEach((C, i) => { for (const c of C) for (const a in c.a) if (ok.includes(cat(a))) (A[a] ??= [0, 0])[i] += c.a[a]; });
    L = Object.entries(A).map(([a, v]) => ({ key: a, name: accName(a), x: v[0], o: v[1], rev, q: 0 }));
  } else {
    const G = groupBy(c1, S.dim), H = groupBy(c0, S.dim), sum = C => C.reduce((s, c) => s + (S.a ? c.a[S.a] || 0 : c[S.line]), 0);
    L = [...new Set([...G.keys(), ...H.keys()])].map(k => { const C = G.get(k) || [], T = total(C); return { key: k, name: val(k), x: sum(C), o: sum(H.get(k) || []), rev: T.int, q: T.q }; });
  }
  const share = r => r.rev > 0 ? r.x / r.rev : Infinity;
  const by = { worst: (a, b) => a.x - b.x, best: (a, b) => b.x - a.x, drop: (a, b) => a.x - a.o - (b.x - b.o), pct: (a, b) => share(a) === share(b) ? 0 : share(a) - share(b) };
  return L.filter(r => r.name.toLowerCase().includes(q)).sort(by[S.sort]);
}
export function vouchers() {
  const { S, D } = store, ok = new Set(S.a ? [cat(S.a)] : lineCats(S.line)), q = S.search.toLowerCase(), V = new Map(), f = DIMS.filter(d => S.f[d] != null);
  for (const r of D.rows) {
    const m = r.d.slice(0, 7), c = cat(r.a);
    if (m < S.from || m > S.to || !ok.has(c) || (S.a && r.a !== S.a)) continue;
    if (c === 'gem' ? f.length && S.line === 'res' && !S.a : f.some(d => r[d] !== S.f[d])) continue;
    const id = r.v + '|' + r.d.slice(0, 4);
    let o = V.get(id);
    if (!o) V.set(id, o = { id, v: r.v, d: r.d, x: 0, rows: [] });
    o.x += r.x; o.rows.push(r);
  }
  const all = [...V.values()];
  return (q ? all.filter(o => o.rows.some(r => `${r.v} ${r.k} ${r.p} ${r.d}`.toLowerCase().includes(q))) : all).sort((a, b) => S.sort === 'best' ? b.x - a.x : a.x - b.x);
}

function voucherList() {
  const { S, D } = store, V = vouchers();
  const note = !hasFilter() ? '' : S.line === 'gem' ? t('v.shared') : S.line === 'res' && !S.a ? t('v.noshared') : '';
  return `${note ? `<p class="sm">${esc(note)}</p>` : ''}<p class="mut sm">${esc(t('v.count', { n: F.n(V.length) }))} ${V.length > SHOW ? esc(t('bd.more', { a: SHOW, b: F.n(V.length) })) : ''}</p>
  ${V.slice(0, SHOW).map(o => `<details data-key="${esc(o.id)}"><summary><span>${esc(o.v)} <span class="mut">${o.d}${o.rows[0].k ? ', ' + esc(o.rows[0].k) : ''}</span></span><b>${F.full(o.x)}</b></summary><table>${o.rows.slice(0, SHOW).map(r => `<tr><td>${esc(accName(r.a))}${r.p ? `<br><span class="mut">${esc(r.p)}${r.q ? `, ${F.n(r.q, 1)} ${esc(D.unit)}` : ''}</span>` : ''}</td><td>${F.full(r.x)}</td></tr>`).join('')}</table></details>`).join('')}`;
}
function table() {
  const { S, D } = store, L = rows();
  if (!L.length) return `<p class="mut">${esc(t('bd.empty'))}</p>`;
  const lo = Math.min(0, ...L.map(r => r.x)), hi = Math.max(0, ...L.map(r => r.x)), per = L.some(r => r.q > 0);
  return `<table class="bd"><thead><tr><th>${esc(dimName(S.dim))}</th><th class="x"></th><th>${F.unit()}</th><th>${esc(t('pl.share'))}</th>${per ? `<th class="y">${esc(t('bd.per', { u: D.unit }))}</th>` : ''}<th>${esc(t('pl.diff'))}</th></tr></thead><tbody>
  ${L.slice(0, SHOW).map(r => `<tr data-key="${esc(r.key)}" data-act="drill" data-k="${esc(r.key)}"><td><button>${esc(r.name)}</button></td><td class="x">${track(0, r.x, lo, hi, r.x < 0 ? 'neg' : 'pos')}</td><td>${F.kr(r.x)}</td><td class="pc">${F.pct(r.x, r.rev)}</td>${per ? `<td class="y">${F.per(r.x, r.q)}</td>` : ''}<td>${F.delta(r.x - r.o)}</td></tr>`).join('')}</tbody></table>
  ${L.length > SHOW ? `<p class="mut sm">${esc(t('bd.more', { a: SHOW, b: F.n(L.length) }))}</p>` : ''}`;
}

export default function resultat() {
  const { S, D } = store, c1 = selNow(), c0 = selBefore(), T = total(c1), O = total(c0), has = c0.length > 0;
  const finds = hasFilter() ? [] : found(), fell = now().fell;
  let run = 0;
  const bars = LINES.map(({ id, sum }) => { const a = sum || id === 'int' ? 0 : run; run = sum || id === 'int' ? T[id] : run + T[id]; return [a, run]; });
  const lo = Math.min(0, ...bars.flat()), hi = Math.max(1, ...bars.flat());
  const dims = ['k', 'p', 'r', 'a', 'v'].filter(d => S.f[d] == null && !(d === 'a' && S.a));
  return `<h1>${esc(headline(O, T, explain(c0, c1).effects))}</h1>
  <div class="find"${finds.length ? '' : ' hidden'}>${finds.map((f, i) => `<button data-act="find" data-i="${i}"><strong>${esc(f.h)}</strong>${esc(f.p)}</button>`).join('')}</div>
  <div class="two"><section class="pan"><h2>${esc(scope(S.f))}</h2><p class="mut sm">${esc(t('pl.help', { u: F.unit() }))}</p>
  <table id="pl"><thead><tr><th>${esc(t('pl.row'))}</th><th class="b"></th><th>${esc(t('pl.now'))}</th><th>${esc(t('pl.share'))}</th><th class="c">${esc(t('pl.then'))}</th><th>${esc(t('pl.diff'))}</th></tr></thead><tbody>
  ${LINES.map(({ id, sum }, i) => `<tr data-act="line" data-l="${id}" class="${sum ? 'tot ' : ''}${S.line === id ? 'on' : ''}"><td><button aria-pressed="${S.line === id}">${esc(t('line.' + id))}</button></td><td class="b">${track(...bars[i], lo, hi, sum ? (T[id] < 0 ? 'neg' : 'sum') : id === 'int' ? 'pos' : 'neg')}</td><td>${F.kr(T[id])}</td><td class="pc">${F.pct(T[id], T.int)}</td><td class="c">${has ? F.kr(O[id]) : '–'}</td><td>${has ? F.delta(T[id] - O[id]) : '–'}</td></tr>`).join('')}</tbody></table>
  ${has ? '' : `<p class="mut sm">${esc(t('pl.nocmp'))}</p>`}${fell.length ? `<p class="sm">${esc(t('pl.fell', { a: fell.map(accName).join(', ') }))}</p>` : ''}</section>
  <section class="pan"><h2>${esc(t('bd.title', { x: lineTitle() }))}</h2>
  <div class="seg">${dims.map(d => `<button id="dim-${d}" data-act="dim" data-d="${d}" aria-pressed="${S.dim === d}">${esc(dimName(d))}</button>`).join('')}</div>
  <div class="chips tools"><label>${esc(t('bd.search'))}<input id="search" type="search" value="${esc(S.search)}"></label><label>${esc(t('bd.sort'))}<select id="sort">${['worst', 'best', 'drop', 'pct'].map(s => opt(s, t('sort.' + s), S.sort === s)).join('')}</select></label><button data-act="copy">${esc(t('copy'))}</button></div>
  <div id="bd">${S.dim === 'v' ? voucherList() : table()}</div></section></div>`;
}
export function asText() {
  const { S } = store;
  const L = S.dim === 'v'
    ? [[dimName('v'), t('f.d'), t('f.x')], ...vouchers().map(o => [o.v, o.d, F.full(o.x)])]
    : [[dimName(S.dim), lineTitle(), t('pl.then'), t('line.int'), store.D.unit], ...rows().map(r => [r.name, F.full(r.x), F.full(r.o), F.full(r.rev), F.n(r.q, 1)])];
  return L.map(r => r.map(c => String(c).replace(/[\t\n]/g, ' ').replace(/−/g, '-').replace(/(\d)[\u00a0\u202f ](?=\d{3}\b)/g, '$1').replace(/^[=+@]/, "'$&")).join('\t')).join('\n');
}
