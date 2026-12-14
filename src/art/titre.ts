/**
 * Fond de l'écran-titre : ciel nocturne en bandes tramées, lune, collines, marais et roseaux (480x270).
 */
import Phaser from 'phaser';
import { canvas, dither, E, L, P, R, rng, setTexture } from './draw';

export function buildTitleBackground(scene: Phaser.Scene): void {
  if (scene.textures.exists('titre_fond')) return;
  const { cv, ctx } = canvas(480, 270);
  const rnd = rng(0x1a71);

  // Ciel : cinq bandes, chaque frontière est tramée sur trois pixels.
  const bandes = [0x120e0c, 0x181210, 0x1f1815, 0x2a2018, 0x3a2a1e];
  const h = 40;
  bandes.forEach((c, i) => {
    R(ctx, c, 0, i * h, 480, h + 3);
    if (i > 0) dither(ctx, c, 0, i * h - 3, 480, 3, 0);
  });
  R(ctx, bandes[4], 0, 160, 480, 30);

  // Étoiles.
  for (let i = 0; i < 70; i++) P(ctx, rnd() < 0.2 ? 0xedeae4 : 0x8a8478, Math.floor(rnd() * 480), Math.floor(rnd() * 130));

  // Lune.
  E(ctx, 0xd8cbb8, 392, 52, 13, 13);
  E(ctx, 0xefe6cf, 390, 50, 10, 10);
  E(ctx, 0xc4b79c, 396, 56, 4, 4);
  E(ctx, 0xc4b79c, 386, 46, 2.5, 2.5);

  // Collines lointaines puis proches.
  for (let x = -20; x < 520; x += 46) E(ctx, 0x1e241f, x, 178, 52, 22 + rnd() * 10);
  for (let x = -10; x < 520; x += 38) E(ctx, 0x18201a, x, 190, 44, 16 + rnd() * 8);
  dither(ctx, 0x2a2018, 0, 168, 480, 4, 0);

  // Marais : terre sombre, eau, reflet de la lune.
  R(ctx, 0x141a14, 0, 190, 480, 80);
  R(ctx, 0x1b2a2a, 0, 200, 480, 40);
  dither(ctx, 0x233636, 0, 200, 480, 12, 0);
  for (let i = 0; i < 7; i++) R(ctx, 0xb9ad98, 380 + Math.floor(rnd() * 24) - 4, 202 + i * 5, 18 - i, 1);
  for (let i = 0; i < 60; i++) R(ctx, 0x2e4444, Math.floor(rnd() * 470), 202 + Math.floor(rnd() * 36), 6 + Math.floor(rnd() * 8), 1);
  R(ctx, 0x0f130f, 0, 240, 480, 30);
  dither(ctx, 0x141a14, 0, 236, 480, 4, 1);

  // Roseaux au premier plan.
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(rnd() * 480);
    const top = 214 + Math.floor(rnd() * 22);
    L(ctx, 0x0b0f0b, x, 258, x + Math.round(rnd() * 3 - 1), top);
    if (rnd() < 0.5) R(ctx, 0x3a2a1e, x - 1, top - 3, 2, 4);
  }

  setTexture(scene, 'titre_fond', cv);
}
