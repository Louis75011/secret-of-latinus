#!/usr/bin/env node
/*
 * Captures de contrôle du rendu (atelier, monde, HUD, anneau, dialogue à portrait).
 * Usage : node tests/vues.mjs <dossier-sortie> [prefixe]
 * Navigateur invisible et muet, 960x540 (zoom 2), rien ne reste ouvert.
 */
import fs from 'fs';
import { serveur, navigateur } from './lib.mjs';

const out = process.argv[2] || 'tmp-captures/vues';
const pre = process.argv[3] || '';
fs.mkdirSync(out, { recursive: true });
const srv = await serveur();
const browser = await navigateur();
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await page.goto(srv.url);
await page.evaluate(() => localStorage.setItem('latinus_options', JSON.stringify({ vitesseTexte: 'instantane' })));
await page.reload();
await page.waitForTimeout(2500);
const shot = (n) => page.screenshot({ path: `${out}/${pre}${n}.png` });
const ui = () => page.evaluate(() => window.__game.scene.getScene('UIScene'));

await shot('1_atelier');
// Passe les dialogues d'ouverture.
for (let i = 0; i < 40; i++) {
  await page.keyboard.press('Space');
  await page.waitForTimeout(120);
}
await page.waitForTimeout(600);
await shot('2_monde');
// Dialogue à portrait (Diviciacos).
await page.evaluate(() => window.__game.scene.getScene('UIScene').dialogue.start('diviciacos_rencontre'));
await page.waitForTimeout(500);
await shot('3_portrait_diviciacos');
for (let i = 0; i < 40; i++) {
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
}
await page.evaluate(() => window.__game.scene.getScene('UIScene').dialogue.start('gobannos_avant'));
await page.waitForTimeout(500);
await shot('4_portrait_gobannos');
for (let i = 0; i < 40; i++) {
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
}
// Anneau.
await page.keyboard.press('Enter');
await page.waitForTimeout(500);
await shot('5_anneau');
await page.keyboard.press('Escape');
await page.waitForTimeout(300);
// Marche : héros déplacé vers la mare.
await page.keyboard.down('d');
await page.waitForTimeout(900);
await shot('6_marche');
await page.keyboard.up('d');
console.log(errs.length ? 'ERREURS ' + JSON.stringify(errs) : 'aucune erreur');
await ctx.close();
await browser.close();
srv.close();
