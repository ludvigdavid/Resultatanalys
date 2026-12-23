import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createStore, migrate, cleanData } from '../src/app/store.js';
import sv from '../src/app/lang/sv.js';
import en from '../src/app/lang/en.js';
import { CATS, LINES, EFFECTS, KEYS } from '../src/core/calc.js';
import { FIELDS } from '../src/core/parse.js';

const mem = () => { const m = {}; return { m, getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const own = () => ({ firm: 'X', demo: false, unit: 'ton', rows: [{ d: '2026-01-01', v: '1', a: '3010', k: 'Hemlig', p: '', r: '', q: 1, x: 12345600 }], map: {}, names: {}, labels: {} });

test('ångra och gör om, även när datan byts ut', () => {
  const s = createStore(mem()), D = s.D;
  s.mark(); s.S.f = { k: 'A' }; s.mark(); s.setData(own());
  assert.ok(s.undo()); assert.equal(s.D, D); assert.deepEqual(s.S.f, { k: 'A' });
  assert.ok(s.undo()); assert.deepEqual(s.S.f, {}); assert.equal(s.undo(), false);
  s.redo(); s.redo(); assert.equal(s.D.firm, 'X');
  s.undo(); s.mark('sl'); s.S.g = 1; s.mark('sl'); s.S.g = 2; s.undo(); assert.equal(s.S.g, 0);
});
test('siffror hamnar aldrig i webbläsarens lagring', () => {
  const m = mem(), s = createStore(m);
  s.setData(own()); s.setPrefs({ map: { 3010: 'int' }, theme: 'dark' });
  assert.doesNotMatch(JSON.stringify(m.m), /Hemlig|123456/);
  assert.equal(createStore(m).P.theme, 'dark');
});
test('appen startar utan lagring och med skadad lagring', () => {
  assert.equal(createStore(null).D.demo, true);
  assert.equal(createStore({ getItem: () => '{trasig', setItem() { throw Error(); } }).P.lang, 'sv');
  assert.doesNotThrow(() => createStore({ getItem() { throw Error(); }, setItem() { throw Error(); } }).setPrefs({ lang: 'en' }));
});
test('arbetsfil fram och tillbaka, skadad fil rör ingenting', () => {
  const a = createStore(mem()), b = createStore(mem());
  a.setData(own()); a.S.goal = 12; a.patchData({ map: { 3010: 'ej' } });
  assert.ok(b.fromFile(a.toFile())); assert.deepEqual(b.D, a.D); assert.deepEqual(b.S, a.S);
  const D = b.D;
  for (const t of ['', '{}', 'null', '{"app":"resultatanalys","v":99,"data":{}}', '{"app":"resultatanalys","v":1,"data":{"rows":[{"x":1}]}}']) assert.equal(b.fromFile(t), false, t);
  assert.equal(b.D, D);
  const o = JSON.parse(a.toFile()); o.state = { from: 7, f: [], acts: [null, { p: 'x' }], line: 'constructor', goal: 1e9 };
  assert.ok(b.fromFile(JSON.stringify(o))); assert.equal(b.S.line, 'res'); assert.equal(b.S.acts[0].p, 0);
  assert.equal(cleanData({ rows: 'x' }), null);
});
test('migreringar körs i ordning', () => {
  const steps = [o => ({ ...o, a: 1 }), o => ({ ...o, b: o.a + 1 })];
  assert.deepEqual(migrate({ v: 1 }, steps, 3), { v: 3, a: 1, b: 2 });
  assert.equal(migrate({ v: 4 }, steps, 3), null);
});
test('alla texter finns på båda språken med samma variabler', () => {
  assert.deepEqual(Object.keys(en), Object.keys(sv));
  const vars = s => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const k in sv) { assert.ok(sv[k] && en[k], k); assert.equal(vars(sv[k]), vars(en[k]), k); }
  const need = [...CATS.map(c => 'cat.' + c), ...LINES.map(l => 'line.' + l.id), ...EFFECTS.map(e => 'eff.' + e), ...EFFECTS.filter(e => e[1] !== '_').map(e => 'help.' + e), ...KEYS.map(k => 'key.' + k), ...FIELDS.map(f => 'f.' + f[0])];
  for (const dir of ['src/app', 'src/views']) for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) for (const m of readFileSync(`${dir}/${f}`, 'utf8').matchAll(/\bt\('([\w.]+)'[,)]/g)) need.push(m[1]);
  assert.ok(need.length > 150);
  for (const k of need) assert.ok(k in sv, 'saknas: ' + k);
});
test('beräkningarna rör aldrig sidan', () => {
  for (const f of readdirSync('src/core')) assert.doesNotMatch(readFileSync('src/core/' + f, 'utf8'), /\b(document|window|localStorage)\b/, f);
});
