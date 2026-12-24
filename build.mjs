/** Bygger dist/index.html (fristående, blockerar alla nätanrop) och dist/artifact.html (för claude.ai). */
import { build } from 'esbuild';
import { readFileSync as read, writeFileSync, mkdirSync } from 'node:fs';
const version = JSON.parse(read('package.json', 'utf8')).version;
const font = read('node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2').toString('base64');
const icon = read('src/icon.svg', 'utf8').trim();
mkdirSync('dist', { recursive: true });
for (const artifact of [false, true]) {
  const r = await build({ entryPoints: ['src/app/main.js'], bundle: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8', define: { APP_VERSION: JSON.stringify(version), IS_ARTIFACT: String(artifact) } });
  const parts = {
    '<!--CSP-->': artifact ? '' : `<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline';font-src data:;img-src data: 'self';manifest-src 'self';connect-src 'self';form-action 'none';base-uri 'none'">`,
    '<!--ICONS-->': artifact ? '' : `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}"><link rel="apple-touch-icon" href="apple-touch-icon.png"><link rel="manifest" href="manifest.webmanifest">`,
    '<!--ICON-->': icon,
    '/*FONT*/': `@font-face{font-family:"Schibsted Grotesk";font-weight:400 900;src:url(data:font/woff2;base64,${font}) format("woff2")}`,
    '/*CSS*/': read('src/style.css', 'utf8'),
    '/*THEME*/': `try{const o=JSON.parse(localStorage.getItem('resultatanalys')),p=o?.theme;if(o?.accent==='stone')document.documentElement.dataset.accent='stone';if(p==='light'||p==='dark'){document.documentElement.dataset.theme=p;document.documentElement.dataset.own=p}}catch{}`,
    '/*JS*/': r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'),
  };
  let html = read('src/index.html', 'utf8');
  for (const k in parts) html = html.replace(k, () => parts[k]);
  writeFileSync(`dist/${artifact ? 'artifact' : 'index'}.html`, html);
}
writeFileSync('dist/version.json', JSON.stringify({ version }) + '\n');
console.log('byggd', version);
