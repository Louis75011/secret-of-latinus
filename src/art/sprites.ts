/**
 * Personnages, bêtes, PNJ et décors dessinés par code (lot B). Les feuilles de sprites ont 4 images :
 * 0 repos, 1 et 2 pas, 3 rebond. Un PNG déposé dans public/assets/sprites/<nom>.png prend le pas (voir assets.ts).
 */
import Phaser from 'phaser';
import { canvas, CONTOUR, dither, E, L, M, P, R, setTexture, sheet, type Ctx } from './draw';

export const FRAMES = 4;

function hero(ctx: Ctx, f: number): void {
  const SK = 0xe0b48a, SKd = 0xc99a70, HAIR = 0x5a3a22, HAIRd = 0x40281a;
  const SH = 0xd8cbb8, SHd = 0xb9ad98, COL = 0xc47a3a, BELT = 0x5a3a22, TR = 0x3d5a80, TRd = 0x2f4766;
  const BOOT = 0x2e2219, GOLD = 0xc59b27;
  const u = f === 3 ? -1 : 0;
  const lEnd = 30 - (f === 1 ? 2 : 0);
  const rEnd = 30 - (f === 2 ? 2 : 0);
  R(ctx, TR, 8, 23, 4, lEnd - 25);
  R(ctx, BOOT, 8, lEnd - 2, 4, 3);
  R(ctx, TRd, 12, 23, 4, rEnd - 25);
  R(ctx, BOOT, 12, rEnd - 2, 4, 3);
  const aL = f === 1 ? 1 : f === 2 ? -1 : 0;
  R(ctx, SH, 5, 14 + u + aL, 2, 5);
  R(ctx, SK, 5, 19 + u + aL, 2, 2);
  R(ctx, SHd, 17, 14 + u - aL, 2, 5);
  R(ctx, SKd, 17, 19 + u - aL, 2, 2);
  R(ctx, SH, 7, 13 + u, 10, 9);
  R(ctx, SHd, 14, 14 + u, 3, 8);
  R(ctx, BELT, 7, 21 + u, 10, 1);
  P(ctx, GOLD, 12, 21 + u);
  R(ctx, COL, 9, 13 + u, 6, 1);
  R(ctx, SK, 10, 12 + u, 4, 1);
  E(ctx, SK, 12, 8 + u, 5, 5);
  R(ctx, SKd, 15, 8 + u, 2, 3);
  E(ctx, HAIR, 12, 5 + u, 5.5, 3.5);
  R(ctx, HAIRd, 7, 5 + u, 1, 4);
  R(ctx, HAIRd, 16, 5 + u, 1, 4);
  P(ctx, CONTOUR, 10, 9 + u);
  P(ctx, CONTOUR, 14, 9 + u);
  dither(ctx, SKd, 9, 11 + u, 6, 1, 1);
}

function dog(ctx: Ctx, f: number): void {
  const G1 = 0x7d7f80, G2 = 0x9ea8ad, G3 = 0x6a6c6d, G4 = 0xc7ced1, EYE = 0xd98a2b;
  const o = f === 1 ? 1 : f === 2 ? -1 : 0;
  const u = f === 3 ? -1 : 0;
  R(ctx, G3, 8 + o, 17, 3, 6);
  R(ctx, G3, 12 - o, 17, 3, 6);
  R(ctx, G1, 18 - o, 17, 3, 6);
  R(ctx, G1, 22 + o, 17, 3, 6);
  [8 + o, 12 - o, 18 - o, 22 + o].forEach((x) => R(ctx, G4, x, 22, 3, 1));
  E(ctx, G1, 15, 13 + u, 10, 5);
  E(ctx, G3, 14, 11 + u, 9, 2.5);
  E(ctx, G2, 22, 15 + u, 3.5, 3);
  dither(ctx, G2, 7, 15 + u, 12, 2, 0);
  // Queue : bat avec les pas.
  const ty = f % 2 ? 9 : 11;
  L(ctx, G2, 6, 12 + u, 2, ty);
  L(ctx, G2, 6, 13 + u, 2, ty + 1);
  P(ctx, G4, 2, ty);
  // Tête, museau, oreilles.
  E(ctx, G2, 25, 9 + u, 5, 4);
  R(ctx, G4, 28, 9 + u, 4, 3);
  P(ctx, CONTOUR, 31, 9 + u);
  R(ctx, G3, 22, 3 + u, 2, 4);
  R(ctx, G2, 24, 2 + u, 2, 4);
  P(ctx, G4, 25, 3 + u);
  P(ctx, EYE, 27, 8 + u);
  P(ctx, CONTOUR, 28, 8 + u);
}

