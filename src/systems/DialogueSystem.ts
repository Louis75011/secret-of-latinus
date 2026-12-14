/**
 * Dialogues : affichage progressif du texte, portraits 64x64 à bordure de bronze,
 * choix binaires, enchaînements (next) et événements (remise d'objets, drapeaux...).
 * Données : src/data/dialogues.json.
 */
import Phaser from 'phaser';
import { armillary } from '../art/armillary';
import { panel } from '../art/ui';
import { CONTOUR, GAME_H, GAME_W } from '../config';
import { controls } from '../input/Controls';
import { txt, wrap, type PixelText } from '../ui/Text';
import { DIALOGUES, type DialogueEvent, type DialogueLine } from './data';
import { bus, EV, GameState } from './GameState';
import { Settings, VITESSES } from './Settings';

const BOX_H = 84;
const BOX_Y = GAME_H - BOX_H - 6;

export class DialogueSystem {
  active = false;
  private id = '';
  private lines: DialogueLine[] = [];
  private index = 0;
  private shown = 0;
  private full = '';
  private choiceIdx = 0;
  private choosing = false;
  private queue: string[] = [];
  private root: Phaser.GameObjects.Container;
  private portrait: Phaser.GameObjects.Container;
  private portraitFill: Phaser.GameObjects.Rectangle;
  private portraitImg: Phaser.GameObjects.Image;
  private portraitInitial: PixelText;
  private nameText: PixelText;
  private bodyText: PixelText;
  private choiceTexts: PixelText[] = [];
  private choiceCursor: Phaser.GameObjects.Image;
  private arrow: Phaser.GameObjects.Image;
  private mood: Phaser.GameObjects.Container | null = null;

  constructor(private scene: Phaser.Scene, private onOpen: () => void, private onClose: () => void) {
    const s = scene;
    this.root = s.add.container(0, 0).setDepth(5000).setVisible(false);
    const box = panel(s, 6, BOX_Y, GAME_W - 12, BOX_H, 0.94);

    // Portrait 64x64 (PNG fourni ou dessin par code, cadre de bronze ciselé compris).
    this.portrait = s.add.container(14, BOX_Y + 10);
    this.portraitImg = s.add.image(0, 0, 'portrait_leo').setOrigin(0);
    this.portraitFill = s.add.rectangle(0, 0, 64, 64, CONTOUR).setOrigin(0).setVisible(false);
    this.portraitInitial = txt(s, 32, 34, '?', { color: '#1a1412', origin: 0.5 }).setScale(3).setVisible(false);
    this.portrait.add([this.portraitFill, this.portraitImg, this.portraitInitial]);

    this.nameText = txt(s, 0, BOX_Y + 8, '', { color: '#d98a2b' });
    this.bodyText = txt(s, 0, BOX_Y + 22, '', { spacing: 2 });
    this.arrow = s.add.image(GAME_W - 24, BOX_Y + BOX_H - 14, 'fleche_bas').setOrigin(0);
    s.tweens.add({ targets: this.arrow, alpha: 0.2, yoyo: true, repeat: -1, duration: 400 });
    for (let i = 0; i < 2; i++) this.choiceTexts.push(txt(s, 0, 0, '', { color: '#9ea8ad' }));
    this.choiceCursor = s.add.image(0, 0, 'curseur').setOrigin(0, 0.5).setVisible(false);
    this.root.add([...box, this.portrait, this.nameText, this.bodyText, this.arrow, ...this.choiceTexts, this.choiceCursor]);
  }

  /** Lance un dialogue par son identifiant (mis en file si un autre est en cours). */
  start(id: string): void {
    if (!DIALOGUES.dialogues[id]) {
      console.warn(`Dialogue inconnu : ${id}`);
      return;
    }
    if (this.active) {
      this.queue.push(id);
      return;
    }
    this.active = true;
    controls.consume('confirm');
    this.onOpen();
    this.load(id);
    this.root.setVisible(true);
  }

  private load(id: string): void {
    const d = DIALOGUES.dialogues[id];
    this.id = id;
    this.lines = d.lines;
    this.index = 0;
    this.setMood(d.mood);
    this.showLine();
  }

  private setMood(mood?: string): void {
    if (mood === 'atelier' && !this.mood) {
      // Scène 0 : atelier contemporain, palette désaturée, éclairage de lampe, sphère armillaire.
      const s = this.scene;
      const bg = s.add.rectangle(0, 0, GAME_W, GAME_H, 0x2a2420).setOrigin(0);
      const glow = s.add.image(GAME_W / 2, 108, 'lueur').setScale(4).setAlpha(0.14).setTint(0xd8cbb8);
      const table = s.add.rectangle(GAME_W / 2, 150, 260, 14, 0x4a3f36).setOrigin(0.5, 0);
      const edge = s.add.rectangle(GAME_W / 2, 164, 260, 2, CONTOUR).setOrigin(0.5, 0);
      const cx = GAME_W / 2;
      const sphere = armillary(s, cx, 108, 1);
      const dog = s.add.image(cx + 70, 152, 'dog').setOrigin(0.5, 1);
      const hero = s.add.image(cx - 60, 154, 'hero').setOrigin(0.5, 1);
      this.mood = s.add.container(0, 0, [bg, glow, table, edge, sphere, hero, dog]).setDepth(4900);
    } else if (mood !== 'atelier' && this.mood) {
      this.mood.each((o: Phaser.GameObjects.GameObject) => this.scene.tweens.killTweensOf(o));
      this.mood.destroy();
      this.mood = null;
    }
  }

