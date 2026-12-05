import { mkdirSync, renameSync } from 'node:fs';
import { chromium } from '@playwright/test';

// The backup video: the guided tour, played at reading pace and recorded with its captions.
// Usage, from the repository root:  npm run video -w app -- [address of the app]
// Without an address it records the local dev server. No sound: the captions carry the story.

const adresse = process.argv[2] ?? 'http://localhost:5173';
const LECTURE_MS = 6500;
const dossier = 'video';

mkdirSync(dossier, { recursive: true });
const navigateur = await chromium.launch();
const contexte = await navigateur.newContext({
	viewport: { width: 1280, height: 720 },
	recordVideo: { dir: dossier, size: { width: 1280, height: 720 } }
});
const page = await contexte.newPage();
await page.goto(new URL('/?demo', adresse).href);
await page.waitForLoadState('networkidle');

const visite = page.getByRole('region', { name: 'Visite guidée' });
const [, total] = (await visite.locator('.compte').innerText()).split('/').map(Number);
for (let etape = 1; etape <= total; etape++) {
	await visite.getByText(`${etape} / ${total}`).waitFor();
	await page.waitForTimeout(LECTURE_MS);
	if (etape < total) await page.keyboard.press('ArrowRight');
}

await contexte.close();
const fichier = `${dossier}/brain-scan-secours.webm`;
const video = page.video();
if (!video) throw new Error("Aucune vidéo : le contexte n'enregistrait pas");
renameSync(await video.path(), fichier);
await navigateur.close();
console.log(`Vidéo enregistrée : app/${fichier} (${Math.round((total * LECTURE_MS) / 1000)} s)`);
