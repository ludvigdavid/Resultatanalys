import { esc } from '../app/dom.js';
import { t } from '../app/i18n.js';
import { ic } from '../app/icons.js';
import { store } from '../app/model.js';
import { canUpdate, update } from '../app/update.js';
import { reportSettings } from './krav.js';

/** En rad med knappar för ett val som sparas i webbläsaren. */
const choice = (k, label, options) => `<div class="set"><b>${esc(label)}</b><div class="seg even n${options.length}" role="group" aria-label="${esc(label)}">${options.map(([v, l, col]) => `<button id="pref-${k}-${v}" data-act="pref" data-k="${k}" data-v="${v}" aria-pressed="${store.P[k] === v}">${col ? `<i class="sw ${col}"></i>` : ''}${esc(l)}</button>`).join('')}</div></div>`;

export default function settings() {
  const show = store.S.show || 'all';
  return `<div class="top"><button data-act="back">${ic('back', 20)}${esc(t('rp.back'))}</button></div><h1>${esc(t('settings'))}</h1>
  <div class="two"><section class="pan"><h2>${esc(t('settings.look'))}</h2>
  ${choice('accent', t('settings.accent'), [['blue', t('accent.blue'), 'blue'], ['stone', t('accent.stone'), 'stone']])}
  ${choice('theme', t('settings.theme'), ['auto', 'light', 'dark'].map(x => [x, t('theme.' + x)]))}
  ${choice('lang', t('settings.lang'), [['sv', 'Svenska'], ['en', 'English']])}</section>
  ${store.mode === 'report' ? `<section class="pan" data-key="report"><h2>${esc(t('settings.report'))}</h2>
  <div class="set"><b>${esc(t('settings.rows'))}</b><div class="seg even n3" role="group" aria-label="${esc(t('settings.rows'))}">${[['all', 'rp.all'], ['sum', 'rp.sums'], ['level', 'rp.levels']].map(([k, l]) => `<button id="show-${k}" data-act="show" data-s="${k}" aria-pressed="${show === k}">${esc(t(l))}</button>`).join('')}</div></div>
  ${reportSettings()}</section>` : ''}</div>
  <section class="pan about" data-key="about"><h2>${esc(t('up.title'))}</h2><p><b>${esc(t('up.version', { v: APP_VERSION }))}</b>${canUpdate ? `<br><span class="mut sm" role="status">${esc(t(update.state ? 'up.' + update.state : 'up.auto', { v: update.version }))}</span>` : ''}</p>
  ${!canUpdate ? '' : update.state === 'new' ? `<button class="pri full" data-act="updateNow">${esc(t('up.now'))}</button>` : `<button class="full" data-act="checkUpdate"${update.state === 'checking' ? ' disabled' : ''}>${esc(t('up.check'))}</button>`}
  <p class="mut sm gap">${esc(t('settings.about'))}</p></section>`;
}
