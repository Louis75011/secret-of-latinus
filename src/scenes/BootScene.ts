/**
 * Démarrage : charge la police bitmap et le manifeste des actifs PNG facultatifs, puis génère par code
 * tout ce qui manque (sprites, portraits, cadres, icônes, sol). Un PNG listé dans
 * public/assets/manifest.json remplace le dessin par code de même nom.
 */
import Phaser from 'phaser';
import { buildPortraits } from '../art/portraits';
import { buildSprites } from '../art/sprites';
import { buildFirefly, buildMist, buildWalls, buildWater } from '../art/tiles';
import { buildUiArt } from '../art/ui';
import { CONTOUR, PALETTES } from '../config';
import { Musique } from '../audio/Musique';
import { pixelTexture } from '../ui/Pixel';
import { preloadFont, registerFont } from '../ui/Text';

interface Manifeste {
  portraits?: string[];
  sprites?: { key: string; file: string; w: number; h: number }[];
  /** Thèmes musicaux (titre, atelier, marais, bibracte, combat) fournis en assets/audio/<id>.ogg. */
  audio?: string[];
}

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    preloadFont(this);
    this.load.json('manifeste', 'assets/manifest.json');
    this.load.once('filecomplete-json-manifeste', () => {
      const m = (this.cache.json.get('manifeste') ?? {}) as Manifeste;
      m.portraits?.forEach((id) => this.load.image(`portrait_${id}`, `assets/portraits/${id}.png`));
      m.sprites?.forEach((s) => this.load.spritesheet(s.key, `assets/sprites/${s.file}`, { frameWidth: s.w, frameHeight: s.h }));
    });
  }

  create(): void {
    registerFont(this);
    Musique.declarerFichiers(((this.cache.json.get('manifeste') ?? {}) as Manifeste).audio ?? []);
    // Curseurs dessinés pixel par pixel (plus aucun glyphe hors police : ni ▶ ni ▼).
    const cur = { d: CONTOUR, B: PALETTES.grece.bronzeDore };
    pixelTexture(this, 'curseur', ['dd.....', 'dBdd...', 'dBBBdd.', 'dBBBBBd', 'dBBBdd.', 'dBdd...', 'dd.....'], cur);
    pixelTexture(this, 'fleche_bas', ['ddddddd', 'dBBBBBd', '.dBBBd.', '..dBd..', '...d...'], cur);

    buildSprites(this);
    buildPortraits(this);
    buildUiArt(this);
    buildWater(this);
    buildWalls(this);
    buildMist(this);
    buildFirefly(this);

    this.scene.start('TitleScene');
  }
}
