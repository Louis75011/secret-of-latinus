/**
 * Sol en tuiles 16x16 (herbe, tourbe, chemin, eau animée), brume et lucioles, dessinés par code.
 * Un tileset PNG (public/assets/tilesets/) pourra prendre le relais avec les cartes Tiled de l'étape 3.
 */
import Phaser from 'phaser';
import { canvas, dither, E, P, R, rng, setTexture, type Ctx } from './draw';

export const WORLD_W = 1200;
export const WORLD_H = 540;
const T = 16;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const HERBE = 0x3b5233;
const HERBE_SOMBRE = 0x34492d;
const HERBE_CLAIRE = 0x45603b;
const TOUFFE = 0x4d6b42;
const TOURBE = 0x4a3728;
const TOURBE_SOMBRE = 0x3a2a1e;
const CHEMIN = 0x6b5538;
const CHEMIN_SOMBRE = 0x5e4a30;
const CAILLOU = 0x8a7550;

/** Peint le sol du monde entier (1200x540) : marais, chemin, oppidum, rives des mares. */
export function buildGround(scene: Phaser.Scene, ponds: Rect[], paths: Rect[], village: Rect): void {
  const { cv, ctx } = canvas(WORLD_W, WORLD_H);
  const rnd = rng(0xca7);
  R(ctx, HERBE, 0, 0, WORLD_W, WORLD_H);

  // Herbe : tuile par tuile, quelques pixels sombres, clairs et des touffes en V.
  for (let ty = 0; ty < Math.ceil(WORLD_H / T); ty++) {
    for (let tx = 0; tx < Math.ceil(WORLD_W / T); tx++) {
      const x0 = tx * T;
      const y0 = ty * T;
      for (let i = 0; i < 5; i++) P(ctx, HERBE_SOMBRE, x0 + Math.floor(rnd() * T), y0 + Math.floor(rnd() * T));
      for (let i = 0; i < 3; i++) P(ctx, HERBE_CLAIRE, x0 + Math.floor(rnd() * T), y0 + Math.floor(rnd() * T));
      if (rnd() < 0.35) {
        const x = x0 + 1 + Math.floor(rnd() * (T - 3));
        const y = y0 + 1 + Math.floor(rnd() * (T - 3));
        P(ctx, TOUFFE, x, y);
        P(ctx, TOUFFE, x + 2, y);
        P(ctx, TOUFFE, x + 1, y + 1);
      }
    }
  }

  // Plaques de tourbe dans le marais (à l'ouest du village).
  for (let i = 0; i < 16; i++) {
    const cx = 30 + rnd() * 660;
    const cy = 30 + rnd() * 480;
    const rx = 10 + rnd() * 18;
    const ry = 5 + rnd() * 9;
    E(ctx, HERBE_SOMBRE, cx, cy, rx + 2, ry + 2);
    E(ctx, TOURBE, cx, cy, rx, ry);
    for (let k = 0; k < rx; k++) P(ctx, TOURBE_SOMBRE, cx - rx + rnd() * rx * 2, cy - ry + rnd() * ry * 2);
  }

  // Rives des mares : tourbe détrempée tout autour.
  for (const p of ponds) {
    R(ctx, TOURBE, p.x - 4, p.y - 4, p.w + 8, p.h + 8);
    dither(ctx, TOURBE_SOMBRE, p.x - 6, p.y - 6, p.w + 12, 2, 0);
    dither(ctx, TOURBE_SOMBRE, p.x - 6, p.y + p.h + 4, p.w + 12, 2, 1);
    dither(ctx, TOURBE, p.x - 7, p.y - 6, 3, p.h + 12, 0);
    dither(ctx, TOURBE, p.x + p.w + 4, p.y - 6, 3, p.h + 12, 1);
  }

  // Sol de l'oppidum : terre battue et cailloux.
  R(ctx, CHEMIN_SOMBRE, village.x, village.y, village.w, village.h);
  for (let i = 0; i < 360; i++) P(ctx, rnd() < 0.5 ? CHEMIN : CAILLOU, village.x + rnd() * village.w, village.y + rnd() * village.h);

  // Chemins de terre.
  for (const p of paths) {
    dither(ctx, CHEMIN_SOMBRE, p.x - 2, p.y - 2, p.w + 4, p.h + 4, 0);
    R(ctx, CHEMIN, p.x, p.y, p.w, p.h);
    for (let i = 0; i < p.w / 5; i++) P(ctx, rnd() < 0.5 ? CHEMIN_SOMBRE : CAILLOU, p.x + rnd() * p.w, p.y + rnd() * p.h);
    R(ctx, CHEMIN_SOMBRE, p.x, p.y + 6, p.w, 1);
    R(ctx, CHEMIN_SOMBRE, p.x, p.y + p.h - 7, p.w, 1);
  }

  setTexture(scene, 'sol', cv);
}

