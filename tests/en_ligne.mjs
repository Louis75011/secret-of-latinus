#!/usr/bin/env node
/*
 * Contrôle de la version publiée (navigateur invisible et muet) : page, console propre, manifeste, service worker,
 * image de partage, nouvelle partie jusqu'au monde. Usage : node tests/en_ligne.mjs [url]
 */
import { navigateur, nouvellePartie } from './lib.mjs';

const url = process.argv[2] || 'https://secret-of-latinus.vercel.app/';
const nav = await navigateur();
const ctx = await nav.newContext({ viewport: { width: 1280, height: 720 } });
const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
page.on('console', (m) => m.type() === 'error' && erreurs.push(m.text()));
page.on('response', (r) => r.status() >= 400 && erreurs.push(r.status() + ' ' + r.url()));
let mal = 0;
const verdict = (ok, t) => {
  if (!ok) mal++;
  console.log(`${ok ? 'OK   ' : 'ÉCHEC'} ${t}`);
};
await page.goto(url);
await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
verdict((await page.title()) === 'Secret of Latinus', 'titre de la page : ' + (await page.title()));
verdict(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active), 'service worker actif');
const og = await page.evaluate(() => document.querySelector('meta[property="og:image"]').content);
verdict((await page.evaluate(async (u) => (await fetch(u)).status, og)) === 200, 'image de partage servie : ' + og);
const man = await page.evaluate(async () => {
  const r = await fetch('manifest.webmanifest');
  return r.status + ' ' + r.headers.get('content-type');
});
verdict(/^200 application\/manifest\+json/.test(man), 'manifeste : ' + man);
const version = await page.evaluate(() => document.getElementById('version').textContent);
verdict(version === 'v1.0.0', 'version affichée : ' + version);
await page.waitForTimeout(3000);
await nouvellePartie(page);
await page.waitForTimeout(2500);
verdict(await page.evaluate(() => !!window.__world?.hero?.active), 'nouvelle partie : le monde tourne');
verdict(erreurs.length === 0, 'aucune erreur' + (erreurs.length ? ' : ' + erreurs[0] : ''));
await nav.close();
process.exit(mal ? 1 : 0);
