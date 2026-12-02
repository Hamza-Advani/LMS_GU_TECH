// Renders public/favicon.svg to the PNG app icons (run: node icons.mjs). Needs Edge or Chrome.
import { chromium } from 'playwright-core'; import fs from 'node:fs';
const svg = fs.readFileSync(new URL('../frontend/public/favicon.svg', import.meta.url), 'utf8');
const EXE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p => fs.existsSync(p));
const b = await chromium.launch({ executablePath: EXE, headless: true });
for (const [size, file, pad] of [[192, 'icon-192.png', 14], [512, 'icon-512.png', 36], [180, 'apple-touch-icon.png', 14]]) {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<body style="margin:0;display:grid;place-items:center;width:${size}px;height:${size}px;background:#faf8f7"><div style="width:${size - pad * 2}px;height:${size - pad * 2}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body>`);
  await p.screenshot({ path: new URL(`../frontend/public/icons/${file}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') }); await p.close();
}
await b.close(); console.log('icons written');
