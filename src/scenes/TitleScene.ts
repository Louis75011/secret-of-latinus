/**
 * Écran-titre : sphère armillaire animée, menu (Nouvelle partie, Continuer, Options, Commandes, Crédits,
 * Salle de jeux) et ses pages. Clavier, manette (via Controls), souris et toucher.
 * Les volumes et la difficulté restent ceux du menu commun de la salle de jeux (socle.js) : cette page les
 * affiche et ouvre ce menu, pour qu'il n'y ait qu'une seule source de vérité.
 */
import Phaser from 'phaser';
import { armillary } from '../art/armillary';
import { buildTitleBackground } from '../art/titre';
import { panel } from '../art/ui';
import { GAME_H, GAME_W, VERSION } from '../config';
import { controls, duo } from '../input/Controls';
import { Musique } from '../audio/Musique';
import { Salle, NIVEAUX } from '../systems/Salle';
import { Save } from '../systems/Save';
import { Settings, VITESSES, type Affichage, type VitesseTexte } from '../systems/Settings';
import { txt, type PixelText } from '../ui/Text';

interface Row {
  label: () => string;
  aide?: () => string;
  enabled?: () => boolean;
  /** Valider (Entrée, clic). */
  press?: () => void;
  /** Gauche (-1) ou droite (+1). */
  change?: (d: -1 | 1) => void;
}

type Page = 'menu' | 'options' | 'commandes' | 'credits';

const ORDRE_VITESSES: VitesseTexte[] = ['lent', 'normal', 'rapide', 'instantane'];
const NOM_VITESSES: Record<VitesseTexte, string> = { lent: 'Lent', normal: 'Normal', rapide: 'Rapide', instantane: 'Instantané' };
const NOM_AFFICHAGE: Record<Affichage, string> = { net: 'Net (pixels entiers)', plein: 'Plein cadre' };

export const COMMANDES: Array<[string, string, string]> = [
  ['Se déplacer', 'ZQSD / flèches', 'Stick, croix'],
  ['Frapper, charger', 'Espace ou J', 'A'],
  ['Parler, creuser', 'E ou Espace', 'A'],
  ['Léo ou Argos', 'Tab', 'Select, LB'],
  ['Menu en anneau', 'Entrée', 'Y'],
  ['Retour, annuler', 'Retour arrière', 'B'],
  ['Pause et réglages', 'Échap', 'Start'],
  ['Plein écran', 'F', ''],
  ['J2 (Argos) : marcher', 'Flèches', '2e manette'],
  ['J2 : mordre, creuser', 'Maj dr., !', '2e : A'],
];

export class TitleScene extends Phaser.Scene {
  private page: Page = 'menu';
  private rows: Row[] = [];
  private rowTexts: PixelText[] = [];
  private idx = 0;
  private cursor!: Phaser.GameObjects.Image;
  private heading!: PixelText;
  private aide!: PixelText;
  private corps!: PixelText;
  private heros!: Phaser.GameObjects.Container;
  private cadre: Phaser.GameObjects.GameObject[] = [];
  private mist!: Phaser.GameObjects.TileSprite;
  private t = 0;
  private partant = false;

  constructor() {
    super('TitleScene');
  }

