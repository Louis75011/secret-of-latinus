/**
 * Sprites dessinés par code à partir d'une grille de caractères : un caractère = un pixel plein,
 * aucun lissage (pas de formes vectorielles). Sert aux curseurs, icônes, portraits, tuiles.
 *
 *   pixelTexture(scene, 'curseur', ['#...', '##..', '###.', '##..'], { '#': 0xc59b27 })
 *
 * Le point « . » (et l'espace) est transparent.
 */
import Phaser from 'phaser';

export type Palette = Record<string, number>;

function css(c: number): string {
  return `#${c.toString(16).padStart(6, '0')}`;
}

/** Crée (ou remplace) une texture 2D depuis une grille. Rend la clé. */
export function pixelTexture(scene: Phaser.Scene, key: string, rows: string[], palette: Palette): string {
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h)!;
  const ctx = tex.getContext();
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const p = palette[row[x]];
      if (p === undefined) continue;
      ctx.fillStyle = css(p);
      ctx.fillRect(x, y, 1, 1);
    }
  });
  tex.refresh();
  return key;
}

/** Dessine directement avec une fonction sur un canevas 2D sans lissage. */
export function canvasTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void): string {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h)!;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  tex.refresh();
  return key;
}

/** Rectangle plein sans lissage (pixels entiers). */
export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: number): void {
  ctx.fillStyle = css(c);
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}