function boar(ctx: Ctx, f: number): void {
  const BR = 0x4a3728, BRd = 0x2e2219, BRh = 0x5e4632, IV = 0xedeae4, EYE = 0xd98a2b;
  const o = f === 1 ? 1 : f === 2 ? -1 : 0;
  const u = f === 3 ? -1 : 0;
  R(ctx, BRd, 5 + o, 15, 3, 4);
  R(ctx, BRd, 9 - o, 15, 3, 4);
  R(ctx, BR, 16 - o, 15, 3, 4);
  R(ctx, BR, 20 + o, 15, 3, 4);
  E(ctx, BR, 13, 10 + u, 10, 6);
  E(ctx, BRd, 12, 7 + u, 9, 2.5);
  dither(ctx, BRh, 8, 9 + u, 10, 3, 0);
  // Poils du dos.
  [7, 10, 13, 16].forEach((x, i) => P(ctx, BRd, x, 3 + u + (i % 2)));
  E(ctx, BRh, 22, 11 + u, 5, 4);
  R(ctx, BRd, 25, 11 + u, 3, 4);
  P(ctx, CONTOUR, 27, 12 + u);
  R(ctx, IV, 23, 14 + u, 2, 2);
  P(ctx, IV, 22, 13 + u);
  R(ctx, BRd, 19, 5 + u, 2, 3);
  P(ctx, EYE, 24, 9 + u);
}

function druide(ctx: Ctx): void {
  const WH = 0xe8e2d0, WHd = 0xc9c2ac, GR = 0x9fbf6a, SK = 0xe0b48a, GOLD = 0xc59b27, HAIR = 0xedeae4, WOOD = 0x5a3a22;
  for (let y = 14; y <= 30; y++) {
    const hw = Math.round(4 + (y - 14) * 0.35);
    R(ctx, WH, 12 - hw, y, hw * 2, 1);
    R(ctx, WHd, 12 + hw - 3, y, 3, 1);
  }
  R(ctx, GR, 8, 21, 8, 2);
  P(ctx, GOLD, 12, 21);
  R(ctx, WH, 4, 15, 3, 7);
  R(ctx, WHd, 17, 15, 3, 7);
  R(ctx, SK, 4, 22, 2, 2);
  R(ctx, WOOD, 20, 8, 1, 22);
  P(ctx, GOLD, 20, 7);
  P(ctx, GOLD, 19, 8);
  P(ctx, GOLD, 21, 8);
  E(ctx, WH, 12, 8, 6, 6);
  E(ctx, SK, 12, 9, 3.5, 3.5);
  R(ctx, HAIR, 9, 11, 6, 6);
  R(ctx, HAIR, 10, 17, 4, 2);
  R(ctx, GOLD, 9, 14, 6, 1);
  P(ctx, CONTOUR, 11, 8);
  P(ctx, CONTOUR, 14, 8);
}

function forgeron(ctx: Ctx): void {
  const SK = 0xd09a72, SKd = 0xb08058, RED = 0xa84a32, REDd = 0x7a3224, TUN = 0xb89a6a, AP = 0x4a3728, TR = 0x5a3a22, STEEL = 0x8a8a90;
  R(ctx, TR, 8, 23, 3, 7);
  R(ctx, TR, 13, 23, 3, 7);
  R(ctx, AP, 8, 29, 3, 2);
  R(ctx, AP, 13, 29, 3, 2);
  R(ctx, TUN, 6, 13, 12, 10);
  R(ctx, AP, 8, 15, 8, 9);
  R(ctx, SK, 3, 14, 3, 6);
  R(ctx, SKd, 18, 14, 3, 6);
  R(ctx, STEEL, 19, 15, 4, 3);
  R(ctx, AP, 20, 18, 1, 5);
  E(ctx, SK, 12, 8, 4.5, 4.5);
  E(ctx, RED, 12, 5, 5.5, 3);
  R(ctx, RED, 8, 10, 8, 5);
  R(ctx, REDd, 9, 14, 6, 1);
  R(ctx, CONTOUR, 9, 7, 2, 1);
  R(ctx, CONTOUR, 13, 7, 2, 1);
  P(ctx, SK, 12, 10);
}

function tree(ctx: Ctx): void {
  const TR = 0x4a3728, TRd = 0x2e2219, D = 0x2a3d24, M1 = 0x3b5233, H = 0x4d6b42;
  R(ctx, TR, 13, 24, 6, 15);
  R(ctx, TRd, 17, 24, 2, 15);
  R(ctx, TR, 11, 36, 2, 3);
  R(ctx, TRd, 19, 36, 2, 3);
  dither(ctx, TRd, 13, 28, 3, 8, 0);
  E(ctx, D, 16, 14, 14.5, 12.5);
  E(ctx, M1, 15, 12, 13, 11);
  E(ctx, H, 11, 8, 6, 4);
  dither(ctx, D, 18, 14, 10, 8, 0);
  dither(ctx, H, 7, 5, 9, 6, 1);
  [[22, 9], [8, 16], [20, 18], [14, 20]].forEach(([x, y]) => E(ctx, D, x, y, 2.5, 2));
}

