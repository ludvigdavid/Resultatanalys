/** Påhittad resultaträkning. Summorna räknas ut, så att exemplet alltid går ihop. Siffrorna gäller inget verkligt bolag. */
/** Belopp för rader, eller koder som summeras. Minus framför koden drar ifrån.
 * @type {[string, string, any][]} */
const ROWS = [
  ['OMS', 'Omsättning', 412300],
  ['A10', 'Mottagningstjänster, intäkter', 64200], ['A20', 'Försäljning av material, intäkter', 318400], ['A', 'Försäljning', ['A10', 'A20']],
  ['B10', 'Materialinköp', -231500], ['B20', 'Direkta försäljningskostnader', -38900], ['B', 'Kostnad sålt material', ['B10', 'B20']],
  ['C10', 'Uttransporter', -21700], ['C20', 'Lagerförändring', 3150], ['C', 'Uttransport och lager', ['C10', 'C20']],
  ['N1', 'Bruttoresultat 1', ['A', 'B', 'C']],
  ['D10', 'Förare', -9400], ['D20', 'Fordon, drift', -7850], ['D30', 'Fordon, avskrivningar', -2300], ['D40', 'Intransporter, intäkter', 71600], ['D50', 'Inhyrda transporter', -52900], ['D', 'Intransporter', ['D10', 'D20', 'D30', 'D40', 'D50']],
  ['E10', 'Containrar, drift', -3900], ['E20', 'Containrar, avskrivningar', -5600], ['E30', 'Containrar, intäkter', 17300], ['E', 'Containrar', ['E10', 'E20', 'E30']],
  ['F10', 'Produktionstjänster, intäkter', 6200], ['F20', 'Övriga tjänster, intäkter', 1950], ['F', 'Tjänster', ['F10', 'F20']],
  ['N2', 'Bruttoresultat 2', ['N1', 'D', 'E', 'F']],
  ['G10', 'Produktionspersonal', -17900], ['G20', 'Inhyrd personal', -3400], ['G30', 'Maskiner, drift', -11800], ['G40', 'Energi', -6900], ['G50', 'Maskiner, avskrivningar', -6100], ['G60', 'Externa anläggningar', -4300], ['G', 'Produktionskostnader', ['G10', 'G20', 'G30', 'G40', 'G50', 'G60']],
  ['N3', 'Bruttoresultat 3', ['N2', 'G']],
  ['H10', 'Hyror', -7100], ['H20', 'Fastigheter, drift', -4950], ['H30', 'Fastigheter, avskrivningar', -620], ['H', 'Fastighetskostnader', ['H10', 'H20', 'H30']],
  ['J10', 'Löner tjänstemän', -19800], ['J20', 'Resor och utbildning', -2050], ['J30', 'Konsulter', -1480], ['J40', 'IT-kostnader', -6900], ['J50', 'Administration', -1720], ['J', 'Kapacitetskostnader', ['J10', 'J20', 'J30', 'J40', 'J50']],
  ['N4', 'Resultat före kapitalkostnad', ['N3', 'H', 'J']],
  ['K10', 'Kalkylränta', -4300], ['K20', 'Koncerngemensamma tjänster', -6900], ['K30', 'Goodwill', -480], ['K40', 'Kundförluster', -310], ['K', 'Övriga poster', ['K10', 'K20', 'K30', 'K40']],
  ['N5', 'Internt resultat', ['N4', 'K']],
  ['X1', 'EBITDA', ['N5', '-K10', '-K30', '-D30', '-E20', '-G50', '-H30']], ['X2', 'EBIT', ['N5', '-K10']],
];
/** @returns {import('./report.js').Report} */
export function sampleReport() {
  const by = {};
  const rows = ROWS.map(([code, label, a]) => {
    const v = Array.isArray(a) ? a.reduce((s, k) => s + (k[0] === '-' ? -by[k.slice(1)] : by[k]), 0) : a;
    by[code] = v;
    return { code, label, v: [v] };
  });
  return { title: 'Skrotviken Återvinning', demo: true, cols: ['Utfall 2509 - 2608'], rows };
}
export const sampleRules = () => [
  { id: 'a', row: 'N1', op: 'min', unit: 'pct', value: 24, tol: 1 }, { id: 'b', row: 'N3', op: 'min', unit: 'pct', value: 15, tol: 1 },
  { id: 'c', row: 'N4', op: 'min', unit: 'pct', value: 3, tol: .5 }, { id: 'd', row: 'N5', op: 'min', unit: 'pct', value: 1, tol: 1 },
  { id: 'e', row: 'D', op: 'min', unit: 'amt', value: 0, tol: 500 }, { id: 'f', type: 'energy', op: 'max', unit: 'pct', value: 1.5, tol: .3 },
  { id: 'g', type: 'pers', op: 'max', unit: 'pct', value: 13, tol: 1 }, { id: 'h', type: 'depr', op: 'max', unit: 'pct', value: 4, tol: .5 },
];
