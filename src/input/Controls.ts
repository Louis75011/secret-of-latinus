/**
 * Entrées unifiées clavier + manette, lues une fois par pas de jeu.
 *
 * Clavier lu par position physique (event.code) : ZQSD sur AZERTY = WASD sur QWERTY.
 * Manette : la première réellement branchée (Steam Deck), jamais pads[0] d'office.
 *
 * | Action              | Clavier                 | Manette            |
 * |---------------------|-------------------------|--------------------|
 * | Déplacement         | ZQSD / flèches          | stick G / croix    |
 * | Attaque (maintenir) | Espace / J              | A                  |
 * | Interagir / valider | E / Espace / J          | A                  |
 * | Annuler             | Retour arrière / Échap  | B                  |
 * | Bascule compagnon   | Tab                     | Select / LB        |
 * | Menu en anneau      | Entrée                  | Y                  |
 * | Pause               | Échap                   | Start              |
 *
 * Deux joueurs (`duo.actif`) : le second dirige Argos.
 *  - deux manettes : la première à Léo, la seconde à Argos ;
 *  - une seule manette et un clavier : la manette va à Argos, Léo se joue au clavier ;
 *  - une seule manette sans clavier (Steam Deck) : elle reste à Léo, Argos attend une seconde manette ;
 *  - sans manette : clavier partagé, Léo sur ZQSD, Argos sur les flèches (Maj droite : mordre, « ! » : creuser).
 */

/** Choix « deux joueurs », valable pour la séance (non mémorisé). */
export const duo = { actif: false };

/** Vrai dès qu'une touche a été frappée : sans clavier, l'unique manette ne doit jamais quitter Léo. */
let clavierVu = false;

export type Action =
  | 'up' | 'down' | 'left' | 'right'
  | 'attack' | 'interact' | 'confirm' | 'cancel'
  | 'swap' | 'ring' | 'pause';

const KEYMAP: Record<Action, string[]> = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  attack: ['Space', 'KeyJ'],
  interact: ['KeyE'],
  confirm: ['Space', 'KeyJ', 'KeyE', 'Enter'],
  cancel: ['Backspace', 'Escape'],
  swap: ['Tab'],
  ring: ['Enter', 'NumpadEnter'],
  pause: ['Escape']
};

/** Indices standard (mapping "standard" du Gamepad API). */
const PADMAP: Partial<Record<Action, number[]>> = {
  up: [12], down: [13], left: [14], right: [15],
  attack: [0], interact: [0], confirm: [0], cancel: [1],
  swap: [8, 4], ring: [3], pause: [9]
};

/** Joueur 2 au clavier (seulement sans manette). Les autres actions restent au joueur 1. */
const KEYMAP_J2: Partial<Record<Action, string[]>> = {
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  attack: ['ShiftRight', 'Numpad0'],
  interact: ['Slash', 'NumpadDecimal']
};
const FLECHES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

const PREVENT = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace']);
/** Retenues seulement à deux, pour ne pas gêner la saisie d'un code de sauvegarde. */
const PREVENT_J2 = new Set(['Slash', 'Numpad0', 'NumpadDecimal']);

const manettes = (): Gamepad[] =>
  Array.from(navigator.getGamepads ? navigator.getGamepads() : []).filter((p): p is Gamepad => !!p && p.connected);

class Controls {
  private keys = new Set<string>();
  /** Touches enfoncées depuis le dernier pas (une frappe très brève compte quand même). */
  private tapped = new Set<string>();
  private now = new Map<Action, boolean>();
  private prev = new Map<Action, boolean>();
  private axis = { x: 0, y: 0 };
  private attached = false;
  /** Vrai si une manette a été utilisée en dernier (pour les libellés d'aide). */
  padActive = false;

  constructor(private readonly joueur: 1 | 2 = 1) {}

