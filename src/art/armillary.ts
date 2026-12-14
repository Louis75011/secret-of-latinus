/**
 * Sphère armillaire pixel-art animée (atelier de la scène 0, écran-titre).
 * Anneaux dessinés à la main dans une texture, rotation par bascule d'images (pas d'antialiasing).
 */
import Phaser from 'phaser';
import { canvas, CONTOUR, E, P, R, setTexture, type Ctx } from './draw';

const GOLD = 0xc59b27;
const GOLD_L = 0xe8c66a;
const GOLD_D = 0x8f7230;
const FRAMES = 8;
const SIZE = 72;

/** Un point de l'ellipse (rx, ry) incliné de `tilt` à l'angle t. */
function pt(rx: number, ry: number, t: number, tilt: number): [number, number] {
  const x = Math.cos(t) * rx;
  const y = Math.sin(t) * ry;
  return [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt)];
}

function ring(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, tilt: number, c: number, front: boolean): void {
  const steps = 160;
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    // Moitié avant (y > 0 avant inclinaison) en clair, arrière en sombre.
    const isFront = Math.sin(t) >= 0;
    if (isFront !== front) continue;
    const [x, y] = pt(rx, ry, t, tilt);
    P(ctx, c, Math.round(cx + x), Math.round(cy + y));
  }
}

function frame(ctx: Ctx, f: number): void {
  const c = SIZE / 2;
  const a = (f / FRAMES) * Math.PI * 2;
  // Équateur : ellipse qui s'ouvre et se ferme avec la rotation.
  const ry1 = Math.max(2, Math.round(Math.abs(Math.cos(a)) * 8) + 2);
  // Méridien : ellipse étroite qui tourne.
  const rx2 = Math.max(2, Math.round(Math.abs(Math.sin(a)) * 28));
  ring(ctx, c, c, 28, 28, 0, GOLD_D, false);
  ring(ctx, c, c, rx2, 28, 0, GOLD_D, false);
  ring(ctx, c, c, 28, ry1, 0, GOLD_D, false);
  ring(ctx, c, c, 28, ry1, -0.4, GOLD_D, false);
  // Axe et noyau.
  R(ctx, GOLD_D, c, 4, 1, SIZE - 8);
  E(ctx, GOLD_D, c, c, 7, 7);
  E(ctx, GOLD, c - 1, c - 1, 5, 5);
  E(ctx, GOLD_L, c - 3, c - 3, 1.6, 1.6);
  // Anneaux de face, plus clairs et épais.
  for (const t of [0, 1]) {
    ring(ctx, c, c + t, 28, 28, 0, GOLD, true);
    ring(ctx, c, c + t, rx2, 28, 0, GOLD_L, true);
    ring(ctx, c, c + t, 28, ry1, 0, GOLD, true);
    ring(ctx, c, c + t, 28, ry1, -0.4, GOLD_L, true);
  }
  // Petites perles sur l'équateur.
  for (let i = 0; i < 6; i++) {
    const t = a + (i / 6) * Math.PI * 2;
    P(ctx, GOLD_L, Math.round(c + Math.cos(t) * 28), Math.round(c + Math.sin(t) * ry1));
  }
  void CONTOUR;
}

/** Crée la feuille « armillaire » (8 images) et l'animation « armillaire_tourne ». */
export function buildArmillary(scene: Phaser.Scene): void {
  if (scene.textures.exists('armillaire')) return;
  const { cv, ctx } = canvas(SIZE * FRAMES, SIZE);
  for (let f = 0; f < FRAMES; f++) {
    const part = canvas(SIZE, SIZE);
    frame(part.ctx, f);
    ctx.drawImage(part.cv, f * SIZE, 0);
  }
  const tex = setTexture(scene, 'armillaire', cv);
  for (let f = 0; f < FRAMES; f++) tex.add(f, 0, f * SIZE, 0, SIZE, SIZE);
  scene.anims.create({
    key: 'armillaire_tourne',
    frames: Array.from({ length: FRAMES }, (_, f) => ({ key: 'armillaire', frame: f })),
    frameRate: 6,
    repeat: -1
  });
}

/** Sphère animée à poser dans une scène. */
export function armillary(scene: Phaser.Scene, x: number, y: number, scale = 1): Phaser.GameObjects.Sprite {
  buildArmillary(scene);
  const s = scene.add.sprite(x, y, 'armillaire', 0).setScale(scale);
  s.play('armillaire_tourne');
  return s;
}
