#!/usr/bin/env node
/*
 * Neuf captures de jeu réel pour le portail et l'image de partage (1280x720, affichage plein cadre).
 * Navigateur invisible et muet. Usage : node tools/captures.mjs [dossier]   (défaut tmp-captures/photos)
 */
import fs from 'fs';
import { serveur, navigateur, nouvellePartie } from '../tests/lib.mjs';

const out = process.argv[2] || 'tmp-captures/photos';
fs.mkdirSync(out, { recursive: true });
const srv = await serveur();
const browser = await navigateur();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
await ctx.addInitScript(() => localStorage.setItem('latinus_options', JSON.stringify({ vitesseTexte: 'instantane', affichage: 'plein' })));
const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
const att = (ms) => page.waitForTimeout(ms);
const shot = (nom) => page.screenshot({ path: `${out}/${nom}.png` });
const dialogue = (id) => page.evaluate((i) => window.__game.scene.getScene('UIScene').dialogue.start(i), id);
const passer = async (n = 40) => {
  for (let i = 0; i < n; i++) {
    await page.keyboard.press('Space');
    await att(90);
  }
};

await page.goto(srv.url);
await att(2600);
await shot('1-titre');
await nouvellePartie(page);
await att(400);
await shot('2-atelier');
await passer(50);
await att(900);
await shot('3-marais');
await dialogue('diviciacos_rencontre');
await att(500);
await shot('4-diviciacos');
await passer();
await dialogue('gobannos_avant');
await att(500);
await shot('5-gobannos');
await passer();
// Combat contre un sanglier.
await page.evaluate(() => {
  const w = window.__world;
  w.hero.setPosition(318, 268);
  w.dog.setPosition(300, 276);
});
await att(500);
await page.keyboard.down('d');
await att(120);
await page.keyboard.up('d');
await page.keyboard.press('Space');
await att(130);
await shot('6-combat');
await att(1200);
// Anneau.
await page.keyboard.press('Enter');
await att(500);
await shot('7-anneau');
await page.keyboard.press('Escape');
await att(400);
// Bibracte.
await page.evaluate(() => {
  const w = window.__world;
  w.hero.setPosition(905, 150);
  w.dog.setPosition(885, 156);
});
await att(1200);
await shot('8-bibracte');
// Pause commune.
await page.keyboard.press('Escape');
await att(700);
await shot('9-pause');
await page.keyboard.press('Escape');
console.log(erreurs.length ? 'ERREURS : ' + erreurs.join(' | ') : 'neuf captures écrites dans ' + out + ', aucune erreur');
await browser.close();
srv.close();
