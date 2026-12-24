/** Versionskoll. Hämtar bara version.json från sidans egen adress, och aldrig i den fristående filen eller på claude.ai. */
const URL_V = new URLSearchParams(location.search).get('v');
export const canUpdate = !IS_ARTIFACT && /^https?:$/.test(location.protocol);
/** state: '' | 'checking' | 'latest' | 'new' | 'fail' */
export const update = { state: '', version: '' };

/** Är a en högre version än b? */
export function isNewer(a, b) {
  const [x, y] = [a, b].map(v => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
export async function check() {
  if (!canUpdate) return false;
  try {
    const r = await fetch(`version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(String(r.status));
    const v = String((await r.json()).version || '');
    if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error('version');
    Object.assign(update, isNewer(v, APP_VERSION) ? { state: 'new', version: v } : { state: 'latest', version: '' });
  } catch { if (update.state !== 'new') update.state = 'fail'; }
  return update.state === 'new';
}
/** Har vi redan laddat om till den versionen, men servern gav den gamla sidan, väntar vi i stället för att ladda om i en slinga. */
export const tried = () => URL_V === update.version;
export const reload = () => location.replace(`${location.pathname}?v=${encodeURIComponent(update.version)}${tried() ? '&t=' + Date.now() : ''}${location.hash}`);
