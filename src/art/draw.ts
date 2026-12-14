/**
 * Outils de dessin pixel par pixel pour les visuels générés par code (lot B).
 * Rien n'est lissé : tout est rempli en pixels pleins (formes tracées au centre des pixels, seuil binaire).
 */
import Phaser from 'phaser';

export type Ctx = CanvasRenderingContext2D;

export const CONTOUR = 0x1a1412;

export function css(c: number): string {
  return `#${c.toString(16).padStart(6, '0')}`;
}

export function canvas(w: number, h: number): { cv: HTMLCanvasElement; ctx: Ctx } {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  return { cv, ctx };
}

/** Rectangle plein. */
export function R(ctx: Ctx, c: number, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = css(c);
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.max(0, Math.round(w)), Math.max(0, Math.round(h)));
}

/** Un pixel. */
export function P(ctx: Ctx, c: number, x: number, y: number): void {
  ctx.fillStyle = css(c);
  ctx.fillRect(Math.floor(x), Math.floor(y), 1, 1);
}

/** Ellipse pleine, binaire (pixel allumé si son centre est dans l'ellipse). */
export function E(ctx: Ctx, c: number, cx: number, cy: number, rx: number, ry: number): void {
  ctx.fillStyle = css(c);
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) ctx.fillRect(x, y, 1, 1);
    }
  }
}

/** Ligne de pixels (Bresenham). */
export function L(ctx: Ctx, c: number, x0: number, y0: number, x1: number, y1: number): void {
  ctx.fillStyle = css(c);
  let dx = Math.abs(x1 - x0);
  const sx = x0 < x1 ? 1 : -1;
  let dy = -Math.abs(y1 - y0);
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    ctx.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

/** Grille de caractères posée à (x, y) ; « . » et espace sont transparents. */
export function M(ctx: Ctx, rows: string[], pal: Record<string, number>, x = 0, y = 0): void {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const c = pal[row[i]];
      if (c !== undefined) P(ctx, c, x + i, y + j);
    }
  });
}

/** Tramage en damier dans un rectangle (ombres et dégradés légers). */
export function dither(ctx: Ctx, c: number, x: number, y: number, w: number, h: number, phase = 0): void {
  ctx.fillStyle = css(c);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j + phase) % 2 === 0) ctx.fillRect(x + i, y + j, 1, 1);
}

/** Cerne d'un pixel tout autour de la silhouette (contour sombre non noir). */
export function outline(ctx: Ctx, w: number, h: number, color = CONTOUR): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  const r = (color >> 16) & 255;
  const g = (color >> 8) & 255;
  const b = color & 255;
  const add: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) add.push(y * w + x);
    }
  }
  for (const i of add) {
    d[i * 4] = r; d[i * 4 + 1] = g; d[i * 4 + 2] = b; d[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

/** Remplace une texture existante par un canevas et lui donne un filtrage « plus proche voisin ». */
export function setTexture(scene: Phaser.Scene, key: string, cv: HTMLCanvasElement): Phaser.Textures.CanvasTexture {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.addCanvas(key, cv)!;
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return tex;
}

/** Feuille de sprites horizontale : n images de w x h, frames 0..n-1. */
export function sheet(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  n: number,
  draw: (ctx: Ctx, frame: number) => void,
  withOutline = true
): void {
  // Un PNG déposé dans public/assets/sprites/ (manifeste) a déjà créé la texture : il prend le pas.
  if (scene.textures.exists(key)) return;
  const { cv, ctx } = canvas(w * n, h);
  for (let f = 0; f < n; f++) {
    const part = canvas(w, h);
    draw(part.ctx, f);
    if (withOutline) outline(part.ctx, w, h);
    ctx.drawImage(part.cv, f * w, 0);
  }
  const tex = setTexture(scene, key, cv);
  for (let f = 0; f < n; f++) tex.add(f, 0, f * w, 0, w, h);
  // Image ou sprite créé sans numéro d image : on montre la première, pas la feuille entière.
  (tex as unknown as { firstFrame: string }).firstFrame = '0';
}

/** Suite pseudo-aléatoire déterministe (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