  create(): void {
    this.partant = false;
    this.rows = [];
    this.rowTexts = [];
    buildTitleBackground(this);
    this.add.image(0, 0, 'titre_fond').setOrigin(0).setDepth(-10);
    this.mist = this.add.tileSprite(0, 150, GAME_W, 110, 'brume').setOrigin(0).setAlpha(0.12).setDepth(-5);

    // Lucioles.
    const rnd = new Phaser.Math.RandomDataGenerator(['titre']);
    for (let i = 0; i < 22; i++) {
      const x = rnd.between(10, GAME_W - 10);
      const y = rnd.between(150, 250);
      const f = this.add.image(x, y, 'luciole').setAlpha(0).setDepth(-4);
      this.tweens.add({ targets: f, alpha: 1, duration: rnd.between(600, 1400), yoyo: true, repeat: -1, delay: rnd.between(0, 2500) });
      this.tweens.add({ targets: f, x: x + rnd.between(-20, 20), y: y + rnd.between(-12, 12), duration: rnd.between(2500, 4500), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    // Titre et sphère.
    const lueur = this.add.image(GAME_W / 2, 90, 'lueur').setScale(3).setAlpha(0.09).setTint(0xe0a938);
    const sphere = armillary(this, GAME_W / 2, 90, 1);
    const haut = txt(this, GAME_W / 2, 8, 'SECRET OF', { color: '#c59b27', origin: [0.5, 0], outline: true });
    const nom = txt(this, GAME_W / 2, 20, 'LATINUS', { color: '#edeae4', origin: [0.5, 0], outline: true }).setScale(3);
    const sous = txt(this, GAME_W / 2, 132, 'simili de Secret of Evermore', { color: '#9ea8ad', origin: [0.5, 0] });
    this.heros = this.add.container(0, 0, [lueur, sphere, haut, nom, sous]).setDepth(10);

    this.heading = txt(this, GAME_W / 2, 10, '', { color: '#d98a2b', origin: [0.5, 0], outline: true, depth: 20 });
    this.corps = txt(this, 30, 34, '', { wrap: GAME_W - 60, depth: 20, spacing: 4 });
    this.aide = txt(this, 14, GAME_H - 38, '', { color: '#9ea8ad', wrap: GAME_W - 28, depth: 20 });
    this.cursor = this.add.image(0, 0, 'curseur').setOrigin(0, 0.5).setDepth(21);

    txt(this, GAME_W - 4, GAME_H - 10, `v${VERSION}`, { color: '#7a6a4f', origin: [1, 0], depth: 30 });
    txt(this, 4, GAME_H - 10, 'Haut/bas : choisir  Espace : valider', { color: '#7a6a4f', depth: 30 });

    this.cameras.main.fadeIn(350, 26, 20, 18);
    Musique.jouer('titre');
    this.show('menu');
    (window as unknown as { __titre: TitleScene }).__titre = this;
  }

  // ---------------------------------------------------------------- Pages

  private show(page: Page): void {
    this.page = page;
    this.idx = 0;
    this.cadre.forEach((o) => o.destroy());
    this.cadre = [];
    this.rowTexts.forEach((t) => t.destroy());
    this.rowTexts = [];
    this.corps.setText('');
    this.heading.setText('');
    this.aide.setText('');
    this.heros.setVisible(page === 'menu');

    if (page === 'menu') this.rows = this.rowsMenu();
    else if (page === 'options') this.rows = this.rowsOptions();
    else this.rows = [];

    if (page === 'menu') {
      this.idx = Save.existe() ? 1 : 0;
      this.placerRangees(150, 13, GAME_W / 2 - 56);
    } else if (page === 'options') {
      this.heading.setText('OPTIONS');
      this.cadre = panel(this, 20, 28, GAME_W - 40, 172, 0.9);
      this.cadre.forEach((o) => (o as Phaser.GameObjects.Components.Depth & Phaser.GameObjects.GameObject).setDepth?.(15));
      this.placerRangees(40, 13, 40);
    } else if (page === 'commandes') {
      this.heading.setText('COMMANDES');
      this.cadre = panel(this, 20, 28, GAME_W - 40, 190, 0.9);
      this.cadre.forEach((o) => (o as Phaser.GameObjects.Components.Depth & Phaser.GameObjects.GameObject).setDepth?.(15));
      this.corps.setPosition(32, 38).setText(this.tableauCommandes());
      this.aide.setText('Retour : revenir au menu.');
      this.cursor.setVisible(false);
    } else {
      this.heading.setText('CRÉDITS');
      this.cadre = panel(this, 20, 28, GAME_W - 40, 190, 0.9);
      this.cadre.forEach((o) => (o as Phaser.GameObjects.Components.Depth & Phaser.GameObjects.GameObject).setDepth?.(15));
      this.corps
        .setPosition(32, 40)
        .setText(
          [
            'SECRET OF LATINUS',
            '',
            'Un jeu de Louis Rouanet.',
            'Action-RPG 16 bits en vue de dessus,',
            'simili de Secret of Evermore',
            '(Super Nintendo, 1995).',
            '',
            'Fait avec Phaser 3, Vite et TypeScript.',
            'Police : Press Start 2P (licence SIL OFL).',
            'Images et musique : dessinées et jouées',
            'par le code, sans fichier extérieur.'
          ].join('\n')
        );
      this.aide.setText('Retour : revenir au menu.');
      this.cursor.setVisible(false);
    }
    this.rafraichir();
  }

  private tableauCommandes(): string {
    const largeurA = 23;
    const largeurB = 15;
    const pad = (s: string, n: number) => (s + ' '.repeat(n)).slice(0, n);
    const lignes = [`${pad('Action', largeurA)}${pad('Clavier', largeurB)}Manette`, ''];
    for (const [a, k, p] of COMMANDES) lignes.push(`${pad(a, largeurA)}${pad(k, largeurB)}${p}`);
    return lignes.join('\n');
  }

  private placerRangees(y0: number, pas: number, x: number): void {
    this.rowTexts = this.rows.map((r, i) => {
      const t = txt(this, x, y0 + i * pas, r.label(), { depth: 22 });
      // Zone de toucher plus large que le texte (doigt) : toute la rangée.
      t.setInteractive(new Phaser.Geom.Rectangle(-6, -(pas - 8) / 2, 200, pas), Phaser.Geom.Rectangle.Contains);
      t.input!.cursor = 'pointer';
      t.on('pointerover', () => {
        if (r.enabled && !r.enabled()) return;
        if (this.idx !== i) this.idx = i;
        this.rafraichir();
      });
      t.on('pointerdown', () => {
        if (r.enabled && !r.enabled()) return;
        this.idx = i;
        this.valider(1);
      });
      return t;
    });
  }

  private rowsMenu(): Row[] {
    return [
      { label: () => 'Nouvelle partie', press: () => void this.nouvelle() },
      {
        label: () => 'Continuer',
        enabled: () => Save.existe(),
        aide: () => {
          const s = Save.lire();
          return s ? `Sauvegarde : ${Save.resume(s)}` : 'Aucune sauvegarde pour le moment.';
        },
        press: () => this.demarrer(true)
      },
      { label: () => 'Options', press: () => this.show('options') },
      { label: () => 'Commandes', press: () => this.show('commandes') },
      { label: () => 'Crédits', press: () => this.show('credits') },
      { label: () => 'Salle de jeux', aide: () => 'Retour au portail des jeux.', press: () => Salle.goPortal() }
    ];
  }

  private rowsOptions(): Row[] {
    const oui = (b: boolean) => (b ? 'Oui' : 'Non');
    const pct = (v: number) => `${Math.round(v * 100)} %`;
    const menuCommun = () => Salle.open();
    return [
      {
        label: () => `Vitesse du texte   < ${NOM_VITESSES[Settings.vitesseTexte]} >`,
        aide: () => `Dialogues : ${VITESSES[Settings.vitesseTexte].cps > 0 && Settings.vitesseTexte !== 'instantane' ? VITESSES[Settings.vitesseTexte].cps + ' signes par seconde' : 'texte affiché d\'un coup'}.`,
        change: (d) => {
          const i = (ORDRE_VITESSES.indexOf(Settings.vitesseTexte) + d + ORDRE_VITESSES.length) % ORDRE_VITESSES.length;
          Settings.set('vitesseTexte', ORDRE_VITESSES[i]);
        }
      },
      {
        label: () => `Affichage          < ${NOM_AFFICHAGE[Settings.affichage]} >`,
        aide: () => 'Net : chaque pixel du jeu couvre un nombre entier de pixels de l\'écran. Plein cadre : remplit la fenêtre.',
        change: () => Settings.set('affichage', Settings.affichage === 'net' ? 'plein' : 'net')
      },
      {
        label: () => `Plein écran        < ${oui(!!document.fullscreenElement)} >   (touche F)`,
        aide: () => 'Bascule le plein écran du navigateur.',
        change: () => {
          if (document.fullscreenElement) void document.exitFullscreen();
          else void document.documentElement.requestFullscreen?.();
        }
      },
      {
        label: () => `Secousses d'écran  < ${oui(Settings.secousses)} >`,
        aide: () => 'Léger tremblement de la caméra quand on est touché ou lors d\'un coup chargé.',
        change: () => Settings.set('secousses', !Settings.secousses)
      },
      {
        label: () => `Musique           ${pct(Salle.volume().music)}`,
        aide: () => 'Valider : ouvre le menu commun de la salle de jeux (curseurs de volume).',
        press: menuCommun
      },
      {
        label: () => `Effets sonores    ${pct(Salle.volume().sfx)}`,
        aide: () => 'Valider : ouvre le menu commun de la salle de jeux (curseurs de volume).',
        press: menuCommun
      },
      {
        label: () => `Difficulté        ${NIVEAUX[Salle.difficulty()].nom}`,
        aide: () => {
          const n = NIVEAUX[Salle.difficulty()];
          return `Dégâts subis x${n.subis}, résistance des bêtes x${n.vieBetes}. Valider : menu commun.`;
        },
        press: menuCommun
      },
      {
        label: () => `Joueurs            < ${duo.actif ? '2 (Argos)' : '1'} >`,
        aide: () => 'À deux, le second joueur dirige Argos : 2e manette, ou flèches (Léo passe alors sur ZQSD).',
        change: () => (duo.actif = !duo.actif)
      },
      {
        label: () => 'Réinitialiser les options',
        aide: () => 'Remet vitesse du texte, affichage et secousses à leurs valeurs d\'origine.',
        press: () => Settings.reset()
      },
      {
        label: () => 'Effacer la sauvegarde',
        enabled: () => Save.existe(),
        aide: () => 'Supprime la partie enregistrée (demande confirmation).',
        press: () => void this.effacer()
      },
      { label: () => 'Retour', press: () => this.show('menu') }
    ];
  }

  // ---------------------------------------------------------------- Actions

  private async nouvelle(): Promise<void> {
    if (Save.existe() && Salle.ok) {
      const oui = await Salle.confirm('Une partie est déjà enregistrée. La remplacer par une nouvelle partie ?', { ok: 'Nouvelle partie', cancel: 'Annuler' });
      if (!oui) return;
    }
    this.demarrer(false);
  }

  private async effacer(): Promise<void> {
    const oui = Salle.ok ? await Salle.confirm('Effacer la sauvegarde ? Cette action est définitive.', { ok: 'Effacer', cancel: 'Garder' }) : true;
    if (oui) Save.effacer();
    this.rafraichir();
  }

  private demarrer(continuer: boolean): void {
    if (this.partant) return;
    this.partant = true;
    this.cameras.main.fadeOut(300, 26, 20, 18);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('WorldScene', { continuer });
      this.scene.launch('UIScene');
    });
  }

  private valider(d: -1 | 1): void {
    const r = this.rows[this.idx];
    if (!r || (r.enabled && !r.enabled())) return;
    Musique.effet('menu_valide');
    if (r.change && !r.press) r.change(d);
    else r.press?.();
    this.rafraichir();
  }

  private deplacer(d: 1 | -1): void {
    if (!this.rows.length) return;
    Musique.effet('menu_bouge');
    for (let k = 0; k < this.rows.length; k++) {
      this.idx = (this.idx + d + this.rows.length) % this.rows.length;
      const r = this.rows[this.idx];
      if (!r.enabled || r.enabled()) break;
    }
    this.rafraichir();
  }

  private rafraichir(): void {
    this.rows.forEach((r, i) => {
      const t = this.rowTexts[i];
      if (!t) return;
      const ok = !r.enabled || r.enabled();
      t.setText(r.label()).setColor(!ok ? '#5a5a5a' : i === this.idx ? '#d98a2b' : '#edeae4');
    });
    const r = this.rows[this.idx];
    const t = this.rowTexts[this.idx];
    this.cursor.setVisible(!!r && !!t);
    if (r && t) {
      this.cursor.setPosition(t.x - 10, t.y + 4);
      this.aide.setText(r.aide ? r.aide() : '');
    }
    if (this.page === 'menu') this.aide.setPosition(GAME_W / 2, GAME_H - 26).setOrigin(0.5, 0);
    else this.aide.setPosition(14, GAME_H - 38).setOrigin(0, 0);
  }

  // ---------------------------------------------------------------- Boucle

  update(_t: number, ms: number): void {
    this.t += ms / 1000;
    this.mist.tilePositionX = Math.round(this.t * 5);
    if (this.partant || Salle.isOpen()) return;
    if (this.page !== 'menu' && (controls.justDown('cancel') || (this.rows.length === 0 && controls.justDown('confirm')))) {
      Musique.effet('menu_retour');
      this.show('menu');
      return;
    }
    if (controls.justDown('down')) this.deplacer(1);
    else if (controls.justDown('up')) this.deplacer(-1);
    else if (controls.justDown('left')) this.changer(-1);
    else if (controls.justDown('right')) this.changer(1);
    else if (controls.justDown('confirm')) this.valider(1);
    // Les libellés dynamiques (plein écran, volumes) suivent leur source.
    if (this.page === 'options') this.rafraichir();
  }

  private changer(d: -1 | 1): void {
    const r = this.rows[this.idx];
    if (r?.change) {
      r.change(d);
      this.rafraichir();
    }
  }
}
