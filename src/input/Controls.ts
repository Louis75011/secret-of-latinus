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
 */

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

const PREVENT = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace']);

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

  attach(): void {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener('keydown', (e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (!e.repeat) this.tapped.add(e.code);
      this.keys.add(e.code);
      this.padActive = false;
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
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
    return pads.find((p): p is Gamepad => !!p && p.connected) ?? null;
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
      let down = KEYMAP[a].some((k) => this.keys.has(k) || this.tapped.has(k));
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

export const controls = new Controls();
