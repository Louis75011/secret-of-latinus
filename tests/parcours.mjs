#!/usr/bin/env node
/*
 * Critères d'acceptation du lot C : écran-titre, pages d'options / commandes / crédits, clavier, manette simulée,
 * souris, sauvegarde automatique puis « Continuer », pause commune (socle.js) et effet réel des trois difficultés.
 * Navigateur invisible et muet. Usage : node tests/parcours.mjs [dossier-captures]
 */
import fs from 'fs';
import { serveur, navigateur } from './lib.mjs';

const out = process.argv[2] || 'tmp-captures/c';
fs.mkdirSync(out, { recursive: true });
const srv = await serveur();
const browser = await navigateur();
let echecs = 0;
const verdict = (ok, texte) => {
  if (!ok) echecs++;
  console.log(`${ok ? 'OK   ' : 'ÉCHEC'} ${texte}`);
};

/** Une manette factice branchée : boutons au standard (A=0, B=1, Y=3, Start=9, croix 12 à 15). */
const MANETTE = () => {
  const pad = { connected: true, id: 'manette-test', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  window.__pad = pad;
  navigator.getGamepads = () => [pad];
};

async function nouvelOnglet(ctx) {
  const page = await ctx.newPage();
  page.errs = [];
  page.on('pageerror', (e) => page.errs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && page.errs.push(m.text()));
  return page;
}
const attendre = (page, ms) => page.waitForTimeout(ms);
const touche = async (page, k, ms = 140) => {
  await page.keyboard.press(k);
  await attendre(page, ms);
};
const bouton = async (page, i) => {
  await page.evaluate((n) => (window.__pad.buttons[n].pressed = true), i);
  await attendre(page, 140);
  await page.evaluate((n) => (window.__pad.buttons[n].pressed = false), i);
  await attendre(page, 140);
};
const titre = (page) => page.evaluate(() => ({ page: window.__titre.page, idx: window.__titre.idx }));
const lire = (page, expr, arg) => page.evaluate(expr, arg);

const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1, serviceWorkers: 'block' });
await ctx.addInitScript(() => localStorage.getItem('latinus_options') || localStorage.setItem('latinus_options', JSON.stringify({ vitesseTexte: 'instantane' })));
await ctx.addInitScript(MANETTE);
const page = await nouvelOnglet(ctx);
await page.goto(srv.url);
await attendre(page, 2200);

// 1. Titre.
await page.screenshot({ path: `${out}/1_titre.png` });
let t = await titre(page);
verdict(t.page === 'menu' && t.idx === 0, `titre : menu affiché, « Nouvelle partie » sélectionnée sans sauvegarde (${JSON.stringify(t)})`);

// 2. Clavier : Options, retour, Commandes, Crédits.
await touche(page, 'ArrowDown');
await touche(page, 'Space');
t = await titre(page);
verdict(t.page === 'options', 'clavier : Options s\'ouvre');
await page.screenshot({ path: `${out}/2_options.png` });
const avant = await lire(page, () => document.fullscreenElement === null);
await touche(page, 'ArrowRight');
const vitesse = await lire(page, () => JSON.parse(localStorage.getItem('latinus_options')).vitesseTexte);
verdict(vitesse !== 'instantane', `options : la vitesse du texte change et se mémorise (${vitesse})`);
await touche(page, 'Escape');
t = await titre(page);
verdict(t.page === 'menu', 'clavier : Échap revient au menu');
await touche(page, 'ArrowDown');
await touche(page, 'ArrowDown');
await touche(page, 'Space');
t = await titre(page);
verdict(t.page === 'commandes', 'clavier : Commandes s\'ouvre');
await page.screenshot({ path: `${out}/3_commandes.png` });
await touche(page, 'Backspace');
await touche(page, 'ArrowDown');
await touche(page, 'ArrowDown');
await touche(page, 'ArrowDown');
await touche(page, 'Space');
t = await titre(page);
verdict(t.page === 'credits', 'clavier : Crédits s\'ouvre');
await page.screenshot({ path: `${out}/4_credits.png` });
await touche(page, 'Backspace');

// 3. Manette simulée : bas, bas, A -> Options ; B -> retour.
await lire(page, () => window.__titre.show('menu'));
await bouton(page, 13);
t = await titre(page);
verdict(t.page === 'menu' && t.idx === 2, `manette : la croix déplace la sélection (${JSON.stringify(t)})`);
await lire(page, () => window.__titre.show('menu'));
await bouton(page, 13);
await bouton(page, 0);
t = await titre(page);
verdict(t.page === 'options', 'manette : A valide Options');
await bouton(page, 1);
t = await titre(page);
verdict(t.page === 'menu', 'manette : B revient au menu');

// 4. Souris : clic sur « Crédits ».
const pos = await lire(page, () => {
  const t = window.__titre.rowTexts[4];
  const c = document.querySelector('canvas').getBoundingClientRect();
  const z = c.width / 480;
  return { x: c.left + (t.x + 20) * z, y: c.top + (t.y + 4) * z };
});
await page.mouse.move(pos.x, pos.y);
await attendre(page, 150);
await page.mouse.click(pos.x, pos.y);
await attendre(page, 250);
t = await titre(page);
verdict(t.page === 'credits', 'souris : un clic sur « Crédits » ouvre la page');
await touche(page, 'Backspace');

