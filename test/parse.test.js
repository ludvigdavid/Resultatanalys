import test from 'node:test';
import assert from 'node:assert/strict';
import { num, csv, decode, parseSIE, guess, findTable, readTable, normalizeSigns } from '../src/core/parse.js';
import { day } from '../src/core/dates.js';
import { serialDay } from '../src/core/xlsx.js';

test('tal', () => {
  for (const [s, v] of [['1 234,50', 1234.5], ['1\u00a0234', 1234], ['1.234,50', 1234.5], ['1,234.50', 1234.5], ['1.234.567', 1234567], ['-12', -12], ['−3,5', -3.5], ['(5)', -5], ['12-', -12], ['250 kr', 250], [7, 7]]) assert.equal(num(s), v, String(s));
  for (const s of ['', 'abc', '12a', null, '1-2']) assert.ok(isNaN(num(s)), String(s));
});
test('datum', () => {
  for (const [s, v] of [['20260115', '2026-01-15'], ['2026-01-15 10:22', '2026-01-15'], ['15/1/2026', '2026-01-15'], ['2026-03', '2026-03-01'], ['2026-02-31', null], ['99999999', null], ['x', null], ['', null]]) assert.equal(day(s), v, s);
  assert.equal(serialDay(46037), '2026-01-15');
  assert.equal(serialDay(46037.9999), '2026-01-15');
});
const SIE = `#FLAGGA 0\r\n#FORMAT PC8\r\n#FNAMN "Växjö \\"Test\\" AB"\r\n#KONTO 3010 "Försäljning"\r\n#DIM 1 "Kostnadsställe"\r\n#OBJEKT 1 "10" "Göteborg"\r\n#VER A 1 20260115 "x"\r\n{\r\n#TRANS 1510 {} 1250.00\r\n#TRANS 3010 {1 "10"} -1000.00 "" "" 5\r\n#BTRANS 4010 {} 999\r\n#RTRANS 4010 {} 600.10\r\n#TRANS 4010 {"1" "10"} 600.10\r\n#TRANS 8310 {} -5\r\n}\r\n`;
test('SIE 4 med CP437, objekt och rättelserader', () => {
  const map = { å: 134, ä: 132, ö: 148, Å: 143, Ä: 142, Ö: 153 };
  const s = parseSIE(decode(Uint8Array.from([...SIE].map(c => map[c] ?? c.charCodeAt(0))).buffer, true));
  assert.equal(s.firm, 'Växjö "Test" AB');
  assert.equal(s.names[3010], 'Försäljning');
  assert.deepEqual(s.rows.map(r => [r.a, r.x, r.r, r.q, r.v]), [['3010', 100000, 'Göteborg', 5, 'A 1'], ['4010', -60010, 'Göteborg', 0, 'A 1']]);
  assert.equal(s.financial, 1);
  assert.deepEqual(s.labels, { r: 'Kostnadsställe' });
});
test('CSV med citattecken, titelrad och trasiga rader', () => {
  const T = findTable(csv('Rapport\r\nDatum;Kund;Ton;Intäkt;Materialkostnad;Fraktkostnad\r\n2026-01-02;"A;""B""";2,5;1 000,50;600;50\r\nfel;x;1;1;1;1\r\n2026-01-03;C;1;-100;-60;0\r\n'.replace('Rapport', 'Rapport;;')));
  const m = guess(T.rows[0]), r = readTable(T.rows, m, T.offset);
  assert.deepEqual(m, { d: 0, k: 1, q: 2, int: 3, mat: 4, frt: 5 });
  assert.deepEqual(r.bad, [4]);
  assert.equal(r.rows[0].k, 'A;"B"');
  const n = normalizeSigns({ rows: r.rows, map: r.map });
  assert.deepEqual(n.rows.map(x => [x.a, x.x, x.q]), [['@int', 100050, 2.5], ['@mat', -60000, 0], ['@frt', -5000, 0], ['@int', -10000, -1], ['@mat', 6000, 0]]);
});
test('kontorader med bokföringstecken', () => {
  const T = csv('Datum\tKonto\tBelopp\n2026-01-02\t3010 Försäljning\t-500\n2026-01-02\t4010\t200\n'), r = readTable(T, guess(T[0]));
  assert.equal(r.names[3010], 'Försäljning');
  assert.deepEqual(normalizeSigns({ rows: r.rows, map: {} }).rows.map(x => x.x), [50000, -20000]);
});
test('obligatoriska kolumner', () => {
  assert.equal(readTable([['a'], ['b']], {}).error, 'date');
  assert.equal(readTable([['a'], ['b']], { d: 0, a: 0 }).error, 'amount');
  assert.equal(findTable([['x']]), null);
});
