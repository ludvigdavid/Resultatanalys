/** Liten läsare för .xlsx: packar upp filen och läser cellvärden. Inget bibliotek och inga nätanrop. */
const MAX = 300e6;
async function inflate(u) {
  const rd = new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    n += value.length;
    if (n > MAX) throw Error('xlsx');
    parts.push(value);
  }
  return new Blob(parts).text();
}
function directory(buf) {
  const v = new DataView(buf), files = new Map();
  let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw Error('xlsx');
  let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    const n = v.getUint16(p + 28, true), name = new TextDecoder().decode(new Uint8Array(buf, p + 46, n));
    files.set(name, { method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), at: v.getUint32(p + 42, true) });
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return async name => {
    const f = files.get(name);
    if (!f) return '';
    const u = new Uint8Array(buf, f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), f.size);
    return f.method === 0 ? new TextDecoder().decode(u) : inflate(u);
  };
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const un = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ENT[n] ?? m);
const attr = (s, n) => (s.match(new RegExp(`(?:^|\\s)${n}="([^"]*)"`)) || [])[1];
const texts = s => [...s.replace(/<rPh\b[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m => un(m[1])).join('');
const col = ref => [...ref.replace(/\d+/g, '')].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
export function serialDay(n, d1904 = false) {
  const t = new Date(Date.UTC(1899, 11, 30) + Math.floor(n + (d1904 ? 1462 : 0) + 1e-6) * 864e5);
  return isNaN(+t) ? '' : t.toISOString().slice(0, 10);
}
/** Returnerar arbetsbokens blad som [{name, rows}], med datum som ÅÅÅÅ-MM-DD. */
export async function readXlsx(buf) {
  const raw = directory(buf);
  const file = async n => (await raw(n)).replace(/(<\/?)[a-z]\w*:(?=[a-z])/gi, '$1');
  const [book, rels, strings, styles] = await Promise.all(['xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/sharedStrings.xml', 'xl/styles.xml'].map(file));
  if (!book) throw Error('xlsx');
  const shared = [...strings.matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g)].map(m => texts(m[1]));
  const fmt = Object.fromEntries([...styles.matchAll(/<numFmt\s([^>]*)>/g)].map(m => [attr(m[1], 'numFmtId'), un(attr(m[1], 'formatCode') || '')]));
  const isDate = id => (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 36) || (id >= 50 && id <= 58) || /[yd]/i.test((fmt[id] || '').replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''));
  const xfs = (styles.match(/<cellXfs[\s\S]*?<\/cellXfs>/) || [''])[0];
  const dates = [...xfs.matchAll(/<xf\s([^>]*)>/g)].map(m => isDate(+(attr(m[1], 'numFmtId') || 0)));
  const d1904 = /date1904="(1|true)"/.test(book);
  const target = Object.fromEntries([...rels.matchAll(/<Relationship\s([^>]*)>/g)].map(m => [attr(m[1], 'Id'), attr(m[1], 'Target')]));
  const out = [];
  for (const m of book.matchAll(/<sheet\s([^>]*)>/g)) {
    const t = target[(m[1].match(/\s\w+:id="([^"]*)"/) || [])[1]] || '';
    const xml = await file(t.startsWith('/') ? t.slice(1) : 'xl/' + t), rows = [];
    for (const r of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const row = [];
      for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const body = c[2] || '', type = attr(c[1], 't'), v = (body.match(/<v[^>]*>([\s\S]*?)<\/v>/) || [])[1];
        const ref = attr(c[1], 'r'), i = ref ? col(ref) : row.length;
        if (i > 16384) continue;
        row[i] = type === 's' ? shared[+v] ?? '' : type === 'inlineStr' ? texts(body) : v == null ? ''
          : type === 'str' || type === 'd' ? un(v) : type === 'e' ? '' : type === 'b' ? v
          : dates[+(attr(c[1], 's') || 0)] ? serialDay(+v, d1904) : +v;
      }
      if (row.some(x => x !== '' && x != null)) rows.push(row);
    }
    out.push({ name: un(attr(m[1], 'name') || ''), rows });
  }
  return out;
}
