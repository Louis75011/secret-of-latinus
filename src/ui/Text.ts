/**
 * Fabrique unique du texte du jeu (lot A : netteté).
 *
 * Police bitmap binaire générée par tools/make_font.mjs depuis Press Start 2P : aucun lissage, aucune
 * couleur intermédiaire, aucune police de repli. Tout le texte passe par `txt()`.
 *   - « px »  : glyphes blancs, teintés à la couleur demandée ;
 *   - « pxo » : mêmes glyphes cernés d'un contour sombre d'un pixel (lisible sur le monde).
 * Chasse fixe de 8 px : la césure se calcule exactement (`wrap`), y compris pour le texte progressif.
 */
import Phaser from 'phaser';

export const ADVANCE = 8;
export const LINE = 10;
const KEY_TEX = 'pxfont';
const KEY_DATA = 'pxdata';

/** Charge l'atlas (à appeler dans preload). */
export function preloadFont(scene: Phaser.Scene): void {
  scene.load.image(KEY_TEX, 'assets/fonts/pixel.png');
  scene.load.json(KEY_DATA, 'assets/fonts/pixel.json');
}

interface Glyph {
  x: number;
  y: number;
  w: number;
  h: number;
  xo: number;
  yo: number;
}

/** Déclare les deux polices bitmap dans le cache de Phaser (à appeler une fois après le chargement). */
export function registerFont(scene: Phaser.Scene): void {
  if (scene.cache.bitmapFont.exists('px')) return;
  const data = scene.cache.json.get(KEY_DATA) as { plain: Record<string, Glyph>; outline: Record<string, Glyph> };
  const tex = scene.textures.get(KEY_TEX).getSourceImage();
  const TW = tex.width;
  const TH = tex.height;
  const make = (name: string, set: Record<string, Glyph>) => {
    const chars: Record<number, unknown> = {};
    for (const [code, g] of Object.entries(set)) {
      chars[Number(code)] = {
        x: g.x, y: g.y, width: g.w, height: g.h,
        centerX: Math.floor(g.w / 2), centerY: Math.floor(g.h / 2),
        xOffset: g.xo, yOffset: g.yo, xAdvance: ADVANCE, data: {}, kerning: {},
        // Coordonnées de texture, que Phaser calcule d'habitude à la lecture du fichier de police.
        u0: g.x / TW, v0: g.y / TH, u1: (g.x + g.w) / TW, v1: (g.y + g.h) / TH
      };
    }
    scene.cache.bitmapFont.add(name, {
      data: { font: name, size: 8, lineHeight: LINE, chars },
      texture: KEY_TEX,
      frame: null
    });
  };
  make('px', data.plain);
  make('pxo', data.outline);
  scene.textures.get(KEY_TEX).setFilter(Phaser.Textures.FilterMode.NEAREST);
  KNOWN = new Set(Object.keys(data.plain).map(Number));
}

let KNOWN = new Set<number>();

/** Remplace ce que la police ne sait pas dessiner (tirets longs, espaces insécables...). */
export function normalize(s: string): string {
  let out = '';
  for (const ch of s.replace(/[—–]/g, '-').replace(/ | /g, ' ')) {
    const c = ch.codePointAt(0)!;
    out += c === 10 || KNOWN.size === 0 || KNOWN.has(c) ? ch : '?';
  }
  return out;
}

/** Césure gloutonne en colonnes de 8 px (le texte progressif révèle ensuite cette version). */
export function wrap(text: string, widthPx: number): string {
  const cols = Math.max(1, Math.floor(widthPx / ADVANCE));
  const lines: string[] = [];
  for (const para of normalize(text).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (next.length <= cols) line = next;
      else {
        if (line) lines.push(line);
        line = word;
        while (line.length > cols) {
          lines.push(line.slice(0, cols));
          line = line.slice(cols);
        }
      }
    }
    lines.push(line);
  }
  return lines.join('\n');
}

export interface TextOpts {
  color?: string;
  /** Contour sombre d'un pixel (par défaut : non). */
  outline?: boolean;
  align?: 'left' | 'center' | 'right';
  /** Largeur de césure en pixels (texte statique ; pour le texte progressif, utiliser `wrap` soi-même). */
  wrap?: number;
  origin?: number | [number, number];
  depth?: number;
  /** Interligne en plus de 10 px. */
  spacing?: number;
}

function tintOf(css: string): number {
  return parseInt(css.replace('#', '').slice(0, 6), 16);
}

export class PixelText extends Phaser.GameObjects.BitmapText {
  private wrapPx = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, text: string, o: TextOpts = {}) {
    super(scene, x, y, o.outline ? 'pxo' : 'px', '', 8, { left: 0, center: 1, right: 2 }[o.align ?? 'left']);
    this.wrapPx = o.wrap ?? 0;
    if (o.origin !== undefined) {
      const [ox, oy] = Array.isArray(o.origin) ? o.origin : [o.origin, o.origin];
      this.setOrigin(ox, oy);
    } else this.setOrigin(0, 0);
    if (o.spacing) this.setLineSpacing(o.spacing);
    this.setColor(o.color ?? '#edeae4');
    this.setText(text);
    if (o.depth !== undefined) this.setDepth(o.depth);
  }

  setColor(css: string): this {
    this.setTint(tintOf(css));
    return this;
  }

  setText(value: string | string[]): this {
    const raw = Array.isArray(value) ? value.join('\n') : String(value);
    return super.setText(this.wrapPx ? wrap(raw, this.wrapPx) : normalize(raw));
  }

  setWrapWidth(px: number): this {
    this.wrapPx = px;
    return this;
  }
}

/** Crée un texte pixel et l'ajoute à la scène. */
export function txt(scene: Phaser.Scene, x: number, y: number, text: string, o: TextOpts = {}): PixelText {
  const t = new PixelText(scene, x, y, text, o);
  scene.add.existing(t);
  return t;
}