function hut(ctx: Ctx): void {
  const WALL = 0xb89a6a, WALLd = 0x8f7448, ST1 = 0xc9a54a, ST2 = 0xb28f3a, ST3 = 0x8f7230;
  R(ctx, WALL, 7, 21, 34, 18);
  for (let x = 9; x < 40; x += 4) R(ctx, WALLd, x, 22, 1, 17);
  R(ctx, WALLd, 7, 36, 34, 3);
  R(ctx, CONTOUR, 20, 27, 8, 12);
  R(ctx, 0x5a3a22, 19, 26, 10, 1);
  for (let y = 0; y <= 22; y++) {
    const hw = Math.round(1 + y * 1.0);
    const col = y % 4 < 2 ? ST1 : ST2;
    R(ctx, col, 24 - hw, y, hw * 2, 1);
    R(ctx, ST3, 24 + Math.round(hw * 0.35), y, Math.max(1, hw - Math.round(hw * 0.35)), 1);
  }
  dither(ctx, ST3, 4, 19, 40, 3, 0);
}

function menhir(ctx: Ctx): void {
  const S = 0x8a8a80, Sd = 0x6a6a62, MO = 0x4d6b42;
  E(ctx, S, 6, 12, 5, 11);
  E(ctx, Sd, 8, 14, 3, 8);
  dither(ctx, Sd, 3, 14, 3, 6, 0);
  dither(ctx, MO, 3, 2, 6, 3, 0);
  M(ctx, ['.###.', '#...#', '#.#.#', '#.##.'], { '#': 0x5a5a52 }, 4, 8);
}

function mound(ctx: Ctx): void {
  E(ctx, 0x3f4f30, 6, 3.5, 6, 2.5);
  dither(ctx, 0x4d6b42, 3, 1, 5, 2, 0);
}

function plate(ctx: Ctx): void {
  R(ctx, CONTOUR, 0, 0, 16, 16);
  R(ctx, 0x7a6a4f, 1, 1, 14, 14);
  R(ctx, 0x5e5240, 1, 12, 14, 3);
  M(ctx, ['.####.', '#....#', '#.##.#', '#.#..#', '#.####', '.####.'], { '#': 0xd98a2b }, 5, 5);
}

function jarre(ctx: Ctx): void {
  const A = 0xd98a2b, Ad = 0xa8661a, C = 0xe8c66a;
  E(ctx, Ad, 6, 9, 5, 5);
  E(ctx, A, 5, 8, 4, 4);
  R(ctx, 0x7a6a4f, 3, 2, 6, 2);
  R(ctx, Ad, 4, 4, 4, 2);
  P(ctx, C, 3, 7);
  P(ctx, C, 3, 8);
}

function ember(ctx: Ctx): void {
  E(ctx, 0xa84a32, 4, 4, 4, 4);
  E(ctx, 0xd98a2b, 4, 4, 3, 3);
  E(ctx, 0xfff0a0, 4, 4, 1.4, 1.4);
}

function shadow(ctx: Ctx): void {
  E(ctx, CONTOUR, 10, 4, 9.5, 3.5);
  ctx.globalCompositeOperation = 'destination-out';
  dither(ctx, 0x000000, 0, 0, 20, 8, 0);
  ctx.globalCompositeOperation = 'source-over';
}

/** Génère tous les sprites et décors de l'acte I. */
export function buildSprites(scene: Phaser.Scene): void {
  sheet(scene, 'hero', 24, 32, FRAMES, hero);
  sheet(scene, 'dog', 32, 24, FRAMES, dog);
  sheet(scene, 'boar', 28, 20, FRAMES, boar);
  sheet(scene, 'npc_druide', 24, 32, 1, (c) => druide(c));
  sheet(scene, 'npc_forgeron', 24, 32, 1, (c) => forgeron(c));
  sheet(scene, 'tree', 32, 40, 1, (c) => tree(c));
  sheet(scene, 'hut', 48, 40, 1, (c) => hut(c));
  sheet(scene, 'menhir', 12, 24, 1, (c) => menhir(c));
  sheet(scene, 'mound', 12, 6, 1, (c) => mound(c), false);
  sheet(scene, 'plate', 16, 16, 1, (c) => plate(c), false);
  sheet(scene, 'ember', 8, 8, 1, (c) => ember(c), false);
  sheet(scene, 'jarre', 12, 14, 1, (c) => jarre(c));
  sheet(scene, 'ombre', 20, 8, 1, (c) => shadow(c), false);
  const px = canvas(1, 1);
  R(px.ctx, 0xffffff, 0, 0, 1, 1);
  setTexture(scene, 'pixel', px.cv);

  for (const key of ['hero', 'dog', 'boar']) {
    if (!scene.anims.exists(`${key}_walk`)) {
      scene.anims.create({
        key: `${key}_walk`,
        frames: [1, 0, 2, 3].map((frame) => ({ key, frame })),
        frameRate: key === 'boar' ? 7 : 9,
        repeat: -1
      });
    }
  }
}
