/** Ritar om static/*.png från src/icon.svg. Körs bara när ikonen ändras. */
const { execSync } = require('node:child_process'), fs = require('node:fs');
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
(async () => {
  const b = await pw.chromium.launch(), svg = fs.readFileSync('src/icon.svg', 'utf8');
  for (const [name, n] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) {
    const p = await b.newPage({ viewport: { width: n, height: n } });
    await p.setContent(`<style>body{margin:0}svg{display:block;width:${n}px}</style>${svg}`);
    await p.screenshot({ path: `static/${name}.png` });
  }
  await b.close();
})();
