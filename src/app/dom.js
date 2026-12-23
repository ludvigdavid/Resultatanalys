/** Skydda text innan den blir HTML. Allt från filer och fält går genom esc. */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

let forced = false;
const key = n => n.nodeType === 1 ? n.id || n.getAttribute('data-key') : null;
/** Uppdaterar bara det som skiljer. Fokus, rullning, öppna listor och reglage under drag lämnas i fred. */
export function morph(from, to) {
  const old = [...from.childNodes], next = [...to.childNodes];
  next.forEach((n, i) => {
    const o = old[i];
    if (!o) from.append(n);
    else if (o.nodeName !== n.nodeName || key(o) !== key(n)) o.replaceWith(n);
    else if (n.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; }
    else {
      for (const a of [...o.attributes]) if (!n.hasAttribute(a.name) && !(o.nodeName === 'DETAILS' && a.name === 'open')) o.removeAttribute(a.name);
      for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
      morph(o, n);
      if (o.nodeName === 'INPUT' && o.type === 'checkbox') /** @type {HTMLInputElement} */ (o).checked = n.hasAttribute('checked');
      else if (o.nodeName === 'INPUT' && o.type !== 'file' && (forced || o !== document.activeElement) && o.value !== n.value) o.value = n.value;
      if (o.nodeName === 'SELECT' && o.value !== n.value) o.value = n.value;
    }
  });
  old.slice(next.length).forEach(o => o.remove());
}
const last = new WeakMap();
/** force: även fältet som har fokus får det nya värdet, till exempel efter Ångra. */
export function paint(el, html, force = false) {
  if (last.get(el) === html && !force) return;
  last.set(el, html);
  const t = document.createElement('template');
  t.innerHTML = html;
  forced = force;
  morph(el, t.content);
}

let timer;
/** Kort besked. En eventuell åtgärd, till exempel Ångra, visas som knapp. */
export function toast(text, action, label) {
  const el = document.getElementById('toast');
  el.innerHTML = `<span>${esc(text)}</span>${action ? `<button data-act="${esc(action)}">${esc(label)}</button>` : ''}`;
  el.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { el.hidden = true; }, 7000);
}
/** Den enda dialogen i appen. <dialog> sköter Esc, fokus och lager. */
export const dialog = {
  open(html) { const d = /** @type {HTMLDialogElement} */ (document.getElementById('dialog')); paint(d, html); if (!d.open) d.showModal(); },
  close() { /** @type {HTMLDialogElement} */ (document.getElementById('dialog')).close(); },
};
