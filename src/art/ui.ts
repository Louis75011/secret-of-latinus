/**
 * Cadre de bronze ciselé (9-slice), icônes 16x16 de l'anneau, icônes du HUD, halo de sélection.
 * Tout est dessiné par code, pixel par pixel (aucun lissage).
 */
import Phaser from 'phaser';
import { canvas, CONTOUR, E, L, M, outline, P, R, setTexture, type Ctx } from './draw';
import { PALETTES } from '../config';

const BRONZE = PALETTES.celte.bronze;
const OX = 0x5e5240;
const GOLD = PALETTES.grece.bronzeDore;

/** Cadre 24x24, coins de 8 : contour, bronze oxydé, filet doré et boss doré aux coins. Centre transparent. */
function cadre(): HTMLCanvasElement {
  const { cv, ctx } = canvas(24, 24);
  const w = 24;
  const profile = [CONTOUR, BRONZE, BRONZE, OX, GOLD, CONTOUR];
  profile.forEach((c, i) => {
    R(ctx, c, i, i, w - 2 * i, 1);
    R(ctx, c, i, w - 1 - i, w - 2 * i, 1);
    R(ctx, c, i, i, 1, w - 2 * i);
    R(ctx, c, w - 1 - i, i, 1, w - 2 * i);
  });
  // Les bandes se croisent aux coins : on les recouvre d'un boss doré cerné.
  for (const [x, y] of [[0, 0], [w - 8, 0], [0, w - 8], [w - 8, w - 8]]) {
    R(ctx, CONTOUR, x + 1, y + 1, 6, 6);
    R(ctx, GOLD, x + 2, y + 2, 4, 4);
    R(ctx, CONTOUR, x + 3, y + 3, 2, 2);
    P(ctx, 0xfff0a0, x + 2, y + 2);
    P(ctx, BRONZE, x + 6, y + 6);
  }
  return cv;
}

const PAL = {
  d: CONTOUR, w: 0x5a3a22, W: 0x8a6a42, s: 0xc7ced1, S: 0x9ea8ad, b: BRONZE, g: GOLD, o: 0xd98a2b, r: 0xa84a32,
  y: 0xfff0a0, e: 0xe8a93a, G: 0x6e8c46, l: 0x9fbf6a, h: 0xedeae4, k: 0x7d7f80, c: 0xe8c66a, t: 0x4a3728
};

