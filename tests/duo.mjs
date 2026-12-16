#!/usr/bin/env node
/*
 * Deux joueurs (le second dirige Argos) : activation, clavier partagé, une puis deux manettes simulées, caméra et
 * laisse, relève après chute, retour au solo. Navigateur invisible et muet. Usage : node tests/duo.mjs [dossier-captures]
 */
import fs from 'fs';
import { serveur, navigateur } from './lib.mjs';

const out = process.argv[2] || 'tmp-captures/duo';
fs.mkdirSync(out, { recursive: true });
const srv = await serveur();
const browser = await navigateur();
let echecs = 0;
const verdict = (ok, texte) => {
  if (!ok) echecs++;
  console.log(`${ok ? 'OK   ' : 'ÉCHEC'} ${texte}`);
};

const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  localStorage.setItem('latinus_options', JSON.stringify({ vitesseTexte: 'instantane' }));
  const faire = (i) => ({ connected: true, id: 'manette-' + i, index: i, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });
  window.__pads = [];
  window.__brancher = (n) => (window.__pads = Array.from({ length: n }, (_, i) => faire(i)));
  navigator.getGamepads = () => window.__pads;
});
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
const attendre = (ms) => page.waitForTimeout(ms);
const lire = (f, a) => page.evaluate(f, a);
const touche = async (k, ms = 140) => {
  await page.keyboard.press(k);
  await attendre(ms);
};
const tenir = async (k, ms = 500) => {
  await page.keyboard.down(k);
  await attendre(ms);
  await page.keyboard.up(k);
  await attendre(150);
};
const stick = async (i, x, y, ms = 500) => {
  await lire(([n, a, b]) => (window.__pads[n].axes = [a, b, 0, 0]), [i, x, y]);
  await attendre(ms);
  await lire((n) => (window.__pads[n].axes = [0, 0, 0, 0]), i);
  await attendre(150);
};
const pos = () => lire(() => ({ h: [Math.round(__world.hero.x), Math.round(__world.hero.y)], d: [Math.round(__world.dog.x), Math.round(__world.dog.y)] }));
/** Terrain dégagé, sans bête, les deux côte à côte. */
const placer = () =>
  lire(() => {
    const w = window.__world;
    w.boars.forEach((b) => b.discard());
    w.hero.setPosition(330, 70);
    w.dog.setPosition(360, 70);
  });

await page.goto(srv.url);
await attendre(2200);

// Activation depuis les Options du titre.
await touche('ArrowDown');
await touche('Space');
for (let i = 0; i < 7; i++) await touche('ArrowDown');
await touche('ArrowRight');
await page.screenshot({ path: `${out}/1_options.png` });
await touche('Escape');
await lire(() => window.__titre.show('commandes'));
await attendre(200);
await page.screenshot({ path: `${out}/2_commandes.png` });
await lire(() => window.__titre.show('menu'));
await touche('Space', 2000);
for (let i = 0; i < 40; i++) await touche('Space', 110);
for (let i = 0; i < 20 && (await lire(() => window.__salle.isOpen())); i++) await touche('Space', 250);
await attendre(400);
const debut = await lire(() => ({ h: __world.hero.controlled, d: __world.dog.controlled }));
verdict(debut.h && debut.d, `deux joueurs : Léo et Argos sont dirigés (${JSON.stringify(debut)})`);

// Clavier partagé.
await placer();
await attendre(300);
let a = await pos();
await tenir('ArrowRight');
let b = await pos();
verdict(b.d[0] > a.d[0] + 20 && Math.abs(b.h[0] - a.h[0]) < 3, `clavier : les flèches bougent Argos seul (${a.d[0]} -> ${b.d[0]}, Léo ${b.h[0] - a.h[0]})`);
a = b;
await tenir('KeyD');
b = await pos();
verdict(b.h[0] > a.h[0] + 20 && Math.abs(b.d[0] - a.d[0]) < 3, `clavier : ZQSD bouge Léo seul (${a.h[0]} -> ${b.h[0]}, Argos ${b.d[0] - a.d[0]})`);
await lire(() => (__world.dog.stamina = 100));
await page.keyboard.down('ShiftRight');
await attendre(90);
const mordu = await lire(() => __world.dog.stamina);
await page.keyboard.up('ShiftRight');
verdict(mordu < 100, `clavier : Maj droite fait mordre Argos (jauge ${Math.round(mordu)})`);

// Creuser au joueur 2.
await lire(() => {
  const n = __world.nodes.find((m) => !m.dug);
  window.__noeud = n;
  __world.dog.setPosition(n.x, n.y + 6);
  __world.hero.setPosition(n.x - 50, n.y + 6);
});
await attendre(300);
await tenir('Slash', 1500);
for (let i = 0; i < 12; i++) await touche('Space', 110);
verdict(await lire(() => window.__noeud.dug), 'clavier : la touche « ! » fait creuser Argos');

// Tab ne bascule pas à deux.
await placer();
await touche('Tab', 250);
verdict(await lire(() => __world.hero.controlled && __world.dog.controlled), 'à deux, Tab ne retire la main à personne');

// Laisse et caméra.
await placer();
await lire(() => (__world.dog.x = __world.hero.x + 415));
await tenir('ArrowRight', 1500);
const ecran = await lire(() => {
  const v = __world.cameras.main.worldView;
  return { ecart: Math.round(Math.abs(__world.dog.x - __world.hero.x)), h: __world.hero.x >= v.x && __world.hero.x <= v.right, d: __world.dog.x >= v.x && __world.dog.x <= v.right };
});
verdict(ecran.ecart <= 430 && ecran.h && ecran.d, `laisse : les deux restent à l'écran (${JSON.stringify(ecran)})`);
await page.screenshot({ path: `${out}/3_ecart.png` });

