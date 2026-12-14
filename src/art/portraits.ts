/**
 * Portraits 64x64 des quatre voix du jeu (Léo, Argos, Diviciacos, Gobannos), dessinés par code :
 * visage, cheveux, barbe, capuchon, ombrage à deux tons, cadre de bronze ciselé. Un PNG déposé dans
 * public/assets/portraits/<id>.png remplace le dessin (voir assets.ts).
 */
import Phaser from 'phaser';
import { canvas, CONTOUR, dither, E, L, P, R, setTexture, type Ctx } from './draw';

const BRONZE = 0x7a6a4f;
const GOLD = 0xc59b27;
const OX = 0x5e5240;

/** Triangle plein (balayage par lignes). */
function tri(ctx: Ctx, c: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void {
  const minY = Math.min(y1, y2, y3);
  const maxY = Math.max(y1, y2, y3);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edge = (ax: number, ay: number, bx: number, by: number) => {
      if (ay === by) return;
      if (y >= Math.min(ay, by) && y <= Math.max(ay, by)) xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
    };
    edge(x1, y1, x2, y2);
    edge(x2, y2, x3, y3);
    edge(x3, y3, x1, y1);
    if (xs.length) R(ctx, c, Math.round(Math.min(...xs)), y, Math.max(1, Math.round(Math.max(...xs)) - Math.round(Math.min(...xs)) + 1), 1);
  }
}

function fond(ctx: Ctx, a: number, b: number): void {
  R(ctx, a, 0, 0, 56, 56);
  dither(ctx, b, 0, 28, 56, 28, 0);
  R(ctx, b, 0, 44, 56, 12);
}

function leo(ctx: Ctx): void {
  const SK = 0xe0b48a, SKd = 0xc99a70, HAIR = 0x5a3a22, HAIRd = 0x40281a, SH = 0xd8cbb8, SHd = 0xb9ad98, COL = 0xc47a3a;
  fond(ctx, 0xc47a3a, 0xa9652f);
  R(ctx, SH, 6, 45, 44, 11);
  R(ctx, SHd, 34, 45, 16, 11);
  R(ctx, COL, 19, 44, 18, 3);
  R(ctx, SK, 22, 36, 12, 10);
  R(ctx, SKd, 22, 41, 12, 3);
  E(ctx, SK, 16, 28, 2.6, 3.6);
  E(ctx, SK, 40, 28, 2.6, 3.6);
  E(ctx, SK, 28, 27, 12, 15);
  R(ctx, SKd, 36, 22, 4, 16);
  dither(ctx, SKd, 35, 22, 2, 16, 0);
  E(ctx, HAIR, 28, 15, 13.5, 9.5);
  R(ctx, HAIR, 15, 15, 3, 10);
  R(ctx, HAIR, 38, 15, 3, 10);
  R(ctx, HAIRd, 15, 22, 3, 3);
  R(ctx, HAIRd, 38, 22, 3, 3);
  L(ctx, HAIR, 19, 19, 31, 22);
  L(ctx, HAIR, 19, 20, 31, 23);
  L(ctx, HAIRd, 22, 12, 36, 10);
  dither(ctx, HAIRd, 26, 8, 12, 4, 0);
  R(ctx, 0xedeae4, 21, 27, 5, 3);
  R(ctx, 0xedeae4, 31, 27, 5, 3);
  R(ctx, 0x3d5a80, 23, 27, 3, 3);
  R(ctx, 0x3d5a80, 33, 27, 3, 3);
  P(ctx, CONTOUR, 24, 28);
  P(ctx, CONTOUR, 34, 28);
  R(ctx, HAIRd, 20, 24, 7, 1);
  R(ctx, HAIRd, 30, 24, 7, 1);
  R(ctx, SKd, 27, 30, 2, 5);
  R(ctx, 0xa8604a, 24, 38, 8, 1);
  dither(ctx, SKd, 21, 36, 14, 4, 1);
}

