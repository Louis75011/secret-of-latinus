/**
 * Monde de jeu (prototype géométrique de l'acte I) :
 * Marais des Carnutes à l'ouest, oppidum de Bibracte-des-Brumes à l'est.
 * Les cartes Tiled (act1_marsh.json, act1_village.json) remplaceront ce tracé à l'étape 3.
 */
import Phaser from 'phaser';
import { Hero } from '../entities/Hero';
import { Companion } from '../entities/Companion';
import { Boar } from '../entities/Boar';
import type { Character, Point } from '../entities/Character';
import type { ScentNode, WorldApi } from '../entities/types';
import { argosSansCommande, controls, duo } from '../input/Controls';
import { bus, EV, GameState } from '../systems/GameState';
import { DIALOGUES, FORMULAS, INGREDIENTS, ITEMS } from '../systems/data';
import { PALETTES, GAME_H, GAME_W } from '../config';
import { buildGround, WORLD_H, WORLD_W } from '../art/tiles';
import { Settings } from '../systems/Settings';
import { Salle } from '../systems/Salle';
import { Musique } from '../audio/Musique';
import type { ThemeId } from '../audio/synth';
import { JALONS, Save, type Sauvegarde } from '../systems/Save';
import { txt, type PixelText } from '../ui/Text';

const C = PALETTES.celte;
export { WORLD_H, WORLD_W };
const START: Point = { x: 120, y: 300 };

/** Mares (zones d'eau infranchissables) et chemins de terre : géométrie du prototype. */
const PONDS = [
  { x: 250, y: 330, w: 110, h: 50 },
  { x: 420, y: 360, w: 120, h: 56 }
];
const PATHS = [
  { x: 100, y: 286, w: 680, h: 22 },
  { x: 780, y: 270, w: 200, h: 22 }
];
const VILLAGE = { x: 760, y: 60, w: 420, h: 420 };
/** À deux : écart maximal entre Léo et Argos, pour que les deux restent à l'écran. */
const LAISSE = { x: 420, y: 190 };
/** À deux : un joueur à terre se relève seul après ce délai (secondes). */
const RELEVE = 8;

type Mur = 'haie' | 'pal' | 'palb' | 'porte' | 'fer';

interface Npc {
  id: string;
  sprite: Phaser.GameObjects.Image;
  hint: PixelText;
}

interface Trigger {
  rect: Phaser.Geom.Rectangle;
  dialogue: string;
  flag: string;
  requires?: string;
}

export class WorldScene extends Phaser.Scene implements WorldApi {
  hero!: Hero;
  dog!: Companion;
  boars: Boar[] = [];
  nodes: ScentNode[] = [];
  npcs: Npc[] = [];
  walls!: Phaser.Physics.Arcade.StaticGroup;
  /** Obstacles franchissables par Argos seulement (trous de haie). */
  holes!: Phaser.Physics.Arcade.StaticGroup;
  private gate: Phaser.GameObjects.TileSprite | null = null;
  private plate!: Phaser.GameObjects.Image;
  private jar!: Phaser.GameObjects.Image;
  private shadows: { shadow: Phaser.GameObjects.Image; owner: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image; dy: number }[] = [];
  private water: Phaser.GameObjects.TileSprite[] = [];
  private mist!: Phaser.GameObjects.TileSprite;
  private waterT = 0;
  private triggers: Trigger[] = [];
  private embers!: Phaser.Physics.Arcade.Group;
  private koTimer = 0;
  private releve = 0;
  private duoApplique = false;
  /** Point suivi par la caméra à deux. */
  private milieu = { x: 0, y: 0 };
  private nodeSeq = 0;
  private continuer = false;
  /** Tous les sangliers de la carte, dans l'ordre de création (la liste `boars` perd les vaincus). */
  private betes: Boar[] = [];
  private jalons = new Set<string>();
  /** Vrai de l'ouverture (atelier) jusqu'à la fin du réveil : thème « atelier ». */
  private ouverture = false;
  private horlogeMusique = 0;
  private dernierCombat = -99;

  constructor() {
    super('WorldScene');
  }

  init(data?: { continuer?: boolean }): void {
    this.continuer = !!data?.continuer;
  }

  get active(): Character {
    return this.hero.controlled ? this.hero : this.dog;
  }

  get other(): Character {
    return this.hero.controlled ? this.dog : this.hero;
  }

