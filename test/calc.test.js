import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, total, pick, groupBy, explain, simulate, breakEvenVolume, priceForMargin, split, sums, basCat, findings, KEYS } from '../src/core/calc.js';
import { compareRange, months, shift } from '../src/core/dates.js';
import { sample } from '../src/core/sample.js';

const D = sample(), keys = { 5010: 'ton', 5420: 'ord' };
const A = aggregate(D, '2026-01', '2026-11', keys), B = aggregate(D, '2025-01', '2025-11', keys);
const booked = (a, b) => D.rows.filter(r => r.d.slice(0, 7) >= a && r.d.slice(0, 7) <= b).reduce((s, r) => s + r.x, 0);
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b}`);

test('resultatet är exakt lika med bokförda rader, oavsett nyckel', () => {
  assert.equal(total(A.cells).res, booked('2026-01', '2026-11'));
  for (const k of KEYS) assert.equal(total(aggregate(D, '2026-01', '2026-11', { 5010: k, 7210: k, 5420: k, 6310: k, 7832: k, 6550: k }).cells).res, booked('2026-01', '2026-11'));
});
test('varje nedbrytning summerar exakt till totalen, rad för rad', () => {
  const T = total(A.cells);
  for (const d of ['k', 'p', 'r']) for (const l of ['int', 'mat', 'tb1', 'frt', 'tb2', 'prod', 'tb3', 'gem', 'res'])
    assert.equal([...groupBy(A.cells, d).values()].reduce((s, C) => s + total(C)[l], 0), T[l]);
  assert.equal(A.cells.reduce((s, c) => s + Object.values(c.a).reduce((x, y) => x + y, 0), 0), T.res);
});
test('fördelning tappar aldrig ören', () => {
  assert.deepEqual(split(-100, [1, 1, 1]).reduce((a, b) => a + b), -100);
  assert.deepEqual(split(1, [0, 0, 5]), [0, 0, 1]);
  assert.deepEqual(split(999, [3, 0, 7, 0]).map(x => x === 0), [false, true, false, true]);
});
test('pris, volym, mix och kostnad förklarar hela skillnaden i varje urval', () => {
  const F = [{}, ...['k', 'p', 'r'].flatMap(d => [...groupBy(A.cells, d).keys()].map(k => ({ [d]: k })))];
  for (const f of F) {
    const a = pick(A.cells, f), b = pick(B.cells, f), X = explain(b, a);
    near(X.effects.reduce((s, e) => s + e.v, 0), total(a).res - total(b).res, 600);
    for (const e of X.effects) near(e.by.reduce((s, x) => s + x.v, 0), e.v, 100);
  }
});
const cell = (k, q, int, mat) => sums({ id: k, k, p: '', r: '', q, int, mat, frt: 0, prod: 0, gem: 0 });
const eff = (a, b) => Object.fromEntries(explain(a, b).effects.map(e => [e.id, Math.round(e.v)]));
test('handräknat: 10 ton à 100/60 blir 12 ton à 110/70', () => {
  assert.deepEqual(eff([cell('x', 10, 1000, -600)], [cell('x', 12, 1320, -840)]), { vol: 80, pris: 120, mat: -120 });
});
test('handräknat: ren mixförskjutning', () => {
  // Marginal 50 och 10 per ton, 10+10 ton blir 5+15. Samma volym, 5 ton × −40.
  assert.deepEqual(eff([cell('a', 10, 1000, -500), cell('b', 10, 1000, -900)], [cell('a', 5, 500, -250), cell('b', 15, 1500, -1350)]), { mix: -200 });
});
test('nya, tappade och volymlösa affärer hamnar rätt', () => {
  assert.deepEqual(eff([cell('a', 1, 500, -100)], [cell('b', 2, 900, -300)]), { ny: 600, bort: -400 });
  const X = explain([cell('a', 0, 500, -100)], [cell('a', 0, 700, -200)]);
  assert.equal(X.hasVol, false);
  assert.deepEqual(X.effects.map(e => [e.id, e.v]), [['u_int', 200], ['u_mat', -100]]);
});
test('simulering, målpris och tålig volym stämmer med varandra', () => {
  const T = total(A.cells), a = { f: {}, v: 0, m: 0, t: 0 }, up = total(simulate(A.cells, [{ ...a, p: priceForMargin(T, 8) }]));
  near(up.res / up.int, .08, 1e-9);
  near(total(simulate(A.cells, [{ ...a, p: 3, v: breakEvenVolume(T, 3) }])).tb3, T.tb3, 1);
  assert.equal(breakEvenVolume({ tb3: -5, int: 10 }, 3), null);
  assert.equal(total(simulate(A.cells, [], 10)).gem, total(simulate(A.cells, [])).gem * 1.1);
});
test('saknad volym faller tillbaka på intäkter och tomma perioder kraschar inte', () => {
  const r = (a, k, x) => ({ d: '2026-01-01', v: '1', a, k, p: '', r: '', q: 0, x });
  const N = { rows: [r('3010', 'A', 300), r('3010', 'B', 100), r('5010', '', -100)], map: {} }, X = aggregate(N, '2026-01', '2026-01', { 5010: 'ton' });
  assert.deepEqual(X.fell, ['5010']);
  assert.deepEqual(X.cells.map(c => c.gem), [-75, -25]);
  assert.deepEqual(aggregate(N, '2020-01', '2020-02', {}).cells, []);
  assert.deepEqual(findings([], []), []);
  assert.equal(aggregate({ rows: [r('5010', '', -100)], map: {} }, '2026-01', '2026-01', {}).cells[0].res, -100);
});
test('BAS-konton och perioder', () => {
  assert.deepEqual(['3010', '4010', '5710', '5010', '7210', '8310', '1510', 'Övrigt'].map(basCat), ['int', 'mat', 'frt', 'gem', 'gem', 'ej', 'ej', 'gem']);
  assert.equal(shift('2026-01', -1), '2025-12');
  assert.deepEqual(compareRange('2026-01', '2026-03', 'fore'), ['2025-10', '2025-12']);
  assert.deepEqual(compareRange('2026-01', '2026-03', 'ar'), ['2025-01', '2025-03']);
  assert.equal(months(D.rows).length, 23);
});