function argos(ctx: Ctx): void {
  const G1 = 0x7d7f80, G2 = 0x9ea8ad, G3 = 0x6a6c6d, G4 = 0xc7ced1, EYE = 0xd98a2b;
  fond(ctx, 0x5f7a7a, 0x4d6666);
  tri(ctx, G3, 8, 24, 14, 2, 24, 18);
  tri(ctx, G3, 48, 24, 42, 2, 32, 18);
  tri(ctx, G2, 12, 22, 15, 8, 21, 18);
  tri(ctx, G2, 44, 22, 41, 8, 35, 18);
  R(ctx, G3, 20, 40, 16, 12);
  E(ctx, G1, 28, 28, 15, 15);
  dither(ctx, G3, 38, 18, 5, 22, 0);
  E(ctx, G2, 28, 18, 9, 5);
  R(ctx, G4, 22, 30, 12, 15);
  E(ctx, G4, 28, 40, 7, 6);
  R(ctx, CONTOUR, 24, 32, 8, 4);
  P(ctx, G2, 25, 32);
  R(ctx, CONTOUR, 27, 36, 2, 5);
  L(ctx, CONTOUR, 22, 44, 28, 41);
  L(ctx, CONTOUR, 34, 44, 28, 41);
  R(ctx, EYE, 17, 25, 5, 4);
  R(ctx, EYE, 34, 25, 5, 4);
  R(ctx, CONTOUR, 19, 25, 2, 4);
  R(ctx, CONTOUR, 36, 25, 2, 4);
  R(ctx, G3, 16, 22, 7, 1);
  R(ctx, G3, 33, 22, 7, 1);
  dither(ctx, G2, 14, 34, 6, 6, 0);
  dither(ctx, G2, 36, 34, 6, 6, 1);
}

function diviciacos(ctx: Ctx): void {
  const WH = 0xe8e2d0, WHd = 0xc9c2ac, SK = 0xe0b48a, SKd = 0xc99a70, HAIR = 0xedeae4, HAIRd = 0xc4c0b6;
  fond(ctx, 0x9fbf6a, 0x7d9a52);
  R(ctx, WH, 4, 46, 48, 10);
  R(ctx, WHd, 36, 46, 16, 10);
  R(ctx, 0x6e8c46, 22, 50, 12, 6);
  E(ctx, WH, 28, 26, 18, 21);
  E(ctx, WHd, 36, 30, 8, 16);
  E(ctx, SK, 28, 29, 10, 12);
  R(ctx, SKd, 34, 24, 4, 12);
  R(ctx, HAIR, 18, 18, 20, 5);
  E(ctx, HAIR, 28, 40, 11, 11);
  E(ctx, HAIRd, 34, 42, 5, 8);
  R(ctx, HAIR, 22, 36, 12, 4);
  E(ctx, SK, 28, 34, 3, 2);
  R(ctx, GOLD, 14, 47, 28, 2);
  R(ctx, GOLD, 12, 45, 3, 2);
  R(ctx, GOLD, 41, 45, 3, 2);
  R(ctx, 0xedeae4, 22, 26, 4, 2);
  R(ctx, 0xedeae4, 31, 26, 4, 2);
  P(ctx, 0x3d5a80, 24, 27);
  P(ctx, 0x3d5a80, 33, 27);
  R(ctx, HAIR, 21, 23, 6, 1);
  R(ctx, HAIR, 30, 23, 6, 1);
  dither(ctx, SKd, 20, 29, 3, 2, 0);
  dither(ctx, SKd, 34, 29, 3, 2, 1);
  R(ctx, 0x6e8c46, 20, 15, 4, 3);
  R(ctx, 0x9fbf6a, 33, 15, 4, 3);
}