/** Eau : 2 images 16x16 pour la mare animée. */
export function buildWater(scene: Phaser.Scene): void {
  const { cv, ctx } = canvas(T * 2, T);
  for (let f = 0; f < 2; f++) {
    const o = f * T;
    R(ctx, 0x2f4a4a, o, 0, T, T);
    dither(ctx, 0x2a4242, o, 0, T, T, 0);
    const dashes = f === 0 ? [[2, 3], [9, 7], [4, 12]] : [[5, 3], [11, 8], [1, 12]];
    for (const [x, y] of dashes) R(ctx, 0x5f7f7a, o + x, y, 4, 1);
    for (const [x, y] of dashes) R(ctx, 0x7da09a, o + x + 1, y, 1, 1);
  }
  const tex = setTexture(scene, 'eau', cv);
  tex.add(0, 0, 0, 0, T, T);
  tex.add(1, 0, T, 0, T, T);
}

/** Brume : 128x128 de bandes tramées, répétable (TileSprite). */
export function buildMist(scene: Phaser.Scene): void {
  const { cv, ctx } = canvas(128, 128);
  const rnd = rng(0xb7);
  for (let i = 0; i < 9; i++) {
    const cx = rnd() * 128;
    const cy = rnd() * 128;
    for (const dx of [-128, 0, 128]) E(ctx, 0xd8cbb8, cx + dx, cy, 16 + rnd() * 22, 5 + rnd() * 7);
  }
  // Tramage : un pixel sur deux, pour une brume « 16 bits » sans dégradé.
  const img = ctx.getImageData(0, 0, 128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) if ((x + y) % 2 === 1) img.data[(y * 128 + x) * 4 + 3] = 0;
  ctx.putImageData(img, 0, 0);
  setTexture(scene, 'brume', cv);
}

/** Luciole 3x3 : croix de pixels dorés. */
export function buildFirefly(scene: Phaser.Scene): void {
  const { cv, ctx } = canvas(3, 3);
  P(ctx, 0xfff0a0, 1, 0);
  P(ctx, 0xfff0a0, 0, 1);
  P(ctx, 0xfff0a0, 2, 1);
  P(ctx, 0xfff0a0, 1, 2);
  P(ctx, 0xffffff, 1, 1);
  setTexture(scene, 'luciole', cv);
}

/** Tuiles 8x8 des murs : haie, palissade (vue de face et de dessus), palissade de bronze, porte, fer. */
export function buildWalls(scene: Phaser.Scene): void {
  const rnd = rng(0x4a1e);
  const tuile = (key: string, draw: (ctx: Ctx) => void) => {
    const { cv, ctx } = canvas(8, 8);
    draw(ctx);
    setTexture(scene, key, cv);
  };
  tuile('haie', (c) => {
    R(c, 0x2a3d24, 0, 0, 8, 8);
    dither(c, 0x3b5233, 0, 0, 8, 7, 0);
    for (let i = 0; i < 6; i++) P(c, 0x4d6b42, rnd() * 8, rnd() * 7);
    R(c, 0x1f2d1a, 0, 7, 8, 1);
  });
  const palissade = (nom: string, clair: number, moyen: number, sombre: number) => {
    tuile(`${nom}_h`, (c) => {
      R(c, sombre, 0, 0, 8, 8);
      R(c, moyen, 0, 1, 3, 7);
      R(c, clair, 0, 1, 1, 6);
      R(c, moyen, 4, 1, 3, 7);
      R(c, clair, 4, 1, 1, 6);
      P(c, moyen, 1, 0);
      P(c, moyen, 5, 0);
      R(c, sombre, 0, 7, 8, 1);
    });
    tuile(`${nom}_v`, (c) => {
      R(c, sombre, 0, 0, 8, 8);
      E(c, moyen, 4, 2, 3, 2);
      E(c, clair, 3.5, 1.5, 1.5, 1);
      E(c, moyen, 4, 6, 3, 2);
      E(c, clair, 3.5, 5.5, 1.5, 1);
    });
  };
  palissade('pal', 0x9c8456, 0x6b5538, 0x3f3220);
  palissade('palb', 0xa89874, 0x7a6a4f, 0x453c2c);
  tuile('porte_h', (c) => {
    R(c, 0x3f3220, 0, 0, 8, 8);
    R(c, 0x5a4a32, 0, 1, 8, 6);
    R(c, 0x7a6a4f, 0, 3, 8, 1);
    P(c, 0xc59b27, 3, 3);
    P(c, 0xc59b27, 4, 3);
  });
  tuile('fer', (c) => {
    R(c, 0x2a2a30, 0, 0, 8, 8);
    R(c, 0x4a4a50, 0, 0, 8, 3);
    R(c, 0x6a6a72, 0, 0, 8, 1);
  });
}
