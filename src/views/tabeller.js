import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import * as F from '../app/format.js';
import { store } from '../app/model.js';
import { opt } from './parts.js';
import { ic } from '../app/icons.js';
import { an, rowClass, amount, badge, p1, ruleText, rowHead } from './rparts.js';

const cur = () => { const L = store.Q.tables; return L[Math.min(store.S.table, L.length - 1)]; };
const colsNow = T => T.cols.filter(c => store.Q.cmp >= 0 || !['cmp', 'diff'].includes(c));
const head = c => c === 'cmp' ? store.R.cols[store.Q.cmp] : c === 'amt' ? store.Q.unit : t('col.' + c);
function cell(A, r, c) {
  const u = A.rules.find(x => x.row === r.code);
  return { amt: () => amount(r.v), pct: () => p1(r.pct), rule: () => u ? ruleText(u) : '', status: () => A.status[r.code] || '', cmp: () => amount(r.c), diff: () => F.signed(r.d, amount) }[c]();
}
export const quick = k => { const A = an(); return ({ level: A.levels, sum: A.rows.filter(r => r.role !== 'row'), all: A.rows, missed: A.rows.filter(r => ['warn', 'bad'].includes(A.status[r.code])), pins: A.rows.filter(r => store.Q.pins.includes(r.code)) })[k].map(r => r.code); };

export default function tabeller() {
  const { Q, S, R } = store, A = an(), T = cur(), cols = colsNow(T), rows = A.rows.filter(r => T.rows.includes(r.code)), all = ['amt', 'pct', 'rule', 'status', ...(Q.cmp >= 0 ? ['cmp', 'diff'] : [])];
  const box = (kind, k, label, on) => `<label class="ck"><input type="checkbox" id="${kind}-${esc(k)}" data-${kind}="${esc(k)}"${on ? ' checked' : ''}><span>${label}</span></label>`;
  return `<div class="top"><button data-act="toReport2">${ic('back', 20)}${esc(t('rp.back'))}</button><button class="pri" data-act="copyTable">${esc(t('tb.copy'))}</button></div>
  <div class="two"><section class="pan"><h1 class="h2">${esc(T.name || t('tb.default'))}</h1><p class="mut sm">${esc([R.title, R.cols[Q.col]].filter(Boolean).join(', '))}</p>
  ${rows.length ? `<div class="scroll"><table id="tb"><thead><tr><th class="cd">${esc(t('rp.code'))}</th><th class="nm">${esc(t('pl.row'))}</th>${cols.map(c => `<th>${esc(head(c))}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr data-key="${esc(r.code)}" class="${r === A.base || r === A.levels.at(-1) ? 'band' : rowClass(r)}"><td class="cd"><span class="code">${esc(r.code)}</span></td><td class="nm">${esc(r.label)}</td>${cols.map(c => `<td${c === 'pct' ? ' class="pc"' : ''}>${c === 'status' ? badge(cell(A, r, c), true) : esc(cell(A, r, c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<p>${esc(t('tb.empty'))}</p>`}</section>
  <section class="pan"><div class="seg">${[['level', 'rp.levels'], ['sum', 'rp.sums'], ['missed', 'tb.missed'], ['all', 'rp.all']].map(([k, l]) => `<button data-act="quick" data-k="${k}">${esc(t(l))}</button>`).join('')}</div>
  <details class="more" data-key="edit"><summary>${esc(t('tb.edit'))}</summary><div class="cks">${all.map(c => box('tcol', c, esc(t('col.' + c)), T.cols.includes(c))).join('')}</div><h3>${esc(t('tb.rows'))}</h3><div class="cks one">${A.rows.map(r => box('trow', r.code, rowHead(r), T.rows.includes(r.code))).join('')}</div></details>
  <label class="gap">${esc(t('tb.name'))}<input id="tname" maxlength="80" value="${esc(T.name)}" placeholder="${esc(t('tb.default'))}"></label>
  <div class="chips tools"><label>${esc(t('tb.pick'))}<select id="table">${Q.tables.map((x, i) => opt(i, x.name || t('tb.default'), x === T)).join('')}</select></label><button data-act="newTable">${esc(t('tb.new'))}</button>${Q.tables.length > 1 ? `<button data-act="delTable">${esc(t('tb.del'))}</button>` : ''}</div></section></div>`;
}
/** Tabellen som formaterad HTML (Excel, Word, mejl) och som ren text. */
export function tableForCopy() {
  const { Q, R } = store, A = an(), T = cur(), cols = colsNow(T), rows = A.rows.filter(r => T.rows.includes(r.code)), top = A.levels.at(-1);
  const st = { ok: '#1d7a46', warn: '#8a5a00', bad: '#b3301a' }, text = (r, c) => { const x = cell(A, r, c); return c === 'status' ? x && t('st.' + x) : x; };
  const raw = (r, c) => c === 'amt' ? r.v : c === 'cmp' ? r.c : c === 'diff' ? r.d : null, plain = s => String(s).replace(/−/g, '-').replace(/[\t\n]/g, ' ').replace(/^[=+@]/, "'$&"), dot = x => String(x).replace('.', F.n(1.5, 1)[1]);
  const td = 'border-bottom:1px solid #d3cec6;padding:4px 10px;', title = T.name || t('tb.default');
  const html = `<table style="border-collapse:collapse;font-family:Calibri,Arial,sans-serif;font-size:11pt;color:#141210"><tr><td colspan="${cols.length + 1}" style="font-size:14pt;font-weight:bold;padding:4px 10px">${esc(title)}</td></tr><tr>${[[R.title, R.cols[Q.col]].filter(Boolean).join(', '), ...cols.map(head)].map((h, i) => `<th style="background:#141210;color:#ffffff;padding:5px 10px;text-align:${i ? 'right' : 'left'}">${esc(h)}</th>`).join('')}</tr>${rows.map(r => {
    const band = r === A.base || r === top, bg = band ? '#d3cec6' : r.role === 'level' ? '#e7e4df' : r.role === 'sum' ? '#f3f0eb' : '#ffffff', b = r.role === 'row' ? '' : 'font-weight:bold;';
    return `<tr><td style="${td}${b}background:${bg}">${esc(r.code === r.label ? r.label : r.code + ' ' + r.label)}</td>${cols.map(c => `<td style="${td}${b}background:${bg};text-align:right;white-space:nowrap;${c === 'status' && A.status[r.code] ? `color:${st[A.status[r.code]]};` : ''}${raw(r, c) == null ? '' : "mso-number-format:'#,##0';"}"${raw(r, c) == null ? '' : ` x:num="${raw(r, c)}"`}>${esc(text(r, c))}</td>`).join('')}</tr>`;
  }).join('')}</table>`;
  return { html, text: [[t('pl.row'), ...cols.map(head)], ...rows.map(r => [plain(r.code === r.label ? r.label : r.code + ' ' + r.label), ...cols.map(c => raw(r, c) == null ? plain(text(r, c)) : dot(raw(r, c)))])].map(r => r.join('\t')).join('\n') };
}
