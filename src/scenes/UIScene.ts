/**
 * Interface au-dessus du monde : HUD (PV, jauges, charge, flair), notifications,
 * dialogues, menu en anneau et pause provisoire.
 * Toute fenêtre ouverte met WorldScene en pause.
 */
import Phaser from 'phaser';
import { CONTOUR, FONT, GAME_H, GAME_W, PALETTES, PORTAIL_URL } from '../config';
import { controls } from '../input/Controls';
import { DialogueSystem } from '../systems/DialogueSystem';
import { bus, EV, GameState } from '../systems/GameState';
import { WEAPONS } from '../systems/data';
import { RingMenu } from '../ui/RingMenu';
import type { Character } from '../entities/Character';
import type { WorldScene } from './WorldScene';

interface Gauge {
  frame: Phaser.GameObjects.Rectangle;
  name: Phaser.GameObjects.Text;
  hp: Phaser.GameObjects.Rectangle;
  hpText: Phaser.GameObjects.Text;
  st: Phaser.GameObjects.Rectangle;
  stText: Phaser.GameObjects.Text;
  pips: Phaser.GameObjects.Rectangle[];
}

const PAUSE_OPTIONS = ['Reprendre', 'Commandes', 'Recommencer', 'Salle de jeux'] as const;

export class UIScene extends Phaser.Scene {
  private dialogue!: DialogueSystem;
  private ring!: RingMenu;
  private hud!: Phaser.GameObjects.Container;
  private gauges: Gauge[] = [];
  private weaponText!: Phaser.GameObjects.Text;
  private scentIcon!: Phaser.GameObjects.Container;
  private notes: Phaser.GameObjects.Text[] = [];
  private pause!: Phaser.GameObjects.Container;
  private pauseTexts: Phaser.GameObjects.Text[] = [];
  private pauseHelp!: Phaser.GameObjects.Text;
  private pauseIdx = 0;
  private paused = false;
  private confirmQuit = false;
  private overlays = 0;

  constructor() {
    super('UIScene');
  }

  private get world(): WorldScene {
    return this.scene.get('WorldScene') as WorldScene;
  }

  create(): void {
    this.overlays = 0;
    this.notes = [];
    this.buildHud();
    this.buildPause();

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
    on(EV.DIALOGUE, (id: string) => this.dialogue.start(id));
    on(EV.NOTIFY, (text: string) => this.notify(text));
    on(EV.CONTROL, (name: string) => this.notify(`Vous dirigez ${name}.`));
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
    const mk = (x: number, label: string): Gauge => {
      const y = GAME_H - 30;
      const frame = this.add.rectangle(x, y, 150, 26, CONTOUR, 0.85).setOrigin(0).setStrokeStyle(1, PALETTES.celte.bronze);
      const name = this.add.text(x + 4, y + 4, label, { fontFamily: FONT, fontSize: '8px', color: '#d98a2b' });
      const hpText = this.add.text(x + 52, y + 4, '', { fontFamily: FONT, fontSize: '8px', color: '#edeae4' });
      const hpBg = this.add.rectangle(x + 96, y + 5, 50, 6, 0x3a1a1a).setOrigin(0);
      const hp = this.add.rectangle(x + 96, y + 5, 50, 6, 0xa84a32).setOrigin(0);
      const stBg = this.add.rectangle(x + 4, y + 16, 104, 6, 0x262329).setOrigin(0);
      const st = this.add.rectangle(x + 4, y + 16, 104, 6, PALETTES.grece.bronzeDore).setOrigin(0);
      const stText = this.add.text(x + 112, y + 15, '', { fontFamily: FONT, fontSize: '8px', color: '#e0a938' });
      const pips = [0, 1, 2, 3].map((i) => this.add.rectangle(x + 4 + i * 10, y - 6, 8, 4, PALETTES.celte.ambre).setOrigin(0).setVisible(false));
      this.hud.add([frame, name, hpText, hpBg, hp, stBg, st, stText, ...pips]);
      return { frame, name, hp, hpText, st, stText, pips };
    };
    this.gauges = [mk(6, 'LÉO'), mk(160, 'ARGOS')];

    this.weaponText = this.add
      .text(GAME_W - 6, 6, '', { fontFamily: FONT, fontSize: '8px', color: '#edeae4', align: 'right' })
      .setOrigin(1, 0)
      .setStroke('#1a1412', 3);

    // Icône de flair (odorat d'Argos).
    const nose = this.add.circle(0, 0, 7, CONTOUR).setStrokeStyle(1, PALETTES.celte.ambre);
    const dot = this.add.circle(0, 0, 3, PALETTES.celte.ambre);
    const lbl = this.add.text(11, -4, 'FLAIR', { fontFamily: FONT, fontSize: '8px', color: '#d98a2b' }).setStroke('#1a1412', 3);
    this.scentIcon = this.add.container(GAME_W - 58, GAME_H - 18, [nose, dot, lbl]).setAlpha(0.25);
    this.tweens.add({ targets: dot, scale: 1.6, yoyo: true, repeat: -1, duration: 350 });

    this.hud.add([this.weaponText, this.scentIcon]);
  }

