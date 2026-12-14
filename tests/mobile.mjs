#!/usr/bin/env node
/*
 * Contrôle au toucher (navigateur invisible et muet) : téléphone en portrait et en paysage.
 * Croix et boutons présents, image entière et sans débordement, menu du titre au doigt, marche à la croix,
 * boutons COUP / ANNEAU / ARGOS, toucher de l'image, bouton de pause du socle, aucune erreur.
 * Usage : node tests/mobile.mjs   (après npm run build) ; captures dans tmp-captures/mobile
 */
import fs from 'fs';
import path from 'path';
import { chromium, navigateur, serveur, root } from './lib.mjs';

void chromium;
const sortie = path.join(root, 'tmp-captures', 'mobile');
fs.mkdirSync(sortie, { recursive: true });
const srv = await serveur();
const nav = await navigateur();
let mal = 0;
const verdict = (ok, t) => {
  if (!ok) mal++;
  console.log(`${ok ? 'OK   ' : 'ÉCHEC'} ${t}`);
};

async function toucher(cdp, x, y, ms = 0) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  if (ms) await new Promise((r) => setTimeout(r, ms));
  return async (nx = x, ny = y) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
}

for (const [nom, w, h] of [['portrait', 390, 844], ['paysage', 844, 390]]) {
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
  await page.goto(srv.url);
  await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
  await page.waitForTimeout(2500);
  const cdp = await ctx.newCDPSession(page);
  const tap = async (x, y) => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y, id: 1 }] });
    await page.waitForTimeout(80);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };

  verdict(await page.evaluate(() => document.body.classList.contains('tact-on')), `${nom} : commandes tactiles affichées`);
  const g = await page.evaluate(() => {
    const c = document.querySelector('#jeu canvas').getBoundingClientRect();
    const t = document.querySelector('#tact .t-pad').getBoundingClientRect();
    const b = [...document.querySelectorAll('#tact .t-b')].map((e) => e.textContent);
    return { c: [c.left, c.top, c.width, c.height], t: [t.left, t.top, t.width, t.height], b, w: innerWidth, h: innerHeight, z: window.__zoom() };
  });
  verdict(g.c[2] <= g.w + 0.5 && g.c[0] >= -0.5, `${nom} : image dans la largeur (${g.c[2].toFixed(0)} sur ${g.w} px, zoom ${g.z.toFixed(2)})`);
  verdict(g.c[2] >= (nom === 'portrait' ? 380 : 650), `${nom} : image agrandie au maximum`);
  if (nom === 'portrait') verdict(g.c[1] + g.c[3] <= g.t[1] + 4, `${nom} : image au-dessus de la croix (sans recouvrement)`);
  verdict(g.b.join(',') === 'RETOUR,ARGOS,ACTION,ANNEAU,COUP', `${nom} : boutons ${g.b.join(' ')}`);
  await page.screenshot({ path: path.join(sortie, `${nom}-titre.png`) });

  // Menu du titre au doigt : « Nouvelle partie » est la première rangée.
  const ligne = await page.evaluate(() => {
    const s = window.__game.scene.getScene('TitleScene');
    const r = s.rowTexts[0];
    const cv = document.querySelector('#jeu canvas').getBoundingClientRect();
    const k = cv.width / 480;
    return { x: cv.left + (r.x + 30) * k, y: cv.top + (r.y + 5) * k };
  });
  await tap(ligne.x, ligne.y);
  await page.waitForTimeout(2800);
  verdict(await page.evaluate(() => !!window.__world?.hero?.active), `${nom} : « Nouvelle partie » démarre au doigt`);

  // Ouverture : les pages de dialogue se tournent au doigt (bouton COUP).
  const enDialogue = () => page.evaluate(() => window.__game.registry.get("frozen") || window.__world.ouverture);
  const coup = async () => {
    const p = await page.evaluate(() => {
      const e = [...document.querySelectorAll('#tact .t-b')].find((b) => b.textContent === 'COUP').getBoundingClientRect();
      return { x: e.left + e.width / 2, y: e.top + e.height / 2 };
    });
    await tap(p.x, p.y);
  };
  // Le guide de la salle de jeux (première partie) se passe au doigt : « Passer ».
  let guides = 0;
  const passerGuide = async () => {
    const b = await page.evaluate(() => {
      const g = document.querySelector('.sj-guide');
      const e = g && !g.hidden ? [...g.querySelectorAll('.sj-item')].find((x) => x.textContent === 'Passer') : null;
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
    });
    if (!b) return;
    guides++;
    if (guides === 1) console.log(`      bouton « Passer » : ${b.w.toFixed(0)} x ${b.h.toFixed(0)} px`);
    await tap(b.x, b.y);
    await page.waitForTimeout(500);
  };
  let tours = 0;
  while ((await enDialogue()) && tours < 80) {
    await passerGuide();
    await coup();
    await page.waitForTimeout(450);
    tours++;
  }
  await passerGuide();
  await page.waitForTimeout(600);
  verdict(!(await enDialogue()), `${nom} : dialogues d'ouverture tournés au doigt (${tours} touchers, guide passé ${guides} fois)`);
  await page.waitForTimeout(800);
  // Marche à la croix : doigt à droite du centre.
  const pad = await page.evaluate(() => {
    const r = document.querySelector('#tact .t-pad').getBoundingClientRect();
    return { x: r.left + r.width * 0.85, y: r.top + r.height / 2 };
  });
  const x0 = await page.evaluate(() => window.__world.hero.x);
  const fin = await toucher(cdp, pad.x, pad.y, 700);
  await fin();
  const x1 = await page.evaluate(() => window.__world.hero.x);
  verdict(x1 > x0 + 3, `${nom} : la croix fait marcher Léo (${x0.toFixed(0)} vers ${x1.toFixed(0)})`);

  // Boutons : COUP, ARGOS (bascule), ANNEAU.
  const bouton = async (label) => {
    const p = await page.evaluate((l) => {
      const e = [...document.querySelectorAll('#tact .t-b')].find((b) => b.textContent === l).getBoundingClientRect();
      return { x: e.left + e.width / 2, y: e.top + e.height / 2 };
    }, label);
    await tap(p.x, p.y);
    await page.waitForTimeout(500);
  };
  const actif = () => page.evaluate(() => window.__world.hero.controlled);
  const avant = await actif();
  await bouton('ARGOS');
  const apres = await actif();
  verdict(avant !== apres, `${nom} : ARGOS bascule le personnage (${avant} vers ${apres})`);
  await bouton('ARGOS');
  await bouton('ANNEAU');
  verdict(await page.evaluate(() => window.__game.scene.getScene('UIScene').ring.active), `${nom} : ANNEAU ouvre le menu en anneau`);
  await bouton('RETOUR');
  await bouton('COUP');
  await page.screenshot({ path: path.join(sortie, `${nom}-jeu.png`) });

  const fab = await page.evaluate(() => {
    const r = document.querySelector('.sj-fab')?.getBoundingClientRect();
    return r ? [r.left, r.top, r.width, r.height] : null;
  });
  verdict(!!fab && fab[2] >= 28, `${nom} : bouton de pause du socle présent (${fab ? fab[2].toFixed(0) : '-'} px)`);
  if (fab) {
    await tap(fab[0] + fab[2] / 2, fab[1] + fab[3] / 2);
    await page.waitForTimeout(600);
    verdict(await page.evaluate(() => window.__salle.isOpen()), `${nom} : le bouton ouvre le menu Pause`);
    await page.screenshot({ path: path.join(sortie, `${nom}-pause.png`) });
  }
  verdict(erreurs.length === 0, `${nom} : aucune erreur console` + (erreurs.length ? ' : ' + erreurs[0] : ''));
  await ctx.close();
}
await nav.close();
srv.close();
process.exit(mal ? 1 : 0);