/** Icônes 16x16 : arme, formule, objet, comportement d'Argos. */
const ICONES: Record<string, (ctx: Ctx) => void> = {
  ic_massue: (c) => {
    L(c, PAL.w, 3, 13, 9, 7); L(c, PAL.w, 4, 13, 10, 7); L(c, PAL.W, 3, 12, 8, 7);
    E(c, PAL.w, 11, 5, 3.6, 3.6);
    E(c, PAL.W, 10, 4, 2.2, 2.2);
    P(c, PAL.t, 12, 7); P(c, PAL.t, 13, 5);
  },
  ic_epee: (c) => {
    L(c, PAL.s, 4, 12, 13, 3); L(c, PAL.s, 5, 12, 14, 3); L(c, PAL.S, 4, 13, 13, 4);
    L(c, PAL.g, 3, 9, 7, 13); L(c, PAL.g, 3, 10, 6, 13);
    L(c, PAL.w, 2, 14, 4, 12); P(c, PAL.g, 1, 15);
  },
  ic_braise: (c) => M(c, [
    '.......o........', '......oo........', '.....ooo..o.....', '.....oooo.oo....', '....ooooooooo...',
    '...rooooooooor..', '...rrooeeeoorr..', '..rrrooeyyeoorr.', '..rrrooeyyeoorr.', '...rrooeeeoorr..',
    '....rrooooorr...', '......rrrrr.....'
  ], PAL, 0, 2),
  ic_baume: (c) => M(c, [
    '...ll.....ll....', '..lGGl...lGGl...', '.lGGGGl.lGGGGl..', '.lGGGGl.lGGGGl..', '..lGGl...lGGl...',
    '...ll..h..ll....', '......hh........', '.....h..h.......', '....hh..hh......'
  ], PAL, 0, 3),
  ic_fumee: (c) => {
    E(c, PAL.k, 5, 10, 3.6, 3.2); E(c, PAL.k, 11, 10, 3.8, 3.4); E(c, PAL.S, 8, 7, 4.4, 4);
    E(c, PAL.h, 7, 6, 2.4, 2); R(c, PAL.t, 3, 12, 11, 1);
    P(c, PAL.o, 4, 14); P(c, PAL.o, 9, 14); P(c, PAL.r, 12, 15);
  },
  ic_miel: (c) => M(c, [
    '....bbbbbbbb....', '....bbbbbbbb....', '...tooooooot....', '..toooooooooot..', '..toocccccoot...',
    '..tooc....coot..', '..tooc....coot..', '..toocccccoot...', '..tooooooooot...', '...toooooooot...', '....tttttttt....'
  ], PAL, 0, 2),
  ic_mortier: (c) => {
    L(c, PAL.W, 11, 2, 6, 9); L(c, PAL.W, 12, 2, 7, 9); P(c, PAL.h, 11, 2);
    M(c, ['.bbbbbbbbbb.', 'bbbbbbbbbbbb', '.bbbbbbbbbb.', '..bbbbbbbb..', '...bbbbbb...'], { b: PAL.b }, 2, 8);
    R(c, PAL.t, 3, 8, 10, 1); R(c, PAL.t, 4, 14, 8, 1);
  },
  ic_agressif: (c) => {
    for (const x of [3, 7, 11]) { L(c, PAL.r, x, 2, x + 3, 13); L(c, PAL.r, x + 1, 2, x + 4, 13); L(c, PAL.o, x + 2, 3, x + 4, 11); }
  },
  ic_defensif: (c) => M(c, [
    'bbbbbbbbbbbb', 'bggggggggggb', 'bgSSSggSSSgb', 'bgSSSggSSSgb', 'bggggggggggb', 'bgSSSggSSSgb',
    '.bgSSggSSgb.', '..bggggggb..', '...bggggb...', '....bggb....', '.....bb.....'
  ], PAL, 2, 2),
  ic_pistage: (c) => {
    E(c, PAL.k, 8, 11, 4, 3.4);
    E(c, PAL.k, 3, 7, 1.6, 2); E(c, PAL.k, 6.5, 3.5, 1.6, 2); E(c, PAL.k, 10.5, 3.5, 1.6, 2); E(c, PAL.k, 14, 7, 1.6, 2);
    P(c, PAL.S, 7, 10); P(c, PAL.S, 8, 10);
  },
  // Ingrédients (liste et détails).
  ic_tourbe: (c) => { E(c, PAL.t, 8, 9, 6, 4.5); E(c, 0x6b5538, 7, 8, 3, 2); },
  ic_resine: (c) => { E(c, PAL.o, 8, 10, 4, 4); R(c, PAL.o, 7, 3, 2, 6); P(c, PAL.y, 6, 9); },
  ic_gui: (c) => { M(c, ['.l.....l.', 'lGl...lGl', '.lGl.lGl.', '..lGGGl..', '...lGl...', '....l....'], PAL, 3, 3); P(c, PAL.h, 5, 13); P(c, PAL.h, 10, 13); },
  ic_cire: (c) => { R(c, PAL.c, 3, 5, 10, 7); R(c, PAL.e, 3, 10, 10, 2); P(c, PAL.h, 5, 6); }
};

/** Icônes du HUD. */
const HUD: Record<string, { w: number; h: number; draw: (c: Ctx) => void }> = {
  ic_coeur: { w: 9, h: 8, draw: (c) => M(c, ['.rr...rr.', 'rrrr.rrrr', 'rrrrrrrrr', 'rrrrrrrrr', '.rrrrrrr.', '..rrrrr..', '...rrr...', '....r....'], { r: PAL.r }, 0, 0) },
  ic_rune: { w: 7, h: 9, draw: (c) => M(c, ['....yy.', '...yy..', '..yy...', '.yyyyy.', '...yy..', '..yy...', '.yy....', 'yy.....'], { y: PAL.e }, 0, 0) },
  ic_flair: { w: 14, h: 10, draw: (c) => { R(c, PAL.S, 1, 3, 8, 6); R(c, PAL.k, 1, 7, 8, 2); R(c, CONTOUR, 8, 3, 3, 3); P(c, PAL.h, 8, 3); L(c, PAL.o, 12, 2, 12, 8); L(c, PAL.o, 13, 3, 13, 7); } }
};

