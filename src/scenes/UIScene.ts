/**
 * Interface au-dessus du monde : HUD (PV, jauges, charge, flair), notifications,
 * dialogues, menu en anneau et pause provisoire.
 * Toute fenêtre ouverte met WorldScene en pause.
 */
import Phaser from 'phaser';
import { panel } from '../art/ui';
import { CONTOUR, GAME_H, GAME_W, PALETTES } from '../config';
import { txt, type PixelText } from '../ui/Text';
import { controls, duo } from '../input/Controls';
import { DialogueSystem } from '../systems/DialogueSystem';
import { bus, EV, GameState } from '../systems/GameState';
import { WEAPONS } from '../systems/data';
import { RingMenu } from '../ui/RingMenu';
import { Salle } from '../systems/Salle';
import { Musique } from '../audio/Musique';
import type { Character } from '../entities/Character';
import type { WorldScene } from './WorldScene';

interface Gauge {
  frame: Phaser.GameObjects.NineSlice;
  name: PixelText;
  hp: Phaser.GameObjects.Rectangle;
  hpText: PixelText;
  st: Phaser.GameObjects.Rectangle;
  stText: PixelText;
  pips: Phaser.GameObjects.Rectangle[];
}

export class UIScene extends Phaser.Scene {
  private dialogue!: DialogueSystem;
  private ring!: RingMenu;
  private hud!: Phaser.GameObjects.Container;
  private gauges: Gauge[] = [];
  private weaponText!: PixelText;
  private scentIcon!: Phaser.GameObjects.Container;
  private notes: Phaser.GameObjects.Container[] = [];
  private overlays = 0;
  private salleOuverte = false;

  constructor() {
    super('UIScene');
  }

  private get world(): WorldScene {
    return this.scene.get('WorldScene') as WorldScene;
  }

