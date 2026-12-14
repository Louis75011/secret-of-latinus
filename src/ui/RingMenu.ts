/**
 * Menu en anneau (façon Secret of Evermore / Secret of Mana).
 * Entrée (ou Y) : met le monde en pause et affiche un cercle d'icônes autour du personnage actif.
 * Gauche / droite : tourner l'anneau. Haut / bas : changer de sous-anneau.
 * Valider : Espace, E ou A. Fermer : Échap, Retour arrière, Entrée ou B.
 *
 * Sous-anneaux : Armes, Alchimie, Objets/Soins, Comportement du compagnon.
 */
import Phaser from 'phaser';
import { CONTOUR, FONT, GAME_H, GAME_W, PALETTES } from '../config';
import { controls } from '../input/Controls';
import { FORMULAS, INGREDIENTS, ITEMS, WEAPONS } from '../systems/data';
import { bus, EV, GameState, type Behaviour } from '../systems/GameState';

export interface RingEntry {
  glyph: string;
  label: string;
  detail: string;
  color: number;
  enabled: boolean;
  selected?: boolean;
  action: () => void;
}

export interface RingActions {
  cast(id: string): void;
  useItem(id: string): void;
}

interface Ring {
  title: string;
  entries: RingEntry[];
}

const RADIUS = 44;
const ICON = 20;

export class RingMenu {
  active = false;
  private rings: Ring[] = [];
  private ringIdx = 0;
  private sel = 0;
  /** Angle affiché (animé vers l'angle cible). */
  private shownAngle = 0;
  private anchor = { x: GAME_W / 2, y: GAME_H / 2 };
  private root: Phaser.GameObjects.Container;
  private dim: Phaser.GameObjects.Rectangle;
  private circle: Phaser.GameObjects.Graphics;
  private icons: Phaser.GameObjects.Container[] = [];
  private title: Phaser.GameObjects.Text;
  private info: Phaser.GameObjects.Text;
  private detail: Phaser.GameObjects.Text;
  private tabs: Phaser.GameObjects.Text;

  constructor(private scene: Phaser.Scene, private actions: RingActions, private onClose: () => void) {
    const s = scene;
    this.root = s.add.container(0, 0).setDepth(6000).setVisible(false);
    this.dim = s.add.rectangle(0, 0, GAME_W, GAME_H, CONTOUR, 0.45).setOrigin(0);
    this.circle = s.add.graphics();
    this.title = s.add.text(0, 0, '', { fontFamily: FONT, fontSize: '8px', color: '#d98a2b' }).setOrigin(0.5).setStroke('#1a1412', 3);
    this.tabs = s.add.text(GAME_W / 2, 8, '', { fontFamily: FONT, fontSize: '8px', color: '#9ea8ad' }).setOrigin(0.5, 0);
    const panel = s.add.rectangle(6, GAME_H - 40, GAME_W - 12, 34, CONTOUR, 0.92).setOrigin(0).setStrokeStyle(1, PALETTES.celte.bronze);
    this.info = s.add.text(14, GAME_H - 35, '', { fontFamily: FONT, fontSize: '8px', color: '#edeae4' });
    this.detail = s.add.text(14, GAME_H - 22, '', {
      fontFamily: FONT,
      fontSize: '8px',
      color: '#9ea8ad',
      wordWrap: { width: GAME_W - 30 }
    });
    this.root.add([this.dim, this.circle, this.tabs, this.title, panel, this.info, this.detail]);
  }

  open(anchorX: number, anchorY: number): void {
    this.active = true;
    this.anchor = {
      x: Phaser.Math.Clamp(anchorX, RADIUS + 16, GAME_W - RADIUS - 16),
      y: Phaser.Math.Clamp(anchorY, RADIUS + 26, GAME_H - RADIUS - 48)
    };
    this.rebuild();
    this.root.setVisible(true);
    controls.consume('ring');
    controls.consume('confirm');
  }

  close(): void {
    this.active = false;
    this.root.setVisible(false);
    controls.consume('confirm');
    controls.consume('attack');
    this.onClose();
  }

