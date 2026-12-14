#!/usr/bin/env node
/*
 * Critère d'acceptation du lot A (netteté), contrôlé en navigateur invisible et muet :
 *   - facteurs d'échelle 1, 1.25, 1.5 et 2, fenêtres donnant les zooms 2 et 3 ;
 *   - la taille PHYSIQUE du canevas est un multiple entier de 480x270 (zoom entier en pixels physiques) ;
 *   - sur le texte du dialogue, aucune couleur intermédiaire : seulement le fond et la couleur du texte.
 * Usage : node tests/nettete.mjs [dossier-captures]
 */
import fs from 'fs';
import { serveur, navigateur, nouvellePartie } from './lib.mjs';

const out = process.argv[2];
if (out) fs.mkdirSync(out, { recursive: true });
const srv = await serveur();
const browser = await navigateur();
const lecteur = await (await browser.newContext()).newPage();
let echecs = 0;

async function couleurs(png, zone) {
  return lecteur.evaluate(
    async ({ b64, zone }) => {
      const img = new Image();
      img.src = 'data:image/png;base64,' + b64;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(img, 0, 0);
      const d = x.getImageData(zone.x, zone.y, zone.w, zone.h).data;
      const set = new Map();
      for (let i = 0; i < d.length; i += 4) {
        const k = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
        set.set(k, (set.get(k) || 0) + 1);
      }
      return [...set.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => [k.toString(16).padStart(6, '0'), n]);
    },
    { b64: png.toString('base64'), zone }
  );
}

for (const dpr of [1, 1.25, 1.5, 2]) {
  for (const [w, h] of [[960, 540], [1440, 810]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, serviceWorkers: 'block' });
    await ctx.addInitScript(() => localStorage.setItem('latinus_options', JSON.stringify({ vitesseTexte: 'instantane' })));
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await page.goto(srv.url);
    await nouvellePartie(page);
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      const b = c.getBoundingClientRect();
      return { x: b.left, y: b.top, w: b.width, h: b.height, dpr: window.devicePixelRatio };
    });
    const zx = (r.w * r.dpr) / 480;
    const zy = (r.h * r.dpr) / 270;
    const entier = Math.abs(zx - Math.round(zx)) < 0.01 && Math.abs(zy - Math.round(zy)) < 0.01 && Math.round(zx) === Math.round(zy);
    const png = await page.screenshot();
    if (out) fs.writeFileSync(`${out}/dialogue_dpr${dpr}_${w}.png`, png);
    // Texte du dialogue : x 18..462, y 190..236 en pixels du jeu.
    const z = zx;
    const zone = { x: Math.round((r.x + 18 * (r.w / 480)) * r.dpr), y: Math.round((r.y + 204 * (r.h / 270)) * r.dpr), w: Math.round(440 * z), h: Math.round(20 * z) };
    const cols = await couleurs(png, zone);
    const ok = entier && cols.length <= 3 && errs.length === 0;
    if (!ok) echecs++;
    console.log(`${ok ? 'OK  ' : 'ÉCHEC'} dpr ${dpr} ${w}x${h} : zoom physique ${zx.toFixed(3)} (${entier ? 'entier' : 'NON entier'}), couleurs du texte : ${cols.length} ${JSON.stringify(cols.slice(0, 4))}${errs.length ? ' erreurs ' + errs.join('|') : ''}`);
    await ctx.close();
  }
}
await browser.close();
srv.close();
process.exit(echecs ? 1 : 0);
