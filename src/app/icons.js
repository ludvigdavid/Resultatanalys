/** Linjeikoner, 24 × 24. */
const P = {
  rapport: '<path d="M5 4h14v16H5zM9 9h6M9 13h6M9 17h3"/>', dashboard: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  krav: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>', data: '<path d="M12 15V4M8 8l4-4 4 4M4 15v5h16v-5"/>',
  resultat: '<path d="M4 6h16M4 12h11M4 18h6"/>', forandring: '<path d="M3 17l6-6 4 4 8-9M15 6h6v6"/>', atgarder: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', fordelning: '<path d="M12 4v6M12 10L5 16v4M12 10l7 6v4M12 10v10"/>',
  undo: '<path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6"/>', redo: '<path d="M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6"/>', settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>',
  table: '<path d="M4 5h16v14H4zM4 10h16M10 10v9"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', back: '<path d="M15 5l-7 7 7 7"/>',
  pin: '<path d="M12 4l2.5 5.2 5.5.8-4 4 1 5.6-5-2.7-5 2.7 1-5.6-4-4 5.5-.8z"/>',
};
export const ic = (n, size = 22) => `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`;