  create(): void {
    const sauvegarde = this.continuer ? Save.lire() : null;
    if (sauvegarde) Save.appliquer(sauvegarde);
    else GameState.reset();
    this.nodeSeq = 0;
    this.jalons = new Set(JALONS.filter((j) => GameState.has(j)));
    this.boars = [];
    this.nodes = [];
    this.npcs = [];
    this.triggers = [];
    this.shadows = [];
    this.water = [];

    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.walls = this.physics.add.staticGroup();
    this.holes = this.physics.add.staticGroup();
    this.embers = this.physics.add.group({ allowGravity: false });

    this.buildGround();
    this.buildMarsh();
    this.buildSecret();
    this.buildBibracte();

    this.hero = new Hero(this, START.x, START.y, this);
    this.dog = new Companion(this, START.x - 30, START.y + 8, this);
    this.hero.controlled = true;

    this.betes = [new Boar(this, 340, 270), new Boar(this, 430, 210)];
    this.boars.push(...this.betes);
    this.addShadow(this.hero, 1, 1);
    this.addShadow(this.dog, 1, 1);
    this.boars.forEach((b) => this.addShadow(b, 1, 1));
    this.buildAmbiance();

    const chars = [this.hero, this.dog];
    this.physics.add.collider(chars, this.walls);
    this.physics.add.collider(this.hero, this.holes);
    this.physics.add.collider(this.boars, this.walls);
    this.physics.add.collider(this.boars, this.holes);
    // Phaser peut inverser l'ordre des objets dans les rappels : on les identifie par leur classe.
    const pair = <A, B>(x: unknown, y: unknown, isA: (o: unknown) => boolean): [A, B] =>
      (isA(x) ? [x, y] : [y, x]) as [A, B];
    const isBoar = (o: unknown) => o instanceof Boar;
    this.physics.add.overlap(chars, this.boars, (x, y) => {
      const [boar, c] = pair<Boar, Character>(x, y, isBoar);
      // Difficulté (menu commun) : dégâts subis par Léo et Argos.
      const subi = Math.max(1, Math.round(boar.contactDamage * Salle.subis()));
      if (!boar.dead && c.hurt(subi, boar.feet)) this.shake(0.006, 110);
    });
    this.physics.add.collider(this.embers, this.walls, (x, y) => {
      const e = (this.embers.contains(x as Phaser.GameObjects.GameObject) ? x : y) as Phaser.GameObjects.GameObject;
      e.destroy();
    });
    this.physics.add.overlap(this.embers, this.boars, (x, y) => {
      const [boar, ember] = pair<Boar, Phaser.Physics.Arcade.Image>(x, y, isBoar);
      if (boar.dead || !ember.active) return;
      const dmg = (ember.getData('power') as number) ?? 10;
      boar.hurt(dmg, { x: ember.x, y: ember.y });
      this.damageText(boar.x, boar.y - 20, dmg, 0xd98a2b);
      this.burst(ember.x, ember.y, C.ambre, 14);
      ember.destroy();
    });

    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    cam.startFollow(this.hero, true, 0.15, 0.15);
    cam.setRoundPixels(true);

    // Séquence d'ouverture : cinématique courte puis réveil dans les marais.
    bus.off(EV.DIALOGUE_END, this.onDialogueEnd, this);
    bus.on(EV.DIALOGUE_END, this.onDialogueEnd, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => bus.off(EV.DIALOGUE_END, this.onDialogueEnd, this));
    this.duoApplique = false;
    this.releve = 0;
    if (sauvegarde) this.restaurer(sauvegarde);
    else {
      this.ouverture = true;
      this.time.delayedCall(120, () => bus.emit(EV.DIALOGUE, 'scene0_atelier'));
    }
    this.dernierCombat = -99;
    this.choisirMusique();

    (window as unknown as { __world: WorldScene }).__world = this;
  }

  private onDialogueEnd(id: string): void {
    if (id === 'scene0_atelier') this.time.delayedCall(250, () => bus.emit(EV.DIALOGUE, 'scene1_reveil'));
    if (id === 'scene1_reveil') this.ouverture = false;
    this.verifierJalons();
  }

  // ---------------------------------------------------------------- Musique