  attach(): void {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener('keydown', (e) => {
      if (PREVENT.has(e.code) || (duo.actif && PREVENT_J2.has(e.code))) e.preventDefault();
      if (!e.repeat) this.tapped.add(e.code);
      this.keys.add(e.code);
      this.padActive = false;
      clavierVu = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  /** Un toucher (doigt) sur le canevas compte comme « E » : action et validation. La souris garde ses menus. */
  attachToucher(cible: HTMLElement | null): void {
    cible?.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && e.target instanceof HTMLCanvasElement) this.tapped.add('KeyE');
    });
  }

  private pad(): Gamepad | null {
    const pads = manettes();
    const uneAArgos = pads.length === 1 && clavierVu;
    if (this.joueur === 2) return duo.actif ? (pads[1] ?? (uneAArgos ? pads[0] : null)) : null;
    if (duo.actif && uneAArgos) return null;
    return pads[0] ?? null;
  }

  /** Touches clavier de ce joueur pour une action. */
  private touches(a: Action): string[] {
    const sansManette = manettes().length === 0;
    if (this.joueur === 2) return duo.actif && sansManette ? (KEYMAP_J2[a] ?? []) : [];
    return duo.actif && sansManette ? KEYMAP[a].filter((k) => !FLECHES.has(k)) : KEYMAP[a];
  }

  /** Appelé une fois par pas de jeu (PRE_STEP). */
  update(): void {
    this.prev = new Map(this.now);
    const pad = this.pad();
    let ax = 0;
    let ay = 0;
    if (pad) {
      const sx = pad.axes[0] ?? 0;
      const sy = pad.axes[1] ?? 0;
      if (Math.hypot(sx, sy) > 0.3) {
        ax = sx;
        ay = sy;
        this.padActive = true;
      }
    }
    (Object.keys(KEYMAP) as Action[]).forEach((a) => {
      let down = this.touches(a).some((k) => this.keys.has(k) || this.tapped.has(k));
      const btns = PADMAP[a];
      if (pad && btns) {
        const p = btns.some((i) => pad.buttons[i]?.pressed);
        if (p) this.padActive = true;
        down = down || p;
      }
      // Le stick compte aussi pour la navigation des menus.
      if (a === 'up' && ay < -0.5) down = true;
      if (a === 'down' && ay > 0.5) down = true;
      if (a === 'left' && ax < -0.5) down = true;
      if (a === 'right' && ax > 0.5) down = true;
      this.now.set(a, down);
    });
    this.tapped.clear();
    const kx = (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0);
    const ky = (this.isDown('down') ? 1 : 0) - (this.isDown('up') ? 1 : 0);
    if (Math.abs(ax) > 0.3 || Math.abs(ay) > 0.3) {
      this.axis = { x: ax, y: ay };
    } else {
      this.axis = { x: kx, y: ky };
    }
  }

  isDown(a: Action): boolean {
    return this.now.get(a) ?? false;
  }

  justDown(a: Action): boolean {
    return (this.now.get(a) ?? false) && !(this.prev.get(a) ?? false);
  }

  justUp(a: Action): boolean {
    return !(this.now.get(a) ?? false) && (this.prev.get(a) ?? false);
  }

  /** Vecteur de déplacement normalisé (8 directions, diagonales non accélérées). */
  move(): { x: number; y: number } {
    const { x, y } = this.axis;
    const len = Math.hypot(x, y);
    if (len < 0.01) return { x: 0, y: 0 };
    return len > 1 ? { x: x / len, y: y / len } : { x, y };
  }

  /** Oublie l'état courant (après ouverture d'un menu, pour éviter un double déclenchement). */
  consume(a: Action): void {
    this.prev.set(a, true);
  }
}

/** À deux, le joueur 2 n'a encore rien pour jouer (une manette, pas de clavier). */
export const argosSansCommande = (): boolean => manettes().length === 1 && !clavierVu;

export const controls = new Controls(1);
export const controls2 = new Controls(2);
