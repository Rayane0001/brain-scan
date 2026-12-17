// Screenshots of the live site's demo journey, in French, into ./shots/: node shots.mjs
import { createRequire } from 'node:module';
const require = createRequire(new URL('../../../app/', import.meta.url));
const { chromium } = require('@playwright/test');
const base = 'https://vibe-coding-arena-2.brainscan.workers.dev';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.5, locale: 'fr-FR' });
p.on('pageerror', (e) => console.log('pageerror', e.message));
const shot = async (n) => { await p.waitForTimeout(3500); await p.screenshot({ path: `shots/${n}.png` }); console.log('shot', n); };
await p.goto(base + '/scan?corpus=vca&demo', { waitUntil: 'networkidle' });
await p.getByText('FR', { exact: true }).first().click(); await p.reload({ waitUntil: 'networkidle' }); await shot('demo-0');
for (let i = 1; i <= 6; i++) { await p.keyboard.press('ArrowRight'); await shot('demo-' + i); }
await p.goto(base + '/connecter?corpus=vca', { waitUntil: 'networkidle' }); await shot('connecter');
await p.goto(base + '/coller?cas=air-canada', { waitUntil: 'networkidle' }); await shot('coller');
await p.goto(base + '/', { waitUntil: 'networkidle' }); await shot('accueil');
await p.goto(base + '/pitch', { waitUntil: 'networkidle' }); await shot('pitch-1');
await b.close();