  /** Reconstruit les entrées depuis l'état de partie. */
  private rebuild(): void {
    const weapons: RingEntry[] = GameState.weapons.map((id) => {
      const w = WEAPONS[id];
      return {
        glyph: w.name.charAt(0),
        label: w.name,
        detail: `Dégâts ${w.damage} - jauge ${w.recovery.toFixed(1)} s - charge niv. ${w.maxChargeLevel}`,
        color: PALETTES.celte.bronze,
        enabled: true,
        selected: GameState.equipped === id,
        action: () => {
          GameState.equipped = id;
          bus.emit(EV.NOTIFY, `${w.name} en main.`);
          bus.emit(EV.INVENTORY);
        }
      };
    });

    const formulas: RingEntry[] = Object.keys(GameState.formulas).map((id) => {
      const f = FORMULAS[id];
      const [a, b] = f.ingredients;
      const lvl = GameState.formulaLevel(id);
      const xp = GameState.formulas[id].xp % 100;
      const qa = GameState.ingredients[a] ?? 0;
      const qb = GameState.ingredients[b] ?? 0;
      return {
        glyph: f.name.slice(0, 2),
        label: `${f.name}  niv. ${lvl} (${xp}/100 xp)`,
        detail: `${INGREDIENTS[a].name} x${qa} + ${INGREDIENTS[b].name} x${qb}. ${f.description}`,
        color: f.element === 'feu' ? PALETTES.celte.ambre : f.element === 'vie' ? 0x9fbf6a : PALETTES.celte.tourbe,
        enabled: GameState.canCast(id),
        action: () => this.actions.cast(id)
      };
    });

    const items: RingEntry[] = Object.keys(GameState.items)
      .filter((id) => (GameState.items[id] ?? 0) > 0)
      .map((id) => {
        const it = ITEMS[id];
        return {
          glyph: it.name.slice(0, 2),
          label: `${it.name} x${GameState.items[id]}`,
          detail: it.description,
          color: it.key ? PALETTES.grece.bronzeDore : PALETTES.celte.ambre,
          enabled: !it.key,
          action: () => this.actions.useItem(id)
        };
      });

    const modes: { id: Behaviour; label: string; detail: string; glyph: string }[] = [
      { id: 'agressif', label: 'Agressif', glyph: 'Ag', detail: 'Argos attaque les bêtes proches du meneur.' },
      { id: 'defensif', label: 'Défensif', glyph: 'Dé', detail: 'Argos reste au pied et ne mord que ce qui approche.' },
      { id: 'pistage', label: 'Pistage', glyph: 'Pi', detail: 'Argos flaire plus loin et ignore les combats.' }
    ];
    const behaviours: RingEntry[] = modes.map((m) => ({
      glyph: m.glyph,
      label: m.label,
      detail: m.detail,
      color: PALETTES.rome.mercure,
      enabled: true,
      selected: GameState.behaviour === m.id,
      action: () => {
        GameState.behaviour = m.id;
        bus.emit(EV.NOTIFY, `Argos : ${m.label}.`);
      }
    }));

    this.rings = [
      { title: 'Armes', entries: weapons },
      { title: 'Alchimie', entries: formulas },
      { title: 'Objets', entries: items },
      { title: 'Comportement', entries: behaviours }
    ];
    this.ringIdx = Phaser.Math.Clamp(this.ringIdx, 0, this.rings.length - 1);
    this.setRing(this.ringIdx);
  }

  private setRing(idx: number): void {
    this.ringIdx = (idx + this.rings.length) % this.rings.length;
    const ring = this.rings[this.ringIdx];
    const cur = ring.entries.findIndex((e) => e.selected);
    this.sel = cur >= 0 ? cur : 0;
    this.shownAngle = this.targetAngle();
    this.icons.forEach((c) => c.destroy());
    this.icons = ring.entries.map((e) => {
      const c = this.scene.add.container(0, 0);
      const box = this.scene.add.rectangle(0, 0, ICON, ICON, CONTOUR).setStrokeStyle(1, e.selected ? 0xedeae4 : PALETTES.celte.bronze);
      const fill = this.scene.add.rectangle(0, 0, ICON - 4, ICON - 4, e.color, e.enabled ? 1 : 0.3);
      const t = this.scene.add
        .text(0, 1, e.glyph, { fontFamily: FONT, fontSize: '8px', color: e.enabled ? '#1a1412' : '#4a4a4a' })
        .setOrigin(0.5);
      c.add([box, fill, t]);
      this.root.add(c);
      return c;
    });
    this.tabs.setText(this.rings.map((r, i) => (i === this.ringIdx ? `[${r.title}]` : r.title)).join('  '));
    this.layout();
  }

  private targetAngle(): number {
    const n = Math.max(1, this.rings[this.ringIdx]?.entries.length ?? 1);
    return -(this.sel / n) * Math.PI * 2;
  }

  private layout(): void {
    const ring = this.rings[this.ringIdx];
    const n = Math.max(1, ring.entries.length);
    const { x, y } = this.anchor;
    this.circle.clear();
    this.circle.lineStyle(1, PALETTES.celte.bronze, 0.8).strokeCircle(x, y, RADIUS);
    this.circle.lineStyle(1, PALETTES.grece.bronzeDore, 0.9).strokeRect(x - ICON / 2 - 3, y - RADIUS - ICON / 2 - 3, ICON + 6, ICON + 6);
    this.icons.forEach((c, i) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2 + this.shownAngle;
      c.setPosition(Math.round(x + Math.cos(a) * RADIUS), Math.round(y + Math.sin(a) * RADIUS));
      c.setScale(i === this.sel ? 1.15 : 1);
    });
    this.title.setPosition(x, y - RADIUS - 24).setText(ring.title.toUpperCase());
    const e = ring.entries[this.sel];
    if (e) {
      this.info.setText(e.label + (e.selected ? '  (actuel)' : ''));
      this.detail.setText(e.detail);
      this.info.setColor(e.enabled ? '#edeae4' : '#7d7f80');
    } else {
      this.info.setText('(vide)').setColor('#7d7f80');
      this.detail.setText(this.ringIdx === 1 ? 'Diviciacos, à Bibracte, enseigne les formules.' : '');
    }
  }

  update(dt: number): void {
    if (!this.active) return;
    const ring = this.rings[this.ringIdx];
    const n = ring.entries.length;
    if (controls.justDown('cancel') || controls.justDown('ring')) {
      this.close();
      return;
    }
    if (controls.justDown('up')) this.setRing(this.ringIdx - 1);
    else if (controls.justDown('down')) this.setRing(this.ringIdx + 1);
    else if (n > 0 && controls.justDown('right')) this.sel = (this.sel + 1) % n;
    else if (n > 0 && controls.justDown('left')) this.sel = (this.sel - 1 + n) % n;
    else if (n > 0 && controls.justDown('confirm')) {
      const e = ring.entries[this.sel];
      if (!e.enabled) {
        bus.emit(EV.NOTIFY, this.ringIdx === 1 ? 'Ingrédients manquants.' : 'Inutilisable ici.');
        return;
      }
      this.close();
      e.action();
      return;
    }
    // Rotation douce vers la cible (chemin le plus court).
    let diff = this.targetAngle() - this.shownAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.shownAngle += diff * Math.min(1, dt * 14);
    this.layout();
  }
}
