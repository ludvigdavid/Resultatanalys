export const p2 = n => String(n).padStart(2, '0');
export const shift = (m, n) => {
  const t = +m.slice(0, 4) * 12 + +m.slice(5) - 1 + n;
  return Math.floor(t / 12) + '-' + p2(t % 12 + 1);
};
export const gap = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5) - +a.slice(5));
export function months(rows) {
  let a = '9999-99', b = '0000-00';
  for (const t of rows) { const m = t.d.slice(0, 7); if (m < a) a = m; if (m > b) b = m; }
  const out = [];
  for (let m = a; m <= b && out.length < 600; m = shift(m, 1)) out.push(m);
  return out;
}
export const compareRange = (from, to, mode) => mode === 'ar'
  ? [shift(from, -12), shift(to, -12)]
  : [shift(from, -gap(from, to) - 1), shift(from, -1)];

/** Tolkar ett datum till ÅÅÅÅ-MM-DD, annars null. */
export function day(s) {
  s = String(s ?? '').trim();
  let m, y, o, d;
  if ((m = s.match(/^(\d{4})[-/.]?(\d{2})(?:[-/.]?(\d{2}))?(?:[T ].*)?$/))) [y, o, d] = [m[1], m[2], m[3] || '01'];
  else if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) [y, o, d] = [m[3], p2(m[2]), p2(m[1])];
  else return null;
  const t = new Date(Date.UTC(+y, +o - 1, +d));
  return +y > 1900 && t.getUTCMonth() === +o - 1 && t.getUTCDate() === +d ? `${y}-${o}-${d}` : null;
}