function gobannos(ctx: Ctx): void {
  const SK = 0xd09a72, SKd = 0xb08058, RED = 0xa84a32, REDd = 0x7a3224, AP = 0x4a3728, TUN = 0xb89a6a;
  fond(ctx, BRONZE, OX);
  dither(ctx, 0xd98a2b, 0, 36, 56, 20, 0);
  R(ctx, TUN, 4, 46, 48, 10);
  R(ctx, AP, 12, 46, 6, 10);
  R(ctx, AP, 38, 46, 6, 10);
  R(ctx, SKd, 20, 38, 16, 9);
  E(ctx, SK, 28, 26, 14, 15);
  R(ctx, SKd, 37, 20, 5, 18);
  E(ctx, SK, 14, 28, 2.6, 3.6);
  E(ctx, SK, 42, 28, 2.6, 3.6);
  E(ctx, RED, 28, 12, 14, 5);
  R(ctx, RED, 14, 14, 4, 12);
  R(ctx, RED, 38, 14, 4, 12);
  E(ctx, RED, 28, 40, 13, 12);
  E(ctx, REDd, 33, 43, 6, 8);
  R(ctx, RED, 20, 34, 16, 4);
  R(ctx, SK, 25, 36, 6, 2);
  R(ctx, 0xedeae4, 20, 25, 5, 3);
  R(ctx, 0xedeae4, 31, 25, 5, 3);
  R(ctx, CONTOUR, 22, 26, 2, 2);
  R(ctx, CONTOUR, 33, 26, 2, 2);
  R(ctx, REDd, 19, 22, 8, 3);
  R(ctx, REDd, 29, 22, 8, 3);
  R(ctx, SKd, 27, 28, 2, 5);
  dither(ctx, AP, 36, 28, 6, 5, 0);
  dither(ctx, AP, 18, 33, 3, 3, 1);
}

const DESSINS: Record<string, (ctx: Ctx) => void> = { leo, argos, diviciacos, gobannos };

/** Cadre : contour sombre, bronze oxydé, filet doré, coins ornés. */
function cadrer(ctx: Ctx, w: number, h: number): void {
  R(ctx, CONTOUR, 0, 0, w, 1);
  R(ctx, CONTOUR, 0, h - 1, w, 1);
  R(ctx, CONTOUR, 0, 0, 1, h);
  R(ctx, CONTOUR, w - 1, 0, 1, h);
  R(ctx, BRONZE, 1, 1, w - 2, 2);
  R(ctx, BRONZE, 1, h - 3, w - 2, 2);
  R(ctx, BRONZE, 1, 1, 2, h - 2);
  R(ctx, BRONZE, w - 3, 1, 2, h - 2);
  R(ctx, GOLD, 3, 3, w - 6, 1);
  R(ctx, GOLD, 3, h - 4, w - 6, 1);
  R(ctx, GOLD, 3, 3, 1, h - 6);
  R(ctx, GOLD, w - 4, 3, 1, h - 6);
  for (const [x, y] of [[1, 1], [w - 4, 1], [1, h - 4], [w - 4, h - 4]]) {
    R(ctx, GOLD, x, y, 3, 3);
    P(ctx, CONTOUR, x + 1, y + 1);
  }
}

export const PORTRAITS = ['leo', 'argos', 'diviciacos', 'gobannos'] as const;

/** Crée « portrait_<id> » (64x64) et « med_<id> » (médaillon 16x16 du HUD). */
export function buildPortraits(scene: Phaser.Scene): void {
  for (const id of PORTRAITS) {
    const key = `portrait_${id}`;
    const full = canvas(64, 64);
    if (scene.textures.exists(key)) {
      // Portrait PNG fourni (public/assets/portraits/<id>.png) : il remplace le dessin par code.
      full.ctx.drawImage(scene.textures.get(key).getSourceImage() as CanvasImageSource, 0, 0, 64, 64);
    } else {
      const inner = canvas(56, 56);
      DESSINS[id](inner.ctx);
      full.ctx.drawImage(inner.cv, 4, 4);
      cadrer(full.ctx, 64, 64);
      setTexture(scene, key, full.cv);
    }
    const med = canvas(16, 16);
    med.ctx.drawImage(full.cv, 4, 4, 56, 56, 1, 1, 14, 14);
    R(med.ctx, CONTOUR, 0, 0, 16, 1);
    R(med.ctx, CONTOUR, 0, 15, 16, 1);
    R(med.ctx, CONTOUR, 0, 0, 1, 16);
    R(med.ctx, CONTOUR, 15, 0, 1, 16);
    setTexture(scene, `med_${id}`, med.cv);
  }
}
