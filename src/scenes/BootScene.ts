/**
 * Génère les textures géométriques temporaires (prototype, étape 1).
 * À l'étape 3, ce fichier chargera les spritesheets et tilesets réels.
 */
import Phaser from 'phaser';
import { CONTOUR, PALETTES } from '../config';
import { pixelTexture } from '../ui/Pixel';
import { preloadFont, registerFont } from '../ui/Text';

const C = PALETTES.celte;

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    preloadFont(this);
  }

  create(): void {
    registerFont(this);
    // Curseurs dessinés pixel par pixel (plus aucun glyphe hors police : ni ▶ ni ▼).
    const cur = { d: CONTOUR, B: PALETTES.grece.bronzeDore };
    pixelTexture(this, 'curseur', ['dd.....', 'dBdd...', 'dBBBdd.', 'dBBBBBd', 'dBBBdd.', 'dBdd...', 'dd.....'], cur);
    pixelTexture(this, 'fleche_bas', ['ddddddd', 'dBBBBBd', '.dBBBd.', '..dBd..', '...d...'], cur);

    const g = this.add.graphics();

    // Léo, 24x32, ancré aux pieds : chemise claire, pantalon bleu (restaurateur d'aujourd'hui).
    this.tex(g, 'hero', 24, 32, () => {
      g.fillStyle(CONTOUR).fillRect(7, 22, 4, 9).fillRect(13, 22, 4, 9);
      g.fillStyle(0x3d5a80).fillRect(8, 22, 3, 8).fillRect(14, 22, 3, 8);
      g.fillStyle(CONTOUR).fillRect(5, 11, 14, 13);
      g.fillStyle(0xd8cbb8).fillRect(6, 12, 12, 11);
      g.fillStyle(0xc47a3a).fillRect(6, 12, 12, 2);
      g.fillStyle(CONTOUR).fillCircle(12, 7, 6);
      g.fillStyle(0xe0b48a).fillCircle(12, 7, 5);
      g.fillStyle(0x5a3a22).fillRect(7, 2, 10, 3);
      g.fillStyle(CONTOUR).fillRect(14, 7, 2, 2);
    });

    // Argos, 32x24 : loup gris (forme de l'acte I).
    this.tex(g, 'dog', 32, 24, () => {
      g.fillStyle(CONTOUR).fillEllipse(15, 14, 22, 12);
      g.fillStyle(0x7d7f80).fillEllipse(15, 14, 20, 10);
      g.fillStyle(CONTOUR).fillCircle(25, 9, 6);
      g.fillStyle(0x9ea8ad).fillCircle(25, 9, 5);
      g.fillStyle(0x9ea8ad).fillTriangle(22, 4, 24, 0, 26, 4);
      g.fillStyle(CONTOUR).fillRect(28, 8, 2, 2).fillRect(30, 10, 2, 2);
      g.fillStyle(0x6a6c6d).fillRect(7, 18, 3, 5).fillRect(19, 18, 3, 5);
      g.fillStyle(0x9ea8ad).fillTriangle(5, 12, 0, 6, 3, 14);
    });

    // Sanglier, 28x20.
    this.tex(g, 'boar', 28, 20, () => {
      g.fillStyle(CONTOUR).fillEllipse(13, 11, 24, 15);
      g.fillStyle(0x4a3728).fillEllipse(13, 11, 22, 13);
      g.fillStyle(0x2e2219).fillRect(4, 4, 16, 3);
      g.fillStyle(0x5e4632).fillCircle(23, 12, 5);
      g.fillStyle(0xedeae4).fillTriangle(25, 14, 28, 11, 27, 15);
      g.fillStyle(0xd98a2b).fillRect(22, 9, 2, 2);
      g.fillStyle(CONTOUR).fillRect(6, 16, 3, 4).fillRect(17, 16, 3, 4);
    });

    // PNJ 24x32 : druide (robe blanche) et forgeron (tablier de cuir).
    this.tex(g, 'npc_druide', 24, 32, () => {
      g.fillStyle(CONTOUR).fillTriangle(12, 9, 3, 31, 21, 31);
      g.fillStyle(0xe8e2d0).fillTriangle(12, 11, 5, 30, 19, 30);
      g.fillStyle(0x9fbf6a).fillRect(8, 18, 8, 2);
      g.fillStyle(CONTOUR).fillCircle(12, 7, 6);
      g.fillStyle(0xe0b48a).fillCircle(12, 7, 5);
      g.fillStyle(0xedeae4).fillTriangle(8, 9, 16, 9, 12, 17);
    });
    this.tex(g, 'npc_forgeron', 24, 32, () => {
      g.fillStyle(CONTOUR).fillRect(4, 11, 16, 14).fillRect(6, 24, 5, 8).fillRect(13, 24, 5, 8);
      g.fillStyle(0xa84a32).fillRect(5, 12, 14, 12);
      g.fillStyle(0x4a3728).fillRect(7, 15, 10, 10);
      g.fillStyle(0x4a3728).fillRect(7, 25, 3, 6).fillRect(14, 25, 3, 6);
      g.fillStyle(CONTOUR).fillCircle(12, 7, 6);
      g.fillStyle(0xd09a72).fillCircle(12, 7, 5);
      g.fillStyle(0xd98a2b).fillRect(7, 8, 10, 4);
    });

    // Décor : arbre 32x40, hutte ronde 48x40, menhir 12x24.
    this.tex(g, 'tree', 32, 40, () => {
      g.fillStyle(CONTOUR).fillRect(13, 24, 6, 16);
      g.fillStyle(C.tourbe).fillRect(14, 24, 4, 16);
      g.fillStyle(CONTOUR).fillCircle(16, 14, 14);
      g.fillStyle(C.mousse).fillCircle(16, 14, 13);
      g.fillStyle(0x4d6b42).fillCircle(12, 10, 6);
    });
    this.tex(g, 'hut', 48, 40, () => {
      g.fillStyle(CONTOUR).fillRect(5, 18, 38, 22);
      g.fillStyle(0xb89a6a).fillRect(6, 19, 36, 20);
      g.fillStyle(CONTOUR).fillRect(20, 26, 8, 14);
      g.fillStyle(CONTOUR).fillTriangle(24, 0, 0, 22, 48, 22);
      g.fillStyle(0xc9a54a).fillTriangle(24, 2, 3, 21, 45, 21);
    });
    this.tex(g, 'menhir', 12, 24, () => {
      g.fillStyle(CONTOUR).fillEllipse(6, 12, 12, 24);
      g.fillStyle(0x8a8a80).fillEllipse(6, 12, 10, 22);
      g.lineStyle(1, 0x5a5a52).strokeCircle(6, 10, 3);
    });

    // Divers : monticule (nœud d'ingrédient), dalle, braise, fumée.
    this.tex(g, 'mound', 12, 6, () => {
      g.fillStyle(0x3f4f30).fillEllipse(6, 3, 12, 6);
    });
    this.tex(g, 'plate', 16, 16, () => {
      g.fillStyle(CONTOUR).fillRect(0, 0, 16, 16);
      g.fillStyle(C.bronze).fillRect(1, 1, 14, 14);
      g.lineStyle(1, C.ambre).strokeCircle(8, 8, 4);
    });
    this.tex(g, 'ember', 8, 8, () => {
      g.fillStyle(0xa84a32).fillCircle(4, 4, 4);
      g.fillStyle(C.ambre).fillCircle(4, 4, 3);
      g.fillStyle(0xfff0a0).fillCircle(4, 4, 1);
    });
    this.tex(g, 'pixel', 1, 1, () => {
      g.fillStyle(0xffffff).fillRect(0, 0, 1, 1);
    });

    g.destroy();
    this.scene.start('WorldScene');
    this.scene.launch('UIScene');
  }

  private tex(g: Phaser.GameObjects.Graphics, key: string, w: number, h: number, draw: () => void): void {
    g.clear();
    draw();
    g.generateTexture(key, w, h);
  }
}