// Une seule manette : elle va à Argos.
await placer();
await lire(() => window.__brancher(1));
await attendre(200);
a = await pos();
await stick(0, 1, 0);
b = await pos();
verdict(b.d[0] > a.d[0] + 20 && Math.abs(b.h[0] - a.h[0]) < 3, `une manette : elle dirige Argos (${b.d[0] - a.d[0]}, Léo ${b.h[0] - a.h[0]})`);
a = b;
await tenir('ArrowLeft');
b = await pos();
verdict(b.h[0] < a.h[0] - 20 && Math.abs(b.d[0] - a.d[0]) < 3, `une manette : le clavier dirige Léo, flèches comprises (${b.h[0] - a.h[0]})`);

// Deux manettes.
await placer();
await lire(() => window.__brancher(2));
await attendre(200);
a = await pos();
await stick(0, 1, 0);
b = await pos();
verdict(b.h[0] > a.h[0] + 20 && Math.abs(b.d[0] - a.d[0]) < 3, `deux manettes : la première dirige Léo (${b.h[0] - a.h[0]})`);
a = b;
await stick(1, -1, 0);
b = await pos();
verdict(b.d[0] < a.d[0] - 20 && Math.abs(b.h[0] - a.h[0]) < 3, `deux manettes : la seconde dirige Argos (${b.d[0] - a.d[0]})`);
await page.screenshot({ path: `${out}/4_duo.png` });

// Chute et relève.
await placer();
await lire(() => {
  __world.dog.invuln = 0;
  __world.dog.hurt(999, { x: 0, y: 0 });
});
await attendre(500);
const chute = await lire(() => ({ ko: __world.dog.ko, h: __world.hero.controlled, d: __world.dog.controlled }));
verdict(chute.ko && chute.h && chute.d, `chute d'Argos : Léo garde la main (${JSON.stringify(chute)})`);
await attendre(9500);
const releve = await lire(() => ({ ko: __world.dog.ko, hp: __world.dog.hp, max: __world.dog.maxHp }));
verdict(!releve.ko && releve.hp === Math.ceil(releve.max / 2), `relève après 8 s (${JSON.stringify(releve)})`);

// Retour au solo depuis le menu Pause.
await lire(() => window.__brancher(0));
await touche('Escape', 500);
await page.screenshot({ path: `${out}/5_pause.png` });
const libelle = await lire(() => document.body.innerText.includes('Deux joueurs'));
verdict(libelle, 'menu Pause : l’interrupteur « Deux joueurs » est proposé');
await page.getByText('Deux joueurs (Argos au joueur 2)').click();
await touche('Escape', 500);
const solo = await lire(() => ({ h: __world.hero.controlled, d: __world.dog.controlled, ouvert: window.__salle.isOpen() }));
verdict(solo.h && !solo.d && !solo.ouvert, `retour au solo depuis la Pause (${JSON.stringify(solo)})`);
await touche('Tab', 250);
verdict(await lire(() => __world.dog.controlled && !__world.hero.controlled), 'solo : Tab rend la main à Argos comme avant');

// Sans clavier (Steam Deck) : à deux avec une seule manette, elle reste à Léo.
{
  const c2 = await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' });
  await c2.addInitScript(() => {
    localStorage.setItem('latinus_options', JSON.stringify({ vitesseTexte: 'instantane' }));
    const pad = { connected: true, id: 'deck', index: 0, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    window.__pad = pad;
    navigator.getGamepads = () => [pad];
  });
  const p = await c2.newPage();
  p.on('pageerror', (e) => errs.push(e.message));
  const appui = async (i) => {
    await p.evaluate((n) => (window.__pad.buttons[n].pressed = true), i);
    await p.waitForTimeout(140);
    await p.evaluate((n) => (window.__pad.buttons[n].pressed = false), i);
    await p.waitForTimeout(140);
  };
  await p.goto(srv.url);
  await p.waitForTimeout(2200);
  await appui(0);
  await p.waitForTimeout(1800);
  for (let i = 0; i < 40; i++) await appui(0);
  for (let i = 0; i < 20 && (await p.evaluate(() => window.__salle.isOpen())); i++) await appui(1);
  await p.evaluate(() => window.__salle.open());
  await p.getByText('Deux joueurs (Argos au joueur 2)').click();
  await p.evaluate(() => window.__salle.close());
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    __world.boars.forEach((b) => b.discard());
    __world.hero.setPosition(330, 70);
    __world.dog.setPosition(360, 70);
  });
  const x0 = await p.evaluate(() => [__world.hero.x, __world.dog.x, __world.dog.controlled]);
  await p.evaluate(() => (window.__pad.axes = [1, 0, 0, 0]));
  await p.waitForTimeout(500);
  await p.evaluate(() => (window.__pad.axes = [0, 0, 0, 0]));
  const x1 = await p.evaluate(() => [__world.hero.x, __world.dog.x]);
  verdict(x0[2] && x1[0] > x0[0] + 20 && Math.abs(x1[1] - x0[1]) < 3, `une manette sans clavier : elle reste à Léo (${Math.round(x1[0] - x0[0])}, Argos ${Math.round(x1[1] - x0[1])})`);
  await c2.close();
}

verdict(errs.length === 0, `aucune erreur de page ni de console${errs.length ? ' : ' + errs.slice(0, 3).join(' | ') : ''}`);
await ctx.close();
await browser.close();
srv.close();
process.exit(echecs ? 1 : 0);
