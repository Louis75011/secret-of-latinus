#!/usr/bin/env node
/*
 * Génère la police bitmap du jeu à partir de Press Start 2P (@fontsource), sans aucun lissage.
 *   - chaque glyphe est dessiné à 8 px puis binarisé (seuil sur l'alpha) : pixels pleins ou vides ;
 *   - deux jeux dans un même atlas : « px » (blanc, teinté à l'affichage) et « pxo » (blanc cerné
 *     d'un contour sombre #1a1412 d'un pixel, pour lire le texte sur le monde) ;
 *   - les glyphes absents de la police sont signalés et écartés (jamais de police de repli).
 * Sortie : public/assets/fonts/pixel.png et pixel.json. À relancer seulement si le jeu de caractères change.
 * Usage : node tools/make_font.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium, navigateur } from '../tests/lib.mjs';

void chromium;
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = path.join(root, 'node_modules/@fontsource/press-start-2p/files');
const b64 = (f) => fs.readFileSync(path.join(dir, f)).toString('base64');

const JEU =
  ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~' +
  'àâäçéèêëîïôöùûüÿœæÀÂÄÇÉÈÊËÎÏÔÖÙÛÜŸŒÆ«»…’‘“”·°×±€';

const browser = await navigateur();
const page = await browser.newPage();
await page.setContent('<canvas id="c"></canvas>');
const res = await page.evaluate(
  async ({ latin, ext, jeu }) => {
    const mk = (name, data, range) => {
      const f = new FontFace(name, `url(data:font/woff2;base64,${data})`, { unicodeRange: range });
      return f.load().then((l) => document.fonts.add(l));
    };
    await mk('PS2P', latin, 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD');
    await mk('PS2P', ext, 'U+0100-02AF,U+0304,U+0308,U+0329,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF');

    const N = 32;
    const cv = document.createElement('canvas');
    cv.width = N;
    cv.height = N;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const OX = 8;
    const BASE = 20;
    const masque = (ch, famille) => {
      ctx.clearRect(0, 0, N, N);
      ctx.font = `8px ${famille}`;
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff';
      ctx.fillText(ch, OX, BASE);
      const d = ctx.getImageData(0, 0, N, N).data;
      const m = [];
      for (let y = 0; y < N; y++) {
        let ligne = '';
        for (let x = 0; x < N; x++) ligne += d[(y * N + x) * 4 + 3] >= 128 ? '#' : '.';
        m.push(ligne);
      }
      return m;
    };
    const egal = (a, b) => a.every((l, i) => l === b[i]);

    // Sommet de la capitale H : haut de la cellule 8x8.
    const h = masque('H', '"PS2P"');
    const haut = h.findIndex((l) => l.includes('#'));

    const glyphes = [];
    const absents = [];
    for (const ch of jeu) {
      const m = masque(ch, '"PS2P"');
      const repli = masque(ch, '"AucunePolice", serif');
      const vide = m.every((l) => !l.includes('#'));
      if (ch !== ' ' && (vide || egal(m, repli))) {
        absents.push(ch);
        continue;
      }
      let x0 = N, x1 = -1, y0 = N, y1 = -1;
      m.forEach((l, y) => {
        for (let x = 0; x < N; x++) if (l[x] === '#') { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      });
      const rows = x1 < 0 ? [] : m.slice(y0, y1 + 1).map((l) => l.slice(x0, x1 + 1));
      glyphes.push({ ch, code: ch.codePointAt(0), w: x1 < 0 ? 0 : x1 - x0 + 1, h: x1 < 0 ? 0 : y1 - y0 + 1, xo: x1 < 0 ? 0 : x0 - OX, yo: x1 < 0 ? 0 : y0 - haut, rows });
    }

    // Atlas : jeu plein en haut, jeu cerné dessous.
    const AW = 256;
    const dilate = (rows, w, h) => {
      const out = [];
      for (let y = -1; y <= h; y++) {
        let l = '';
        for (let x = -1; x <= w; x++) {
          let plein = false;
          let bord = false;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const yy = y + dy, xx = x + dx;
            if (yy >= 0 && yy < h && xx >= 0 && xx < w && rows[yy][xx] === '#') {
              if (dx === 0 && dy === 0) plein = true;
              bord = true;
            }
          }
          l += plein ? '#' : bord ? 'o' : '.';
        }
        out.push(l);
      }
      return out;
    };
    const ent = glyphes.map((g) => ({ ...g, o: g.w ? dilate(g.rows, g.w, g.h) : [] }));
    // Disposition en étagères.
    let x = 0, y = 0, hl = 0;
    const place = (w, hh) => {
      if (x + w + 1 > AW) { x = 0; y += hl + 1; hl = 0; }
      const p = { x, y };
      x += w + 1;
      hl = Math.max(hl, hh);
      return p;
    };
    ent.forEach((g) => { g.p = g.w ? place(g.w, g.h) : { x: 0, y: 0 }; });
    x = 0; y += hl + 1; hl = 0;
    ent.forEach((g) => { g.po = g.w ? place(g.w + 2, g.h + 2) : { x: 0, y: 0 }; });
    const AH = y + hl + 1;
    const atlas = document.createElement('canvas');
    atlas.width = AW;
    atlas.height = AH;
    const a = atlas.getContext('2d');
    const img = a.createImageData(AW, AH);
    const put = (px, py, r, g, b) => {
      const i = (py * AW + px) * 4;
      img.data[i] = r; img.data[i + 1] = g; img.data[i + 2] = b; img.data[i + 3] = 255;
    };
    ent.forEach((g) => {
      g.rows.forEach((l, yy) => { for (let xx = 0; xx < g.w; xx++) if (l[xx] === '#') put(g.p.x + xx, g.p.y + yy, 255, 255, 255); });
      g.o.forEach((l, yy) => {
        for (let xx = 0; xx < l.length; xx++) {
          if (l[xx] === '#') put(g.po.x + xx, g.po.y + yy, 255, 255, 255);
          else if (l[xx] === 'o') put(g.po.x + xx, g.po.y + yy, 0x1a, 0x14, 0x12);
        }
      });
    });
    a.putImageData(img, 0, 0);
    return {
      png: atlas.toDataURL('image/png'),
      absents,
      haut,
      glyphes: ent.map((g) => ({ ch: g.ch, code: g.code, w: g.w, h: g.h, xo: g.xo, yo: g.yo, p: g.p, po: g.po, rows: g.rows })),
      taille: [AW, AH]
    };
  },
  { latin: b64('press-start-2p-latin-400-normal.woff2'), ext: b64('press-start-2p-latin-ext-400-normal.woff2'), jeu: JEU }
);
await browser.close();

const sortie = path.join(root, 'public/assets/fonts');
fs.mkdirSync(sortie, { recursive: true });
fs.writeFileSync(path.join(sortie, 'pixel.png'), Buffer.from(res.png.split(',')[1], 'base64'));
const data = { size: 8, lineHeight: 10, advance: 8, plain: {}, outline: {} };
for (const g of res.glyphes) {
  data.plain[g.code] = { x: g.p.x, y: g.p.y, w: g.w, h: g.h, xo: g.xo, yo: g.yo };
  data.outline[g.code] = { x: g.po.x, y: g.po.y, w: g.w ? g.w + 2 : 0, h: g.w ? g.h + 2 : 0, xo: g.xo - 1, yo: g.yo - 1 };
}
fs.writeFileSync(path.join(sortie, 'pixel.json'), JSON.stringify(data));
console.log(`Atlas ${res.taille.join('x')}, ${res.glyphes.length} glyphes, haut de cellule = ligne ${res.haut}.`);
console.log('Absents de la police (écartés) :', res.absents.length ? res.absents.join(' ') : 'aucun');
for (const ch of ['A', 'g', 'É', 'œ', '«', '…']) {
  const g = res.glyphes.find((x) => x.ch === ch);
  if (g) console.log(`\n${ch} (yo ${g.yo}, xo ${g.xo})\n` + g.rows.join('\n'));
}