  private refreshHud(): void {
    const w = this.world;
    if (!w?.hero) return;
    const chars: Character[] = [w.hero, w.dog];
    chars.forEach((c, i) => {
      const g = this.gauges[i];
      g.hp.width = 50 * (c.hp / c.maxHp);
      g.hpText.setText(c.ko ? 'K.O.' : `${c.hp}/${c.maxHp}`);
      g.st.width = 104 * (c.stamina / 100);
      g.stText.setText(`${Math.floor(c.stamina)}%`).setColor(c.stamina >= 100 ? '#e0a938' : '#9ea8ad');
      g.frame.setStrokeStyle(c.controlled ? 2 : 1, c.controlled ? PALETTES.grece.bronzeDore : PALETTES.celte.bronze);
      g.name.setColor(c.controlled ? '#e0a938' : '#7a6a4f');
    });
    const lvl = w.hero.chargeLevel;
    this.gauges[0].pips.forEach((p, i) => p.setVisible(i < w.hero.maxCharge && w.hero.attackState === 'holding').setFillStyle(i < lvl ? PALETTES.celte.ambre : 0x4a3728));
    const weapon = WEAPONS[GameState.equipped];
    const modes = { agressif: 'Agressif', defensif: 'Défensif', pistage: 'Pistage' };
    this.weaponText.setText(`${weapon ? weapon.name : 'Mains nues'}\nArgos : ${modes[GameState.behaviour]}`);
    this.scentIcon.setAlpha(w.dog.smelling ? 1 : 0.25);
  }

  // ---------------------------------------------------------------- Notifications

  notify(text: string): void {
    const t = this.add
      .text(GAME_W / 2, 34, text, {
        fontFamily: FONT,
        fontSize: '8px',
        color: '#edeae4',
        backgroundColor: '#1a1412cc',
        padding: { x: 4, y: 3 },
        wordWrap: { width: 300 },
        align: 'center'
      })
      .setOrigin(0.5, 0)
      .setDepth(7000);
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

  // ---------------------------------------------------------------- Pause (provisoire, en attendant socle.js)

  private buildPause(): void {
    const bg = this.add.rectangle(0, 0, GAME_W, GAME_H, CONTOUR, 0.8).setOrigin(0);
    const box = this.add.rectangle(GAME_W / 2, GAME_H / 2, 220, 150, CONTOUR).setStrokeStyle(2, PALETTES.celte.bronze);
    const title = this.add.text(GAME_W / 2, GAME_H / 2 - 62, 'PAUSE', { fontFamily: FONT, fontSize: '8px', color: '#d98a2b' }).setOrigin(0.5);
    this.pauseTexts = PAUSE_OPTIONS.map((_, i) =>
      this.add.text(GAME_W / 2 - 80, GAME_H / 2 - 40 + i * 14, '', { fontFamily: FONT, fontSize: '8px', color: '#edeae4' })
    );
    this.pauseHelp = this.add.text(GAME_W / 2 - 100, GAME_H / 2 + 18, '', {
      fontFamily: FONT,
      fontSize: '8px',
      color: '#9ea8ad',
      lineSpacing: 2,
      wordWrap: { width: 200 }
    });
    this.pause = this.add.container(0, 0, [bg, box, title, ...this.pauseTexts, this.pauseHelp]).setDepth(8000).setVisible(false);
  }

  private openPause(): void {
    this.paused = true;
    this.pauseIdx = 0;
    this.confirmQuit = false;
    this.pauseHelp.setText('');
    this.renderPause();
    this.pause.setVisible(true);
    this.openOverlay();
    controls.consume('confirm');
  }

  private closePause(): void {
    this.paused = false;
    this.pause.setVisible(false);
    controls.consume('attack');
    controls.consume('confirm');
    this.closeOverlay();
  }

  private renderPause(): void {
    this.pauseTexts.forEach((t, i) => {
      const label = PAUSE_OPTIONS[i] === 'Salle de jeux' && this.confirmQuit ? 'Quitter ? Valider' : PAUSE_OPTIONS[i];
      t.setText(`${i === this.pauseIdx ? '▶ ' : '  '}${label}`).setColor(i === this.pauseIdx ? '#d98a2b' : '#edeae4');
    });
  }

  private updatePause(): void {
    if (controls.justDown('pause') || controls.justDown('cancel')) {
      this.closePause();
      return;
    }
    if (controls.justDown('down')) this.pauseIdx = (this.pauseIdx + 1) % PAUSE_OPTIONS.length;
    if (controls.justDown('up')) this.pauseIdx = (this.pauseIdx - 1 + PAUSE_OPTIONS.length) % PAUSE_OPTIONS.length;
    if (controls.justDown('down') || controls.justDown('up')) this.confirmQuit = false;
    if (controls.justDown('confirm')) {
      const opt = PAUSE_OPTIONS[this.pauseIdx];
      if (opt === 'Reprendre') this.closePause();
      else if (opt === 'Commandes') {
        this.pauseHelp.setText(
          'ZQSD/flèches : bouger\nEspace : frapper (maintenir : charger)\nE : parler, creuser\nTab : Léo/Argos\nEntrée : anneau  F : plein écran'
        );
      } else if (opt === 'Recommencer') {
        this.paused = false;
        this.pause.setVisible(false);
        this.scene.stop('WorldScene');
        this.scene.restart();
        this.scene.launch('WorldScene');
        return;
      } else if (opt === 'Salle de jeux') {
        if (this.confirmQuit) window.location.href = PORTAIL_URL;
        this.confirmQuit = true;
      }
    }
    this.renderPause();
  }

  // ---------------------------------------------------------------- Boucle

  update(_t: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.05);
    if (this.paused) {
      this.updatePause();
      return;
    }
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
    if (controls.justDown('pause')) {
      this.openPause();
      return;
    }
    if (controls.justDown('ring') && GameState.has('reveil')) {
      const cam = w.cameras.main;
      const c = w.active;
      this.openOverlay();
      this.ring.open(c.x - cam.worldView.x, c.y - 14 - cam.worldView.y);
    }
  }
}
