import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReport, structure, analyse, pickColumns, defaultBase, guessType } from '../src/core/report.js';
import { sampleReport } from '../src/core/sample-report.js';
import { csv } from '../src/core/parse.js';
import { setupFor, cleanSetup, cleanReport, createStore } from '../src/app/store.js';

const R = sampleReport(), Q = setupFor(R);
test('summor och resultatnivåer hittas genom att räkna efter', () => {
  const s = structure(R.rows), of = c => s.find(x => x.code === c), kids = c => of(c).kids.map(i => s[i].code).join();
  assert.equal(kids('N1'), 'A,B,C'); assert.equal(kids('N2'), 'N1,D,E,F'); assert.equal(kids('N5'), 'N4,K'); assert.equal(kids('D'), 'D10,D20,D30,D40,D50');
  assert.deepEqual(s.filter(x => x.role === 'level').map(x => x.code), ['N1', 'N2', 'N3', 'N4', 'N5']);
  assert.deepEqual(s.filter(x => x.role === 'memo').map(x => x.code), ['OMS', 'X1', 'X2']);
  assert.equal(defaultBase(R.rows, s), 'OMS');
});
test('avrundade summor godtas, fel summor gör det inte', () => {
  const mk = x => structure([['a', 100], ['b', 200], ['c', x]].map(([code, v]) => ({ code, label: '', v: [v] })))[2].role;
  assert.equal(mk(301), 'sum'); assert.notEqual(mk(310), 'sum');
});
test('rapport inklistrad från Excel', () => {
  const T = csv('Resultat\tUtfall 2609 - 2708\tJämförelse 2509 - 2608\tJämförelse YTD 2509 - 2608\t\r\nT Omsättning\t50\t1 000\t1 000\r\nR10 Försäljning, intäkt\t40\t900\t900\r\nR2.1 Inköp av material\t-30\t−500\t-500\r\nBV1 Bruttoresultat\t10\t400\t400\r\nLöner\t-5\t-100\t-100\r\nLöner\t-1\t-50\t-50\r\n');
  const r = parseReport(T);
  assert.deepEqual(r.rows.map(x => x.code), ['T', 'R10', 'R2.1', 'BV1', 'Löner', 'Löner#2']);
  assert.equal(r.rows[2].label, 'Inköp av material'); assert.equal(r.rows[2].v[1], -500);
  assert.deepEqual(pickColumns(r.cols), { col: 1, cmp: -1 });
  assert.equal(parseReport(csv('Datum;Konto;Belopp\n2026-01-01;3010;5\n2026-01-02;3010;5\n2026-01-03;3010;5\n2026-01-04;3010;5')), null);
  assert.equal(parseReport(csv('Kund;Ort;Belopp\nA;X;5\nB;X;5\nC;X;5\nD;X;5')), null);
  assert.equal(parseReport([['x']]), null);
  assert.equal(parseReport([['A Rad', 5], ['B Rad', 6], ['C Rad', 7], ['D Rad', 8]]).cols.length, 1);
});
const rule = r => analyse(R, { ...Q, rules: [{ id: 'x', op: 'min', unit: 'pct', tol: 0, ...r }] }).rules[0];
test('krav: grönt, gult och rött, och beloppet som saknas', () => {
  // Bruttoresultat 1 är 93 650 av 412 300 = 22,71 %
  assert.equal(rule({ row: 'N1', value: 22 }).status, 'ok');
  assert.equal(rule({ row: 'N1', value: 23, tol: 1 }).status, 'warn');
  const r = rule({ row: 'N1', value: 24, tol: 1 });
  assert.equal(r.status, 'bad'); assert.equal(Math.round(r.gap), 412300 * .24 - 93650);
  assert.equal(rule({ row: 'N1', value: 22, base: 'A' }).actual.toFixed(2), (93650 / 382600 * 100).toFixed(2));
  assert.equal(rule({ row: 'D', unit: 'amt', value: 0, tol: 500 }).gap, 850);
});
test('krav på kontotyp mäter kostnaden som positivt tal', () => {
  const r = rule({ type: 'energy', op: 'max', value: 1.5 });
  assert.equal(r.actual.toFixed(3), (6900 / 412300 * 100).toFixed(3)); assert.equal(r.status, 'bad');
  const A = analyse(R, Q), leaf = A.rows.filter(x => x.role === 'row').reduce((s, x) => s + x.v, 0);
  assert.equal(Object.values(A.types).reduce((a, b) => a + b, 0), leaf);
  assert.equal(leaf, A.rows[A.at.N5].v);
});
test('ändrad kontotyp flyttar beloppet', () => {
  const A = analyse(R, { ...Q, types: { G20: 'cons' } });
  assert.equal(A.types.cons, -1480 - 3400);
  assert.equal(guessType({ label: 'Containers, depreciations', v: [-1] }, 0), 'depr');
  assert.equal(guessType({ label: 'Container revenue', v: [1] }, 0), 'rev');
});
test('avvikelser kräver att båda trösklarna passeras', () => {
  const X = { cols: ['a', 'b'], rows: [['p', 110, 100], ['q', 1100, 1000], ['r', 1010, 1000], ['s', 5, 0]].map(([code, ...v]) => ({ code, label: code, v })) };
  const A = analyse(X, { ...cleanSetup({}, X), cmp: 1, thr: { pct: 5, amt: 50 } });
  assert.deepEqual(A.rows.map(r => r.far), [false, true, false, false]);
});
test('nollor och saknad bas ger inget krav i stället för krasch', () => {
  const X = { cols: ['a'], rows: [['p', 0], ['q', 0]].map(([code, v]) => ({ code, label: code, v: [v] })) };
  const A = analyse(X, cleanSetup({ rules: [{ row: 'p', op: 'min', unit: 'pct', value: 5 }] }, X));
  assert.equal(A.rules[0].status, null); assert.equal(A.rows[0].pct, null);
});
test('kraven sparas för egna rapporter, men aldrig siffrorna', () => {
  const m = {}, st = { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }, s = createStore(st), own = { ...R, demo: false, title: 'Hemlig enhet' };
  s.mark(); s.setReport(own); assert.deepEqual(s.Q.rules, []);
  s.patchSetup({ rules: [{ id: 'r1', row: 'N1', op: 'min', unit: 'pct', value: 30, tol: 1 }] });
  assert.doesNotMatch(JSON.stringify(m), /Hemlig|412300|318400/);
  const n = createStore(st); n.setReport(own); assert.equal(n.Q.rules[0].value, 30);
  const f = s.toFile(), o = createStore(null); assert.ok(o.fromFile(f)); assert.deepEqual(o.R, s.R); assert.deepEqual(o.Q, s.Q);
  assert.ok(o.undo()); assert.equal(o.R.demo, true);
});
test('gamla arbetsfiler och skadade rapporter', () => {
  const s = createStore(null), v1 = { app: 'resultatanalys', v: 1, data: { rows: [{ d: '2026-01-01', a: '3010', x: 100 }] }, state: {} };
  assert.ok(s.fromFile(JSON.stringify(v1))); assert.equal(s.mode, 'trans');
  assert.equal(cleanReport({ cols: ['a'], rows: [{ code: 5 }] }), null);
  const q = cleanSetup({ rules: [{ row: 'finnsinte' }, { type: 'x' }, { row: 'N1', value: 'x' }], pins: ['Z'], col: 9, tables: 'x' }, R);
  assert.equal(q.rules.length, 1); assert.equal(q.rules[0].value, 0); assert.equal(q.col, 0); assert.equal(q.tables.length, 1);
});
