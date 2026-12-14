#!/usr/bin/env node
/*
 * Règles de volume du moteur audio, vérifiées sans rien entendre (navigateur invisible, --mute-audio) :
 * silence avant le premier geste, thème selon le lieu, baisse de 40 % en dialogue, étouffement en pause,
 * suspension à la perte du focus, volumes du menu commun.
 */
import { serveur, navigateur, nouvellePartie } from './lib.mjs';

const srv = await serveur();
const browser = await navigateur();
let echecs = 0;
const verdict = (ok, texte) => {
  if (!ok) echecs++;
  console.log(`${ok ? 'OK   ' : 'ÉCHEC'} ${texte}`);
};
const proche = (a, b, e = 0.02) => Math.abs(a - b) <= e;

const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  localStorage.setItem('latinus_options', JSON.stringify({ vitesseTexte: 'instantane' }));
  localStorage.setItem('salle_reglages_secret-of-latinus', JSON.stringify({ music: 0.5, sfx: 0.8, difficulty: 'normal' }));
});
const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
const etat = () => page.evaluate(() => window.__musique.etat());
const attendre = (ms) => page.waitForTimeout(ms);

await page.goto(srv.url);
await attendre(2000);
let e = await etat();
verdict(!e.demarre && e.contexte === 'absent', `avant le premier geste : aucun contexte audio créé (${e.contexte})`);

await nouvellePartie(page);
e = await etat();
verdict(e.demarre && e.contexte === 'running', `après un geste : le contexte audio tourne (${e.contexte})`);
verdict(e.theme === 'atelier', `nouvelle partie : thème « atelier » pendant l'ouverture (${e.theme})`);
verdict(proche(e.musique, Math.pow(0.5, 1.6) * 0.9, 0.01), `volume de musique du menu commun (50 %) appliqué : ${e.musique.toFixed(3)}`);
verdict(e.duck > 0.55 && e.duck < 0.65, `dialogue en cours : musique réduite de 40 % (facteur ${e.duck.toFixed(2)})`);

for (let i = 0; i < 60; i++) {
  await page.keyboard.press('Space');
  await attendre(90);
}
await attendre(1200);
e = await etat();
verdict(e.theme === 'marais' && !e.dialogue && proche(e.duck, 1, 0.03), `après le réveil : thème « marais », volume plein (${e.theme}, ${e.duck.toFixed(2)})`);

// Bibracte et combat selon la position et les bêtes.
await page.evaluate(() => {
  const w = window.__world;
  w.hero.setPosition(900, 120);
  w.dog.setPosition(880, 120);
});
await attendre(1200);
e = await etat();
verdict(e.theme === 'bibracte', `à Bibracte : thème « bibracte » (${e.theme})`);
await page.evaluate(() => {
  const w = window.__world;
  w.hero.setPosition(340, 250);
  w.dog.setPosition(320, 250);
});
await attendre(1200);
e = await etat();
verdict(e.theme === 'combat', `près d'un sanglier : thème « combat » (${e.theme})`);

// Pause : musique étouffée.
await page.keyboard.press('Escape');
await attendre(700);
e = await etat();
verdict(e.pause && e.filtre < 1500, `menu de pause : musique étouffée (filtre ${Math.round(e.filtre)} Hz)`);
await page.keyboard.press('Escape');
await attendre(900);
e = await etat();
verdict(!e.pause && e.filtre > 10000, `reprise : son net (filtre ${Math.round(e.filtre)} Hz)`);

// Perte et retour du focus.
await page.evaluate(() => window.dispatchEvent(new Event('blur')));
await attendre(400);
e = await etat();
verdict(e.contexte === 'suspended', `fenêtre sans focus : audio suspendu (${e.contexte})`);
await page.evaluate(() => window.dispatchEvent(new Event('focus')));
await attendre(400);
e = await etat();
verdict(e.contexte === 'running', `focus retrouvé : audio relancé (${e.contexte})`);

// Volume modifié dans le menu commun.
await page.evaluate(() => {
  localStorage.setItem('salle_reglages_secret-of-latinus', JSON.stringify({ music: 0, sfx: 0.8, difficulty: 'normal' }));
});
verdict(erreurs.length === 0, `aucune erreur de page${erreurs.length ? ' : ' + erreurs[0] : ''}`);
await ctx.close();
await browser.close();
srv.close();
process.exit(echecs ? 1 : 0);