  /** Thème du moment : atelier à l'ouverture, combat près d'une bête, sinon marais ou Bibracte selon le lieu. */
  private themeVoulu(): ThemeId {
    if (this.ouverture) return 'atelier';
    const maintenant = this.time.now / 1000;
    const proche = this.boars.some((b) => !b.dead && [this.hero, this.dog].some((c) => Math.hypot(b.x - c.x, b.y - c.y) < 130));
    if (proche) this.dernierCombat = maintenant;
    if (maintenant - this.dernierCombat < 4) return 'combat';
    return this.hero.x > 740 ? 'bibracte' : 'marais';
  }

  private choisirMusique(): void {
    Musique.jouer(this.themeVoulu());
  }

  // ---------------------------------------------------------------- Sauvegarde

  /** Sauvegarde automatique dès qu'un jalon (drapeau) vient d'être atteint. */
  private verifierJalons(): void {
    const neuf = JALONS.filter((j) => GameState.has(j) && !this.jalons.has(j));
    if (!neuf.length) return;
    neuf.forEach((j) => this.jalons.add(j));
    this.sauver(true);
  }

  /** Écrit la partie (jalon, retour au titre, sortie vers la salle de jeux). */
  sauver(annoncer = false): boolean {
    if (!this.hero?.active) return false;
    const corps = (c: Character) => ({ x: Math.round(c.x), y: Math.round(c.y), hp: Math.max(1, c.hp) });
    const ok = Save.ecrire({
      hero: corps(this.hero),
      dog: corps(this.dog),
      fouilles: this.nodes.filter((n) => n.dug).map((n) => n.id),
      betesMortes: this.betes.map((b, i) => (b.dead || !b.active ? i : -1)).filter((i) => i >= 0),
      lieu: this.hero.x > 740 ? 'Bibracte-des-Brumes' : 'Marais des Carnutes'
    });
    if (ok && annoncer) {
      bus.emit(EV.NOTIFY, 'Partie sauvegardée.');
      Musique.effet('sauvegarde');
    }
    return ok;
  }

  /** Replace Léo, Argos, les bêtes vaincues, les gisements fouillés et les mécanismes déjà actionnés. */
  private restaurer(s: Sauvegarde): void {
    this.hero.setPosition(s.hero.x, s.hero.y);
    this.dog.setPosition(s.dog.x, s.dog.y);
    this.hero.hp = Math.min(this.hero.maxHp, s.hero.hp);
    this.dog.hp = Math.min(this.dog.maxHp, s.dog.hp);
    this.cameras.main.centerOn(this.hero.x, this.hero.y);
    s.betesMortes.forEach((i) => this.betes[i]?.discard());
    this.boars = this.boars.filter((b) => !b.dead);
    s.fouilles.forEach((id) => {
      const n = this.nodes.find((m) => m.id === id);
      if (n) {
        n.dug = true;
        n.sprite.setTint(0x2e2219).setAlpha(1);
      }
    });
    if (GameState.has('dalle') && this.gate) {
      this.plate.setTint(0xd98a2b);
      this.walls.remove(this.gate, true, true);
      this.gate = null;
    }
    if (GameState.has('cache_miel')) this.jar.setTint(0x6a5a46);
  }

  // ---------------------------------------------------------------- Décor

  private buildGround(): void {
    buildGround(this, PONDS, PATHS, VILLAGE);
    this.add.image(0, 0, 'sol').setOrigin(0).setDepth(-1000);
  }

