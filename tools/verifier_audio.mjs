#!/usr/bin/env node
/*
 * Contrôle hors ligne de la musique et des bruitages : aucune carte son, aucun son émis.
 * Pour chaque thème, rend 30 s avec le moteur du jeu (OfflineAudioContext, navigateur invisible) et vérifie :
 *   - pas de silence prolongé (aucune plage de plus de 1,5 s sous -60 dBFS, niveau moyen audible),
 *   - aucune valeur NaN ou infinie,
 *   - un pic strictement sous 0 dBFS (limiteur),
 *   - une boucle sans clic (saut d'échantillon à la jonction comparable aux sauts ordinaires).
 * Exporte aussi un WAV par thème dans tmp-audio/ (ignoré par git) pour que Louis puisse les écouter.
 * Usage : node tools/verifier_audio.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { serveur, navigateur } from '../tests/lib.mjs';

const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const sortie = path.join(racine, 'tmp-audio');
fs.mkdirSync(sortie, { recursive: true });

const srv = await serveur();
const nav = await navigateur();
const page = await (await nav.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
await page.goto(srv.url);
await page.waitForFunction(() => window.__musique, null, { timeout: 15000 });

let echecs = 0;
const verdict = (ok, texte) => {
  if (!ok) echecs++;
  console.log(`${ok ? 'OK   ' : 'ÉCHEC'} ${texte}`);
};

function wav(canaux, rate) {
  const n = canaux[0].length;
  const buf = Buffer.alloc(44 + n * canaux.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * canaux.length * 2, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(canaux.length, 22);
  buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * canaux.length * 2, 28);
  buf.writeUInt16LE(canaux.length * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * canaux.length * 2, 40);
  let o = 44;
  for (let i = 0; i < n; i++) for (const c of canaux) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, c[i])) * 32767), (o += 2) - 2);
  return buf;
}

const themes = await page.evaluate(() => Object.keys(window.__musique.durees()));
const durees = await page.evaluate(() => window.__musique.durees());

for (const id of themes) {
  const r = await page.evaluate(async (id) => {
    const rate = 44100;
    const [g, d] = await window.__musique.rendre(id, Math.max(30, window.__musique.durees()[id] + 2), rate);
    // Analyse dans la page : pas de transfert de 2,6 millions de flottants.
    let nan = 0;
    let pic = 0;
    let somme = 0;
    for (let i = 0; i < g.length; i++) {
      const a = g[i];
      const b = d[i];
      if (!Number.isFinite(a) || !Number.isFinite(b)) nan++;
      pic = Math.max(pic, Math.abs(a), Math.abs(b));
      somme += a * a + b * b;
    }
    const fen = Math.floor(rate * 0.1);
    let silenceMax = 0;
    let courant = 0;
    for (let i = 0; i + fen <= g.length; i += fen) {
      let s = 0;
      for (let k = 0; k < fen; k++) s += g[i + k] * g[i + k];
      const rms = Math.sqrt(s / fen);
      if (rms < 0.001) courant += 0.1;
      else courant = 0;
      silenceMax = Math.max(silenceMax, courant);
    }
    // Jonction de boucle : on regarde le saut d'échantillon autour de l'instant de rebouclage.
    const L = Math.round(window.__musique.durees()[id] * rate);
    let sautJonction = 0;
    for (let i = L - 3; i <= L + 3; i++) sautJonction = Math.max(sautJonction, Math.abs(g[i] - g[i - 1]));
    let sautOrdinaire = 0;
    for (let i = L - rate; i < L + rate; i++) if (Math.abs(i - L) > 8) sautOrdinaire = Math.max(sautOrdinaire, Math.abs(g[i] - g[i - 1]));
    // Conversion en 16 bits pour l'export.
    const pcm = new Int16Array(g.length * 2);
    for (let i = 0; i < g.length; i++) {
      pcm[2 * i] = Math.round(Math.max(-1, Math.min(1, g[i])) * 32767);
      pcm[2 * i + 1] = Math.round(Math.max(-1, Math.min(1, d[i])) * 32767);
    }
    let bin = '';
    const u8 = new Uint8Array(pcm.buffer);
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return { nan, pic, rms: Math.sqrt(somme / (g.length * 2)), silenceMax, sautJonction, sautOrdinaire, pcm: btoa(bin), rate };
  }, id);

  const db = (x) => (20 * Math.log10(x)).toFixed(1);
  verdict(r.nan === 0, `${id} : aucune valeur NaN ou infinie`);
  verdict(r.pic < 1, `${id} : pic ${db(r.pic)} dBFS (sous 0 dBFS)`);
  verdict(r.rms > 0.01, `${id} : niveau moyen ${db(r.rms)} dBFS (audible)`);
  verdict(r.silenceMax < 1.5, `${id} : plus long silence ${r.silenceMax.toFixed(1)} s (sous 1,5 s)`);
  verdict(r.sautJonction <= r.sautOrdinaire * 1.5 + 0.02, `${id} : boucle de ${durees[id].toFixed(1)} s sans clic (saut ${r.sautJonction.toFixed(3)} contre ${r.sautOrdinaire.toFixed(3)} ailleurs)`);

  const pcm = new Int16Array(Buffer.from(r.pcm, 'base64').buffer.slice(0));
  const g = new Float32Array(pcm.length / 2);
  const d = new Float32Array(pcm.length / 2);
  for (let i = 0; i < g.length; i++) {
    g[i] = pcm[2 * i] / 32767;
    d[i] = pcm[2 * i + 1] / 32767;
  }
  fs.writeFileSync(path.join(sortie, `${id}.wav`), wav([g, d], r.rate));
}

const effets = await page.evaluate(() => ['menu_bouge', 'menu_valide', 'menu_retour', 'coup', 'coup_fort', 'touche', 'degats', 'bete_morte', 'ramasse', 'formule', 'sauvegarde', 'dialogue', 'anneau', 'pas_fouille', 'porte']);
for (const e of effets) {
  const r = await page.evaluate(async (e) => {
    const x = await window.__musique.rendreEffet(e);
    let nan = 0;
    let pic = 0;
    for (const v of x) {
      if (!Number.isFinite(v)) nan++;
      pic = Math.max(pic, Math.abs(v));
    }
    return { nan, pic };
  }, e);
  verdict(r.nan === 0 && r.pic > 0.01 && r.pic < 1, `bruitage ${e} : pic ${(20 * Math.log10(r.pic || 1e-9)).toFixed(1)} dBFS, sans NaN`);
}

verdict(erreurs.length === 0, `aucune erreur de page${erreurs.length ? ' : ' + erreurs[0] : ''}`);
console.log(`WAV exportés dans ${path.relative(racine, sortie)}/`);
await nav.close();
srv.close();
process.exit(echecs ? 1 : 0);
