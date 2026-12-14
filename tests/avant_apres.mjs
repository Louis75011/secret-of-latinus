#!/usr/bin/env node
/*
 * Captures de la netteté : facteurs d'échelle 1, 1.25, 1.5 et 2, zooms 2 et 3.
 * Usage : node tests/avant_apres.mjs <dossier-sortie>
 */
import fs from 'fs';
import { serveur, navigateur, nouvellePartie } from './lib.mjs';

const out = process.argv[2] || '/tmp/nettete';
fs.mkdirSync(out, { recursive: true });
const srv = await serveur();
const browser = await navigateur();
for (const dpr of [1, 1.25, 1.5, 2]) {
  for (const [w, h] of [[960, 540], [1440, 810]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(srv.url);
    await nouvellePartie(page);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/dialogue_dpr${dpr}_${w}.png` });
    console.log(`dpr ${dpr} ${w}x${h}`, errs.length ? errs : 'ok');
    await ctx.close();
  }
}
await browser.close();
srv.close();