  create(): void {
    this.overlays = 0;
    this.salleOuverte = false;
    this.notes = [];
    this.buildHud();

    this.dialogue = new DialogueSystem(this, () => this.openOverlay(), () => this.closeOverlay());
    this.ring = new RingMenu(
      this,
      {
        cast: (id) => this.world.castFormula(id),
        useItem: (id) => this.world.useItem(id)
      },
      () => this.closeOverlay()
    );

    const on = (ev: string, fn: (...a: never[]) => void) => {
      bus.on(ev, fn, this);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => bus.off(ev, fn, this));
    };
    on(EV.DIALOGUE, (id: string) => {
      this.dialogue.start(id);
      Musique.baisserPourDialogue(this.dialogue.active);
    });
    on(EV.NOTIFY, (text: string) => this.notify(text));
    on(EV.CONTROL, (name: string) => this.notify(`Vous dirigez ${name}.`));
    on(EV.DIALOGUE_END, (id: string) => {
      Musique.baisserPourDialogue(this.dialogue.active);
      // Premier réveil : quelques bulles d aide, une seule fois par appareil.
      if (id === 'scene1_reveil') this.time.delayedCall(400, () => void Salle.firstGuide('main'));
    });
    on(EV.FLASH, () => {
      this.cameras.main.flash(500, 255, 255, 255);
      this.world.cameras.main.flash(700, 255, 255, 255);
    });
  }

  // ---------------------------------------------------------------- Fenêtres

  private openOverlay(): void {
    this.overlays++;
    if (this.scene.isActive('WorldScene')) this.scene.pause('WorldScene');
    this.hud.setVisible(false);
  }

  private closeOverlay(): void {
    this.overlays = Math.max(0, this.overlays - 1);
    if (this.overlays === 0) {
      if (this.scene.isPaused('WorldScene')) this.scene.resume('WorldScene');
      this.hud.setVisible(true);
    }
  }

  // ---------------------------------------------------------------- HUD

  private buildHud(): void {
    this.hud = this.add.container(0, 0).setDepth(4000);
    const mk = (x: number, label: string, med: string): Gauge => {
      const y = GAME_H - 44;
      const [fill, frame] = panel(this, x, y, 150, 38, 0.88) as [Phaser.GameObjects.Rectangle, Phaser.GameObjects.NineSlice];
      const face = this.add.image(x + 9, y + 11, med).setOrigin(0);
      const name = txt(this, x + 30, y + 9, label, { color: '#d98a2b' });
      const heart = this.add.image(x + 90, y + 9, 'ic_coeur').setOrigin(0);
      const hpText = txt(this, x + 144, y + 9, '', { align: 'right', origin: [1, 0] });
      const hpBg = this.add.rectangle(x + 30, y + 20, 112, 4, 0x3a1a1a).setOrigin(0);
      const hp = this.add.rectangle(x + 30, y + 20, 112, 4, 0xa84a32).setOrigin(0);
      const stBg = this.add.rectangle(x + 30, y + 27, 84, 3, 0x262329).setOrigin(0);
      const st = this.add.rectangle(x + 30, y + 27, 84, 3, PALETTES.grece.bronzeDore).setOrigin(0);
      const stText = txt(this, x + 144, y + 25, '', { color: '#e0a938', align: 'right', origin: [1, 0] }).setVisible(false);
      const pips = [0, 1, 2, 3].map((i) => this.add.rectangle(x + 9 + i * 10, y - 6, 8, 4, PALETTES.celte.ambre).setOrigin(0).setVisible(false));
      this.hud.add([fill, frame, face, name, heart, hpText, hpBg, hp, stBg, st, stText, ...pips]);
      return { frame, name, hp, hpText, st, stText, pips };
    };
    this.gauges = [mk(6, 'LÉO', 'med_leo'), mk(160, 'ARGOS', 'med_argos')];

    this.weaponText = txt(this, GAME_W - 6, 6, '', { align: 'right', origin: [1, 0], outline: true });

    // Icône de flair (odorat d'Argos).
    const nose = this.add.image(0, 0, 'ic_flair').setOrigin(0, 0.5);
    const lbl = txt(this, 17, -4, 'FLAIR', { color: '#d98a2b', outline: true });
    this.scentIcon = this.add.container(GAME_W - 66, GAME_H - 18, [nose, lbl]).setAlpha(0.25);
    this.tweens.add({ targets: nose, alpha: 0.5, yoyo: true, repeat: -1, duration: 350 });

    this.hud.add([this.weaponText, this.scentIcon]);
  }

  private refreshHud(): void {
    const w = this.world;
    if (!w?.hero) return;
    const chars: Character[] = [w.hero, w.dog];
    chars.forEach((c, i) => {
      const g = this.gauges[i];
      g.hp.width = 112 * (c.hp / c.maxHp);
      g.hpText.setText(c.ko ? 'K.O.' : `${c.hp}/${c.maxHp}`);
      g.st.width = 84 * (c.stamina / 100);
      g.stText.setText(`${Math.floor(c.stamina)}%`).setColor(c.stamina >= 100 ? '#e0a938' : '#9ea8ad');
      g.frame.setTint(c.controlled ? 0xffffff : 0x8a8a8a);
      g.name.setColor(c.controlled ? '#e0a938' : '#7a6a4f');
    });
    const lvl = w.hero.chargeLevel;
    this.gauges[0].pips.forEach((p, i) => p.setVisible(i < w.hero.maxCharge && w.hero.attackState === 'holding').setFillStyle(i < lvl ? PALETTES.celte.ambre : 0x4a3728));
    const weapon = WEAPONS[GameState.equipped];
    const modes = { agressif: 'Agressif', defensif: 'Défensif', pistage: 'Pistage' };
    this.weaponText.setText(`${weapon ? weapon.name : 'Mains nues'}\nArgos : ${duo.actif ? 'Joueur 2' : modes[GameState.behaviour]}`);
    this.scentIcon.setAlpha(w.dog.smelling ? 1 : 0.25);
  }

  // ---------------------------------------------------------------- Notifications

  notify(text: string): void {
    const label = txt(this, 0, 3, text, { wrap: 296, align: 'center', origin: [0.5, 0] });
    const w = Math.max(label.width, 8) + 8;
    const h = label.height + 6;
    const back = this.add.rectangle(0, 0, w, h, CONTOUR, 0.85).setOrigin(0.5, 0);
    const t = this.add.container(GAME_W / 2, 34, [back, label]).setDepth(7000).setSize(w, h);
    this.notes.push(t);
    this.layoutNotes();
    this.tweens.add({
      targets: t,
      alpha: 0,
      delay: 2600,
      duration: 500,
      onComplete: () => {
        this.notes = this.notes.filter((n) => n !== t);
        t.destroy();
        this.layoutNotes();
      }
    });
  }

  private layoutNotes(): void {
    let y = 34;
    this.notes.slice(-3).forEach((n) => {
      n.setY(y);
      y += n.height + 2;
    });
    this.notes.slice(0, -3).forEach((n) => n.setVisible(false));
  }

  // ---------------------------------------------------------------- Pause commune (socle.js)

  /** Menu commun de la salle de jeux ouvert : le monde et l interface se figent. */
  pauseSalle(): void {
    if (this.salleOuverte) return;
    this.salleOuverte = true;
    Musique.etoufferPourPause(true);
    this.openOverlay();
  }

  reprendreSalle(): void {
    if (!this.salleOuverte) return;
    this.salleOuverte = false;
    Musique.etoufferPourPause(false);
    controls.consume('attack');
    controls.consume('confirm');
    controls.consume('cancel');
    this.closeOverlay();
  }

  /** Échap et Start ouvrent la pause, sauf pendant un dialogue ou l anneau (qui ont leur propre retour). */
  peutPause(): boolean {
    return !!this.dialogue && !this.dialogue.active && !this.ring.active && !this.salleOuverte;
  }

  // ---------------------------------------------------------------- Boucle

  update(_t: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.05);
    if (this.salleOuverte) return;
    if (this.dialogue.active) {
      this.dialogue.update(dt);
      return;
    }
    if (this.ring.active) {
      this.ring.update(dt);
      return;
    }
    const w = this.world;
    if (!w?.hero) return;
    this.refreshHud();
    if (controls.justDown('ring') && GameState.has('reveil')) {
      const cam = w.cameras.main;
      const c = w.active;
      this.openOverlay();
      this.ring.open(c.x - cam.worldView.x, c.y - 14 - cam.worldView.y);
    }
  }
}