// 5. Nouvelle partie, jusqu'au réveil, sauvegarde automatique.
await lire(page, () => window.__titre.show('menu'));
await touche(page, 'Space', 2000);
for (let i = 0; i < 40; i++) {
  await touche(page, 'Space', 110);
}
for (let i = 0; i < 20 && (await lire(page, () => window.__salle.isOpen())); i++) await touche(page, 'Space', 250);
await attendre(page, 500);
const reveil = await lire(page, () => ({ flag: window.__gs.has('reveil'), save: !!localStorage.getItem('latinus_sauvegarde') }));
verdict(reveil.flag && reveil.save, `sauvegarde automatique au réveil (${JSON.stringify(reveil)})`);

// 6. Déplacement, rencontre de Diviciacos (jalon), retour au titre, Continuer.
await lire(page, () => {
  window.__world.hero.setPosition(330, 60);
  window.__world.dog.setPosition(310, 64);
  window.__game.scene.getScene('UIScene').dialogue.start('diviciacos_rencontre');
});
for (let i = 0; i < 40; i++) await touche(page, 'Space', 100);
await attendre(page, 400);
const s2 = await lire(page, () => JSON.parse(localStorage.getItem('latinus_sauvegarde')));
verdict(s2.flags.includes('met_diviciacos') && Math.abs(s2.hero.x - 330) < 4, `jalon « met_diviciacos » sauvegardé avec la position (${s2.hero.x},${s2.hero.y})`);

// Pause commune.
await touche(page, 'Escape', 400);
const pause = await lire(page, () => ({ ouvert: window.__salle.isOpen(), monde: window.__game.scene.isPaused('WorldScene') }));
verdict(pause.ouvert && pause.monde, `pause : Échap ouvre le menu commun et fige le monde (${JSON.stringify(pause)})`);
await page.screenshot({ path: `${out}/5_pause.png` });
await touche(page, 'Escape', 400);
const reprise = await lire(page, () => ({ ouvert: window.__salle.isOpen(), monde: window.__game.scene.isPaused('WorldScene') }));
verdict(!reprise.ouvert && !reprise.monde, `pause : Échap referme et le monde reprend (${JSON.stringify(reprise)})`);

// Rechargement : Continuer.
await page.reload();
await attendre(page, 2200);
t = await titre(page);
verdict(t.idx === 1, `titre : « Continuer » proposé d'office avec une sauvegarde (${JSON.stringify(t)})`);
await page.screenshot({ path: `${out}/6_titre_continuer.png` });
await touche(page, 'Space', 2200);
const cont = await lire(page, () => ({
  x: Math.round(window.__world.hero.x),
  met: window.__gs.has('met_diviciacos'),
  dialogue: window.__game.scene.getScene('UIScene').dialogue.active
}));
verdict(Math.abs(cont.x - 330) < 6 && cont.met && !cont.dialogue, `continuer : position, drapeaux restaurés, pas de scène d'ouverture (${JSON.stringify(cont)})`);

// 7. Difficulté : effet réel sur les dégâts subis et la résistance des bêtes.
const attendu = { facile: { subis: 2, bete: 10 / 0.7 }, normal: { subis: 4, bete: 10 }, difficile: { subis: 6, bete: 10 / 1.4 } };
for (const niveau of ['facile', 'normal', 'difficile']) {
  await lire(page, (n) => localStorage.setItem('salle_reglages_secret-of-latinus', JSON.stringify({ music: 0.8, sfx: 0.8, difficulty: n })), niveau);
  await page.reload();
  await attendre(page, 2200);
  await touche(page, 'Space', 2200);
  const r = await lire(page, async () => {
    const w = window.__world;
    const b = w.boars[0];
    const h0 = b.hp;
    b.hurt(10, { x: 0, y: 0 });
    const perdu = h0 - b.hp;
    w.hero.invuln = 0;
    w.hero.hp = 60;
    b.dead = false;
    b.setPosition(w.hero.x, w.hero.y);
    await new Promise((r) => setTimeout(r, 400));
    return { niveau: window.__salle.difficulty(), bete: perdu, subis: 60 - w.hero.hp };
  });
  const ok = r.niveau === niveau && Math.abs(r.bete - attendu[niveau].bete) < 0.05 && r.subis === attendu[niveau].subis;
  verdict(ok, `difficulté ${niveau} : bête perd ${r.bete.toFixed(2)} PV pour 10 de dégâts, Léo subit ${r.subis} (attendu ${attendu[niveau].bete.toFixed(2)} et ${attendu[niveau].subis})`);
}

verdict(page.errs.length === 0, `aucune erreur de page ni de console${page.errs.length ? ' : ' + page.errs.slice(0, 3).join(' | ') : ''}`);
await ctx.close();
await browser.close();
srv.close();
process.exit(echecs ? 1 : 0);
void avant;