  /** Brume en parallaxe, lucioles et ombres : l'ambiance du marais. */
  private buildAmbiance(): void {
    this.mist = this.add.tileSprite(0, 0, GAME_W, GAME_H, 'brume').setOrigin(0).setScrollFactor(0).setDepth(900).setAlpha(0.15);
    const rnd = new Phaser.Math.RandomDataGenerator(['lucioles']);
    for (let i = 0; i < 16; i++) {
      const x = rnd.between(40, 700);
      const y = rnd.between(60, 500);
      const f = this.add.image(x, y, 'luciole').setDepth(2500).setAlpha(0);
      this.tweens.add({ targets: f, alpha: { from: 0, to: 1 }, duration: rnd.between(700, 1400), yoyo: true, repeat: -1, delay: rnd.between(0, 2000) });
      this.tweens.add({ targets: f, x: x + rnd.between(-18, 18), y: y + rnd.between(-14, 14), duration: rnd.between(2500, 4500), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  private addShadow(owner: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image, scale = 1, dy = 0): void {
    const shadow = this.add.image(owner.x, owner.y, 'ombre').setAlpha(0.4).setScale(scale).setOrigin(0.5, 0.6);
    this.shadows.push({ shadow, owner, dy });
  }

  /** Mur statique visible (tuiles) avec corps physique. */
  private wall(x: number, y: number, w: number, h: number, kind: Mur, group = this.walls): Phaser.GameObjects.TileSprite {
    const key = kind === 'haie' ? 'haie' : kind === 'fer' ? 'fer' : kind === 'porte' ? 'porte_h' : `${kind}_${w >= h ? 'h' : 'v'}`;
    const r = this.add.tileSprite(x, y, w, h, key).setOrigin(0);
    r.setDepth(y + h);
    group.add(r);
    return r;
  }

  private tree(x: number, y: number): void {
    this.add.image(x, y, 'tree').setOrigin(0.5, 1).setDepth(y);
    const sh = this.add.image(x + 2, y - 1, 'ombre').setAlpha(0.35).setScale(1.5, 1.2).setDepth(-300);
    void sh;
    const trunk = this.add.rectangle(x - 5, y - 6, 10, 6, 0, 0).setOrigin(0);
    this.walls.add(trunk);
  }

  /** Mare : corps infranchissable invisible, eau en tuiles animées (deux images). */
  private pond(x: number, y: number, w: number, h: number): void {
    this.walls.add(this.add.rectangle(x, y, w, h, 0, 0).setOrigin(0));
    this.water.push(this.add.tileSprite(x, y, w, h, 'eau', 0).setOrigin(0).setDepth(-500));
  }

  private node(ingredient: string, x: number, y: number): void {
    const sprite = this.add.image(x, y, 'mound').setDepth(-400).setAlpha(0.55);
    this.nodes.push({ id: this.nodeSeq++, ingredient, x, y, dug: false, sprite });
  }

  private buildMarsh(): void {
    [
      [60, 230], [200, 150], [230, 420], [300, 110], [520, 90], [560, 250], [600, 400],
      [470, 470], [140, 500], [40, 400], [660, 170], [690, 470], [380, 160], [330, 500]
    ].forEach(([x, y]) => this.tree(x, y));
    this.pond(250, 330, 110, 50);
    this.pond(420, 360, 120, 56);
    this.add.image(250, 250, 'menhir').setOrigin(0.5, 1).setDepth(250);
    this.walls.add(this.add.rectangle(245, 244, 10, 6, 0, 0).setOrigin(0));

    this.node('tourbe_seche', 205, 220);
    this.node('tourbe_seche', 480, 300);
    this.node('tourbe_seche', 610, 330);
    this.node('gui', 150, 430);
    this.node('gui', 640, 120);
    this.node('tourbe_seche', 70, 60); // dans l'enclos secret

    this.triggers.push({
      rect: new Phaser.Geom.Rectangle(260, 130, 24, 380),
      dialogue: 'tuto_endurance',
      flag: 'tuto_endurance',
      requires: 'reveil'
    });
  }

  /** Enclos de haies (trou réservé à Argos), dalle et palissade qui s'ouvre. */
  private buildSecret(): void {
    this.wall(166, 0, 8, 134, 'haie');
    this.wall(0, 126, 80, 8, 'haie');
    this.wall(100, 126, 74, 8, 'haie');
    // Trou dans la haie : seul Argos passe.
    this.wall(80, 126, 20, 8, 'haie', this.holes).setTint(0x8a8a8a);
    this.add.rectangle(84, 128, 12, 5, 0x10180d).setOrigin(0).setDepth(140);
    this.plate = this.add.image(40, 70, 'plate').setDepth(-300);

    // Alcôve fermée par une palissade : la jarre de miel.
    this.wall(556, 440, 8, 100, 'palb');
    this.wall(656, 440, 8, 100, 'palb');
    this.wall(556, 436, 34, 8, 'palb');
    this.wall(630, 436, 34, 8, 'palb');
    this.gate = this.wall(590, 436, 40, 8, 'porte');
    this.jar = this.add.image(610, 507, 'jarre').setOrigin(0.5, 1).setDepth(506);
    this.walls.add(this.jar);
  }

  private buildBibracte(): void {
    // Palissade avec entrée à l'ouest.
    this.wall(760, 60, 420, 8, 'pal');
    this.wall(760, 472, 420, 8, 'pal');
    this.wall(1172, 60, 8, 420, 'pal');
    this.wall(760, 60, 8, 196, 'pal');
    this.wall(760, 316, 8, 164, 'pal');
    this.add.image(740, 250, 'menhir').setOrigin(0.5, 1).setDepth(250);
    this.add.image(740, 330, 'menhir').setOrigin(0.5, 1).setDepth(330);

    // Huttes rondes.
    [[840, 140], [1000, 120], [1110, 200], [860, 420], [1100, 440]].forEach(([x, y]) => {
      this.add.image(x, y, 'hut').setOrigin(0.5, 1).setDepth(y);
      this.walls.add(this.add.rectangle(x - 19, y - 20, 38, 18, 0, 0).setOrigin(0));
    });
    // Enclume de Gobannos.
    this.wall(1030, 336, 14, 8, 'fer');

    this.addNpc('diviciacos', 'npc_druide', 920, 220);
    this.addNpc('gobannos', 'npc_forgeron', 1060, 330);

    this.triggers.push({
      rect: new Phaser.Geom.Rectangle(770, 246, 30, 80),
      dialogue: 'scene3_arrivee',
      flag: 'arrivee_bibracte'
    });

    txt(this, 970, 80, 'BIBRACTE-DES-BRUMES', { color: '#d98a2b', origin: 0.5, outline: true, depth: 80 });
  }

  private addNpc(id: string, key: string, x: number, y: number): void {
    const sprite = this.add.image(x, y, key).setOrigin(0.5, 1).setDepth(y);
    this.walls.add(this.add.rectangle(x - 7, y - 8, 14, 8, 0, 0).setOrigin(0));
    const hint = txt(this, x, y - 38, '...', { origin: 0.5, outline: true, depth: 2000 }).setVisible(false);
    this.npcs.push({ id, sprite, hint });
  }

  // ---------------------------------------------------------------- Boucle

  update(_t: number, deltaMs: number): void {
    const dt = Math.min(deltaMs / 1000, 0.05);
    this.animateAmbiance(dt);
    this.horlogeMusique += dt;
    if (this.horlogeMusique > 0.4) {
      this.horlogeMusique = 0;
      this.choisirMusique();
    }
    if (this.registry.get('frozen')) {
      this.hero.setVelocity(0, 0);
      this.dog.setVelocity(0, 0);
      return;
    }

    if (duo.actif !== this.duoApplique) this.appliquerDuo();
    if (controls.justDown('swap')) {
      if (duo.actif) bus.emit(EV.NOTIFY, 'À deux, chacun garde son personnage.');
      else this.swapControl();
    }

    this.handleInteraction();

    const lead = this.active;
    this.hero.tick(dt, this.hero.controlled ? null : lead);
    this.dog.tick(dt, this.dog.controlled ? null : lead);
    this.boars.forEach((b) => b.tick(dt, [this.hero, this.dog]));
    this.boars = this.boars.filter((b) => !b.dead || b.active);
    if (duo.actif) this.tenirEnsemble();

    this.checkTriggers();
    this.checkPlate();
    this.checkKo(dt);
    this.registry.set('smelling', this.dog.smelling);
  }

  /** Ombres sous les personnages, mares qui scintillent, brume en parallaxe. */
  private animateAmbiance(dt: number): void {
    for (const s of this.shadows) {
      const live = s.owner.active;
      s.shadow.setVisible(live && s.owner.visible);
      if (!live) continue;
      s.shadow.setPosition(Math.round(s.owner.x), Math.round(s.owner.y) + s.dy).setDepth(s.owner.depth - 0.5);
    }
    this.waterT += dt;
    const f = Math.floor(this.waterT / 0.6) % 2;
    this.water.forEach((w) => w.setFrame(f));
    const cam = this.cameras.main;
    this.mist.tilePositionX = Math.round(cam.scrollX * 0.5 + this.waterT * 6);
    this.mist.tilePositionY = Math.round(cam.scrollY * 0.5);
  }

  /** Secousse d'écran brève, seulement si le joueur ne l'a pas coupée. */
  shake(intensity = 0.004, ms = 90): void {
    if (Settings.secousses) this.cameras.main.shake(ms, intensity);
  }

  /** Passe de un à deux joueurs, ou l'inverse : Léo reste au joueur 1. */
  private appliquerDuo(): void {
    this.duoApplique = duo.actif;
    if (!this.hero.controlled) this.swapControl();
    this.dog.controlled = duo.actif;
    this.hero.trail = [];
    this.dog.trail = [];
    this.releve = 0;
    const cam = this.cameras.main;
    if (duo.actif) {
      this.milieu = { x: this.hero.x, y: this.hero.y };
      cam.startFollow(this.milieu, true, 0.15, 0.15);
      // Argos resté loin derrière : il rejoint Léo.
      if (Math.abs(this.dog.x - this.hero.x) > LAISSE.x || Math.abs(this.dog.y - this.hero.y) > LAISSE.y) {
        this.dog.setPosition(this.hero.x, this.hero.y);
      }
      bus.emit(EV.NOTIFY, argosSansCommande() ? 'Branchez une seconde manette pour Argos.' : 'Deux joueurs : Argos est au joueur 2.');
    } else {
      cam.startFollow(this.hero, true, 0.15, 0.15);
      bus.emit(EV.NOTIFY, "Argos repasse à l'ordinateur.");
    }
  }

  /** À deux : caméra entre les deux personnages, et aucun ne sort de l'écran. */
  private tenirEnsemble(): void {
    const h = this.hero;
    const d = this.dog;
    const vivants: Character[] = [h, d].filter((c) => !c.ko);
    const vus = vivants.length ? vivants : [h, d];
    this.milieu.x = vus.reduce((s, c) => s + c.x, 0) / vus.length;
    this.milieu.y = vus.reduce((s, c) => s + c.y, 0) / vus.length;
    if (vivants.length < 2) return;
    for (const [c, o] of [[h, d], [d, h]] as [Character, Character][]) {
      const v = c.arcadeBody.velocity;
      const dx = c.x - o.x;
      const dy = c.y - o.y;
      if (Math.abs(dx) >= LAISSE.x && v.x * dx > 0) c.setVelocityX(0);
      if (Math.abs(dy) >= LAISSE.y && v.y * dy > 0) c.setVelocityY(0);
    }
  }

  /** Bascule Tab : contrôle direct du compagnon (ou retour au héros). */
  swapControl(): void {
    if (this.other.ko) {
      bus.emit(EV.NOTIFY, `${this.other.displayName} est à terre.`);
      return;
    }
    this.hero.controlled = !this.hero.controlled;
    this.dog.controlled = !this.dog.controlled;
    this.hero.trail = [];
    this.dog.trail = [];
    this.hero.attackState = 'idle';
    this.hero.chargeLevel = 0;
    this.cameras.main.startFollow(this.active, true, 0.15, 0.15);
    bus.emit(EV.CONTROL, this.active.displayName);
  }

  private handleInteraction(): void {
    const me = this.active.feet;
    const pressed = controls.justDown('interact') || controls.justDown('attack');
    let near: Npc | null = null;
    for (const n of this.npcs) {
      const d = Math.hypot(n.sprite.x - me.x, n.sprite.y - me.y);
      const close = d < 28;
      n.hint.setVisible(close && this.hero.controlled);
      if (close) near = n;
    }
    if (pressed && near) {
      controls.consume('attack');
      controls.consume('interact');
      if (!this.hero.controlled) {
        this.bark(this.dog, 'Wouf ?');
        return;
      }
      const rules = DIALOGUES.npcs[near.id] ?? [];
      const rule = rules.find((r) => GameState.test(r.if));
      if (rule) bus.emit(EV.DIALOGUE, rule.dialogue);
      return;
    }
    // Jarre de l'alcôve.
    if (pressed && Math.hypot(this.jar.x - me.x, this.jar.y - me.y) < 22) {
      controls.consume('attack');
      if (!GameState.has('cache_miel')) {
        bus.emit(EV.DIALOGUE, 'cache_miel');
        this.jar.setTint(0x6a5a46);
      }
    }
  }

  private checkTriggers(): void {
    const me = this.active.feet;
    for (const t of this.triggers) {
      if (GameState.has(t.flag) || !GameState.test(t.requires)) continue;
      if (t.rect.contains(me.x, me.y)) {
        GameState.setFlag(t.flag);
        bus.emit(EV.DIALOGUE, t.dialogue);
        return;
      }
    }
  }

  private checkPlate(): void {
    if (!this.gate) return;
    const f = this.dog.feet;
    if (Math.abs(f.x - this.plate.x) < 9 && Math.abs(f.y - this.plate.y) < 9) {
      this.plate.setTint(0xd98a2b);
      const gate = this.gate;
      this.gate = null;
      this.walls.remove(gate, true, true);
      this.burst(610, 440, C.bronze, 16);
      GameState.setFlag('dalle');
      bus.emit(EV.DIALOGUE, 'dalle_ouverte');
    }
  }

  private checkKo(dt: number): void {
    if (duo.actif && this.hero.ko !== this.dog.ko) {
      // À deux, celui qui tombe n'attend pas la chute de l'autre : il se relève près de son compagnon.
      this.releve += dt;
      if (this.releve >= RELEVE) {
        const [tombe, debout] = this.hero.ko ? [this.hero, this.dog] : [this.dog, this.hero];
        tombe.revive();
        tombe.hp = Math.ceil(tombe.maxHp / 2);
        tombe.invuln = 1.5;
        tombe.setPosition(debout.x, debout.y);
        this.releve = 0;
        bus.emit(EV.NOTIFY, `${tombe.displayName} se relève.`);
      }
    } else this.releve = 0;
    if (!duo.actif && this.active.ko && !this.other.ko) {
      this.swapControl();
      bus.emit(EV.NOTIFY, `${this.other.displayName} est à terre !`);
    }
    if (this.hero.ko && this.dog.ko) {
      this.koTimer += dt;
      if (this.koTimer > 1.5) {
        this.koTimer = 0;
        this.hero.revive();
        this.dog.revive();
        this.hero.setPosition(START.x, START.y);
        this.dog.setPosition(START.x - 30, START.y + 8);
        if (!this.hero.controlled) this.swapControl();
        this.releve = 0;
        this.cameras.main.flash(300, 237, 234, 228);
        bus.emit(EV.NOTIFY, 'Léo et Argos reprennent des forces.');
      }
    }
  }

  // ---------------------------------------------------------------- WorldApi

  nearestEnemy(from: Point, radius: number): Boar | null {
    let best: Boar | null = null;
    let bestD = radius;
    for (const b of this.boars) {
      if (b.dead) continue;
      const d = Math.hypot(b.feet.x - from.x, b.feet.y - from.y);
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    return best;
  }

  nearestNode(from: Point, radius: number): ScentNode | null {
    let best: ScentNode | null = null;
    let bestD = radius;
    for (const n of this.nodes) {
      if (n.dug) continue;
      const d = Math.hypot(n.x - from.x, n.y - from.y);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  digNode(node: ScentNode, by: Character): void {
    if (node.dug) return;
    node.dug = true;
    Musique.effet('pas_fouille');
    node.sprite.setTint(0x2e2219).setAlpha(1);
    GameState.addIngredient(node.ingredient, 1);
    this.burst(node.x, node.y, 0x4a3728, 10);
    this.bark(by, `+1 ${INGREDIENTS[node.ingredient]?.name ?? node.ingredient}`);
    if (!GameState.has('tuto_pistage')) {
      GameState.setFlag('tuto_pistage');
      this.time.delayedCall(500, () => bus.emit(EV.DIALOGUE, 'tuto_pistage'));
    }
  }

  meleeHit(by: Character, center: Point, radius: number, damage: number, special: boolean): void {
    const g = this.add.graphics().setDepth(by.depth + 1);
    const color = special ? C.ambre : by === this.dog ? 0xedeae4 : 0xd8cbb8;
    g.lineStyle(special ? 2 : 1, color, 0.9).strokeCircle(center.x, center.y, radius);
    if (special) g.fillStyle(C.ambre, 0.2).fillCircle(center.x, center.y, radius);
    this.tweens.add({ targets: g, alpha: 0, duration: special ? 320 : 160, onComplete: () => g.destroy() });

    for (const b of this.boars) {
      if (b.dead) continue;
      const f = b.feet;
      if (Math.hypot(f.x - center.x, f.y - 4 - center.y) <= radius + 7) {
        const dmg = Math.max(1, Math.round(damage));
        b.hurt(dmg, by.feet);
        this.damageText(b.x, b.y - 20, dmg, special ? 0xd98a2b : 0xedeae4);
        if (special) this.shake(0.004, 100);
      }
    }
  }

  bark(by: Character, text: string): void {
    const t = txt(this, Math.round(by.x), Math.round(by.y - by.displayHeight - 2), text, { origin: [0.5, 1], outline: true, depth: 3000 });
    this.tweens.add({ targets: t, y: t.y - 10, alpha: 0, delay: 500, duration: 500, onComplete: () => t.destroy() });
  }

  // ---------------------------------------------------------------- Alchimie et objets (appelés par le RingMenu)

  castFormula(id: string): boolean {
    const f = FORMULAS[id];
    if (!f) return false;
    if (!GameState.spend(id)) {
      bus.emit(EV.NOTIFY, 'Ingrédients manquants.');
      return false;
    }
    Salle.add('formules');
    Musique.effet('formule');
    const power = GameState.formulaPower(id);
    const caster = this.hero.ko ? this.dog : this.hero;
    const from = caster.feet;
    this.bark(caster, f.name);

    if (f.type === 'projectile') {
      const foe = this.nearestEnemy(from, 220);
      let dx = caster.facing.x;
      let dy = caster.facing.y;
      if (foe) {
        const l = Math.hypot(foe.feet.x - from.x, foe.feet.y - from.y) || 1;
        dx = (foe.feet.x - from.x) / l;
        dy = (foe.feet.y - from.y) / l;
      }
      const ember = this.embers.create(from.x, from.y - 10, 'ember') as Phaser.Physics.Arcade.Image;
      ember.setData('power', Math.round(power));
      ember.setDepth(2500);
      (ember.body as Phaser.Physics.Arcade.Body).setCircle(4);
      ember.setVelocity(dx * (f.speed ?? 180), dy * (f.speed ?? 180));
      this.time.delayedCall(1600, () => ember.active && ember.destroy());
    } else if (f.type === 'soin') {
      [this.hero, this.dog].forEach((c) => {
        c.heal(power);
        this.burst(c.x, c.y - 10, 0x9fbf6a, 12);
        this.damageText(c.x, c.y - 30, Math.round(power), 0x9fbf6a, '+');
      });
    } else if (f.type === 'zone') {
      const foe = this.nearestEnemy(from, 160);
      const cx = foe ? foe.feet.x : from.x;
      const cy = foe ? foe.feet.y : from.y;
      const r = f.radius ?? 50;
      const g = this.add.graphics().setDepth(2400);
      g.fillStyle(0x6b5538, 0.5).fillCircle(cx, cy, r);
      this.tweens.add({ targets: g, alpha: 0, duration: 900, onComplete: () => g.destroy() });
      this.boars.forEach((b) => {
        if (!b.dead && Math.hypot(b.feet.x - cx, b.feet.y - cy) <= r) {
          b.hurt(power, { x: cx, y: cy });
          this.damageText(b.x, b.y - 20, Math.round(power), 0xd98a2b);
        }
      });
    }
    return true;
  }

  useItem(id: string): boolean {
    const it = ITEMS[id];
    if (!it?.heal) return false;
    // À deux, la potion va au plus blessé des deux encore debout.
    const debout: Character[] = [this.hero, this.dog].filter((c) => !c.ko);
    const target = duo.actif
      ? (debout.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? this.hero)
      : this.active;
    if (target.hp >= target.maxHp) {
      bus.emit(EV.NOTIFY, `${target.displayName} n'en a pas besoin.`);
      return false;
    }
    if (!GameState.useItem(id)) return false;
    target.heal(it.heal);
    this.damageText(target.x, target.y - 30, it.heal, 0x9fbf6a, '+');
    return true;
  }

  // ---------------------------------------------------------------- Effets

  private damageText(x: number, y: number, n: number, color: number, prefix = ''): void {
    const t = txt(this, Math.round(x), Math.round(y), `${prefix}${Math.round(n)}`, {
      color: `#${color.toString(16).padStart(6, '0')}`,
      origin: 0.5,
      outline: true,
      depth: 3000
    });
    this.tweens.add({ targets: t, y: y - 14, alpha: 0, duration: 650, onComplete: () => t.destroy() });
  }

  private burst(x: number, y: number, color: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const p = this.add.rectangle(x, y, 2, 2, color).setDepth(2600);
      const a = Math.random() * Math.PI * 2;
      const d = 6 + Math.random() * 14;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        alpha: 0,
        duration: 300 + Math.random() * 200,
        onComplete: () => p.destroy()
      });
    }
  }
}