  private showLine(): void {
    const line = this.lines[this.index];
    const sp = DIALOGUES.speakers[line.speaker] ?? { name: line.speaker, color: '#edeae4' };
    const hasPortrait = !!sp.portrait;
    this.portrait.setVisible(hasPortrait);
    if (hasPortrait) {
      // Image de la voix si elle existe ; sinon pastille de couleur et initiale.
      const key = `portrait_${line.speaker}`;
      const known = this.scene.textures.exists(key);
      this.portraitImg.setVisible(known);
      if (known) this.portraitImg.setTexture(key);
      this.portraitFill.setVisible(!known).setFillStyle(Phaser.Display.Color.HexStringToColor(sp.portrait!).color);
      this.portraitInitial.setVisible(!known).setText(sp.name.charAt(0));
    }
    const x = hasPortrait ? 90 : 20;
    this.nameText.setPosition(x, BOX_Y + 8).setText(sp.name).setColor(sp.color);
    this.bodyText.setPosition(x, sp.name ? BOX_Y + 22 : BOX_Y + 12);
    // Césure calculée une fois pour toutes : le texte progressif ne saute plus d'une ligne à l'autre.
    this.full = wrap(line.text, GAME_W - x - 22);
    this.shown = 0;
    this.bodyText.setText('');
    this.choosing = false;
    this.choiceTexts.forEach((t) => t.setVisible(false));
    this.choiceCursor.setVisible(false);
    this.arrow.setVisible(false);
    line.events?.forEach((e) => this.runEvent(e));
  }

  private runEvent(e: DialogueEvent): void {
    switch (e.type) {
      case 'give_item':
        GameState.addItem(e.item, e.qty ?? 1);
        break;
      case 'give_ingredient':
        GameState.addIngredient(e.id, e.qty ?? 1);
        break;
      case 'give_weapon':
        GameState.addWeapon(e.id, e.equip);
        break;
      case 'learn_formula':
        GameState.learnFormula(e.id);
        break;
      case 'set_flag':
        GameState.setFlag(e.flag);
        break;
      case 'notify':
        bus.emit(EV.NOTIFY, e.text);
        break;
      case 'flash':
        bus.emit(EV.FLASH);
        break;
    }
  }

  update(dt: number): void {
    if (!this.active) return;
    if (this.shown < this.full.length) {
      this.shown = Math.min(this.full.length, this.shown + VITESSES[Settings.vitesseTexte].cps * dt);
      this.bodyText.setText(this.full.slice(0, Math.floor(this.shown)));
      if (controls.justDown('confirm')) {
        this.shown = this.full.length;
        this.bodyText.setText(this.full);
      }
      if (this.shown >= this.full.length) this.onTyped();
      return;
    }
    if (this.choosing) {
      const opts = this.lines[this.index].choice!.options;
      if (controls.justDown('up') || controls.justDown('down')) {
        this.choiceIdx = (this.choiceIdx + 1) % opts.length;
        this.renderChoices();
      }
      if (controls.justDown('confirm')) {
        const opt = opts[this.choiceIdx];
        opt.events?.forEach((e) => this.runEvent(e));
        if (opt.next) {
          this.load(opt.next);
          return;
        }
        this.advance();
      }
      return;
    }
    if (controls.justDown('confirm') || controls.justDown('cancel')) this.advance();
  }

  private onTyped(): void {
    const line = this.lines[this.index];
    if (line.choice) {
      this.choosing = true;
      this.choiceIdx = 0;
      this.renderChoices();
    } else {
      this.arrow.setVisible(true);
    }
  }

  private renderChoices(): void {
    const opts = this.lines[this.index].choice!.options;
    const x = this.bodyText.x + 18;
    const y0 = Math.min(this.bodyText.y + this.bodyText.height + 6, BOX_Y + BOX_H - 6 - opts.length * 12);
    opts.forEach((o, i) => {
      const t = this.choiceTexts[i];
      t.setVisible(true)
        .setPosition(x, y0 + i * 12)
        .setText(o.label)
        .setColor(i === this.choiceIdx ? '#d98a2b' : '#9ea8ad');
    });
    this.choiceCursor.setVisible(true).setPosition(this.bodyText.x + 6, y0 + this.choiceIdx * 12 + 4);
  }

  private advance(): void {
    const line = this.lines[this.index];
    if (line.next) {
      this.load(line.next);
      return;
    }
    this.index++;
    if (this.index < this.lines.length) {
      this.showLine();
      return;
    }
    this.finish();
  }

  private finish(): void {
    const id = this.id;
    this.setMood(undefined);
    const next = this.queue.shift();
    if (next) {
      bus.emit(EV.DIALOGUE_END, id);
      this.load(next);
      return;
    }
    this.active = false;
    this.root.setVisible(false);
    this.onClose();
    controls.consume('confirm');
    controls.consume('attack');
    bus.emit(EV.DIALOGUE_END, id);
  }
}
