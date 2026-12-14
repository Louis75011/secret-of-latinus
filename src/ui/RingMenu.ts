/**
 * Menu en anneau (façon Secret of Evermore / Secret of Mana).
 * Entrée (ou Y) : met le monde en pause et affiche un cercle d'icônes autour du personnage actif.
 * Gauche / droite : tourner l'anneau. Haut / bas : changer de sous-anneau.
 * Valider : Espace, E ou A. Fermer : Échap, Retour arrière, Entrée ou B.
 *
 * Sous-anneaux : Armes, Alchimie, Objets/Soins, Comportement du compagnon.
 */
import Phaser from 'phaser';
import { CONTOUR, GAME_H, GAME_W, PALETTES } from '../config';
import { iconFor, panel } from '../art/ui';
import { controls } from '../input/Controls';
import { txt, type PixelText } from './Text';
import { FORMULAS, INGREDIENTS, ITEMS, WEAPONS } from '../systems/data';
import { bus, EV, GameState, type Behaviour } from '../systems/GameState';

export interface RingEntry {
  icon: string;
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
  private halo: Phaser.GameObjects.Image;
  private icons: Phaser.GameObjects.Container[] = [];
  private title: PixelText;
  private info: PixelText;
  private detail: PixelText;
  private tabs: PixelText;

  constructor(private scene: Phaser.Scene, private actions: RingActions, private onClose: () => void) {
    const s = scene;
    this.root = s.add.container(0, 0).setDepth(6000).setVisible(false);
    this.dim = s.add.rectangle(0, 0, GAME_W, GAME_H, CONTOUR, 0.45).setOrigin(0);
    this.circle = s.add.graphics();
    this.title = txt(s, 0, 0, '', { color: '#d98a2b', origin: 0.5, outline: true });
    this.tabs = txt(s, GAME_W / 2, 8, '', { color: '#9ea8ad', origin: [0.5, 0] });
    this.halo = s.add.image(0, 0, 'halo').setAlpha(0.9);
    s.tweens.add({ targets: this.halo, angle: 360, duration: 6000, repeat: -1 });
    const box = panel(s, 6, GAME_H - 44, GAME_W - 12, 38, 0.94);
    this.info = txt(s, 16, GAME_H - 37, '');
    this.detail = txt(s, 16, GAME_H - 25, '', { color: '#9ea8ad', wrap: GAME_W - 34 });
    this.root.add([this.dim, this.circle, this.halo, this.tabs, this.title, ...box, this.info, this.detail]);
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
        icon: iconFor(id),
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
        icon: iconFor(id),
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
          icon: iconFor(id),
          label: `${it.name} x${GameState.items[id]}`,
          detail: it.description,
          color: it.key ? PALETTES.grece.bronzeDore : PALETTES.celte.ambre,
          enabled: !it.key,
          action: () => this.actions.useItem(id)
        };
      });

    const modes: { id: Behaviour; label: string; detail: string }[] = [
      { id: 'agressif', label: 'Agressif', detail: 'Argos attaque les bêtes proches du meneur.' },
      { id: 'defensif', label: 'Défensif', detail: 'Argos reste au pied et ne mord que ce qui approche.' },
      { id: 'pistage', label: 'Pistage', detail: 'Argos flaire plus loin et ignore les combats.' }
    ];
    const behaviours: RingEntry[] = modes.map((m) => ({
      icon: iconFor(m.id),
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
      const back = this.scene.add.image(0, 0, 'socle');
      const pic = this.scene.add.image(0, 0, e.icon).setAlpha(e.enabled ? 1 : 0.3);
      const mark = this.scene.add.rectangle(0, ICON / 2 + 3, 6, 2, 0xedeae4).setVisible(!!e.selected);
      c.add([back, pic, mark]);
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
        this.icons.forEach((c, i) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2 + this.shownAngle;
      c.setPosition(Math.round(x + Math.cos(a) * RADIUS), Math.round(y + Math.sin(a) * RADIUS));
      c.setScale(1).setDepth(i === this.sel ? 2 : 1);
      if (i === this.sel) this.halo.setPosition(c.x, c.y);
    });
    this.halo.setVisible(this.icons.length > 0);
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