function halo(): HTMLCanvasElement {
  const { cv, ctx } = canvas(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16);
      if (d > 11.5 && d < 14.5 && (x + y) % 2 === 0) P(ctx, GOLD, x, y);
      if (d >= 14.5 && d < 15.5 && (x + y) % 2 === 1) P(ctx, 0xfff0a0, x, y);
    }
  }
  return cv;
}

/** Lueur de lampe : trois disques tramés emboîtés, pour l'atelier. */
function lueur(): HTMLCanvasElement {
  const { cv, ctx } = canvas(64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32);
      const lit = d < 12 ? 1 : d < 20 ? (x + y) % 2 === 0 : d < 31 ? (x % 2 === 0 && y % 2 === 0) : false;
      if (lit) P(ctx, 0xffffff, x, y);
    }
  }
  return cv;
}

/** Fond de médaillon des icônes de l'anneau : 20x20 cerné de bronze. */
function socle(): HTMLCanvasElement {
  const { cv, ctx } = canvas(20, 20);
  R(ctx, CONTOUR, 0, 0, 20, 20);
  R(ctx, BRONZE, 1, 1, 18, 18);
  R(ctx, 0x2a2420, 2, 2, 16, 16);
  P(ctx, GOLD, 1, 1); P(ctx, GOLD, 18, 1); P(ctx, GOLD, 1, 18); P(ctx, GOLD, 18, 18);
  return cv;
}

export function buildUiArt(scene: Phaser.Scene): void {
  setTexture(scene, 'cadre', cadre());
  setTexture(scene, 'halo', halo());
  setTexture(scene, 'socle', socle());
  setTexture(scene, 'lueur', lueur());
  for (const [key, draw] of Object.entries(ICONES)) {
    const { cv, ctx } = canvas(16, 16);
    draw(ctx);
    outline(ctx, 16, 16);
    setTexture(scene, key, cv);
  }
  for (const [key, h] of Object.entries(HUD)) {
    const { cv, ctx } = canvas(h.w + 2, h.h + 2);
    const inner = canvas(h.w, h.h);
    h.draw(inner.ctx);
    ctx.drawImage(inner.cv, 1, 1);
    outline(ctx, h.w + 2, h.h + 2);
    setTexture(scene, key, cv);
  }
}

/** Icône de l'anneau pour une arme, une formule, un objet ou un comportement. */
export function iconFor(id: string): string {
  const map: Record<string, string> = {
    massue_chene: 'ic_massue', epee_bronze: 'ic_epee',
    braise_taranis: 'ic_braise', baume_gui: 'ic_baume', fumee_tourbe: 'ic_fumee',
    miel_carnutes: 'ic_miel', mortier: 'ic_mortier',
    agressif: 'ic_agressif', defensif: 'ic_defensif', pistage: 'ic_pistage',
    tourbe_seche: 'ic_tourbe', resine_pin: 'ic_resine', gui: 'ic_gui', cire_abeille: 'ic_cire'
  };
  return map[id] ?? 'ic_mortier';
}

/** Panneau : fond translucide + cadre de bronze 9-slice, posé à (x, y) en haut à gauche. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, alpha = 0.92): Phaser.GameObjects.GameObject[] {
  const fill = scene.add.rectangle(x + 2, y + 2, w - 4, h - 4, CONTOUR, alpha).setOrigin(0);
  const frame = scene.add.nineslice(x, y, 'cadre', undefined, w, h, 8, 8, 8, 8).setOrigin(0);
  return [fill, frame];
}
