import Phaser from 'phaser';
import { GAME_W, GAME_H, VERSION } from './config';
import { BootScene } from './scenes/BootScene';
import { WorldScene } from './scenes/WorldScene';
import { UIScene } from './scenes/UIScene';
import { TitleScene, COMMANDES } from './scenes/TitleScene';
import { Salle } from './systems/Salle';
import { Musique } from './audio/Musique';
import { controls, controls2, duo } from './input/Controls';
import { GameState } from './systems/GameState';
import { Settings } from './systems/Settings';

declare global {
  interface Window {
    /** tactile.js (commun à la salle de jeux) : croix et boutons à l'écran. */
    Tactile?: { init(options: unknown): void; readonly on: boolean };
  }
}

const versionEl =document.getElementById('version');
if (versionEl) versionEl.textContent = `v${VERSION}`;

/**
 * Zoom du canevas (taille CSS = 480 * zoom), calculé en pixels PHYSIQUES :
 *  - « Net » : multiple entier de 480x270 en pixels de l'écran, donc chaque pixel du jeu couvre un nombre
 *    entier de pixels physiques même avec la mise à l'échelle de Windows (125 %, 150 %...) ;
 *    la taille CSS vaut alors 480 * z / devicePixelRatio, des bandes sombres entourent l'image ;
 *  - « Plein cadre » : agrandit au maximum la fenêtre, proportions gardées (Steam Deck, 1280x800).
 */
export function calculerZoom(): number {
  const dpr = window.devicePixelRatio || 1;
  // Place laissée au jeu : la fenêtre, moins la bande de commandes tactiles quand elle est affichée en portrait.
  const cadre = document.getElementById('jeu');
  const largeur = cadre?.clientWidth || window.innerWidth;
  const hauteur = cadre?.clientHeight || window.innerHeight;
  // Au toucher (téléphone, tablette), l'écran est petit : on agrandit au maximum, même sans zoom entier.
  const tactile = !!window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (Settings.affichage === 'plein' || tactile) {
    return Math.min(largeur / GAME_W, hauteur / GAME_H);
  }
  const z = Math.max(1, Math.floor(Math.min((largeur * dpr) / GAME_W, (hauteur * dpr) / GAME_H) + 1e-6));
  return z / dpr;
}

function demarrer(): void {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'jeu',
    width: GAME_W,
    height: GAME_H,
    backgroundColor: '#1a1412',
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
    scale: { mode: Phaser.Scale.NONE, zoom: calculerZoom() },
    scene: [BootScene, TitleScene, WorldScene, UIScene]
  });

  const ajuster = () => game.scale.setZoom(calculerZoom());
  window.addEventListener('resize', ajuster);
  document.addEventListener('fullscreenchange', () => setTimeout(ajuster, 50));
  Settings.onChange(ajuster);

  controls.attach();
  controls2.attach();
  game.events.on(Phaser.Core.Events.PRE_STEP, () => {
    controls.update();
    controls2.update();
  });

  // Écrans tactiles : croix glissante à gauche, boutons à droite (tactile.js commun à la salle de jeux),
  // transformés en touches du clavier, donc lus par `controls` comme le reste. Menu Pause : bouton du socle.
  window.Tactile?.init({
    keys: { l: 'KeyA', r: 'KeyD', u: 'KeyW', d: 'KeyS' },
    cols: 3,
    buttons: [
      { id: 'f', label: 'RETOUR', code: 'Backspace', at: '1/1' },
      { id: 'c', label: 'ARGOS', code: 'Tab', at: '1/2' },
      { id: 'e', label: 'ACTION', code: 'KeyE', at: '1/3' },
      { id: 'b', label: 'ANNEAU', code: 'Enter', at: '2/2' },
      { id: 'a', label: 'COUP', code: 'Space', at: '2/3' }
    ],
    active: () => true
  });
  // Un toucher sur l'image vaut « action / valider » (tourner une page de dialogue, parler, flairer).
  controls.attachToucher(document.getElementById('jeu'));

  // Plein écran : touche F.
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyF' && !e.repeat) {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen?.();
    }
  });

  // Bouton plein écran (même effet que la touche F) ; le focus revient au jeu pour ne pas capter Espace.
  document.getElementById('plein-ecran')?.addEventListener('click', (e) => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
    (e.currentTarget as HTMLElement).blur();
  });

  // Le bouton n'apparaît que quelques secondes quand la souris bouge (il ne masque pas l'interface du jeu).
  const boutonPlein = document.getElementById('plein-ecran');
  let minuteurBouton = 0;
  window.addEventListener('mousemove', () => {
    boutonPlein?.classList.add('visible');
    window.clearTimeout(minuteurBouton);
    minuteurBouton = window.setTimeout(() => boutonPlein?.classList.remove('visible'), 2500);
  });

  // Installation hors ligne (PWA) : service worker réseau d'abord, en production seulement.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => void navigator.serviceWorker.register('sw.js').catch(() => undefined));
  }

  // Menu commun de la salle de jeux (pause, volumes, difficulté, commandes, retour au titre).
  const enJeu = () => game.scene.isActive('UIScene') && game.scene.isActive('WorldScene') || game.scene.isPaused('WorldScene');
  const ui = () => (game.scene.isActive('UIScene') ? (game.scene.getScene('UIScene') as UIScene) : null);
  const monde = () => game.scene.getScene('WorldScene') as WorldScene;
  Salle.init({
    id: 'secret-of-latinus',
    music: true,
    sfx: true,
    onVolume: (v: { music: number; sfx: number }) => window.dispatchEvent(new CustomEvent('latinus-volume', { detail: v })),
    difficulty: true,
    onDifficulty: () => undefined,
    toggles: [
      { label: 'Deux joueurs (Argos au joueur 2)', get: () => duo.actif, set: (v: boolean) => (duo.actif = v) },
      { label: "Secousses d'écran", get: () => Settings.secousses, set: (v: boolean) => Settings.set('secousses', v) }
    ],
    controls: COMMANDES.map(([a, k, p]) => [a, k, p || '-']),
    onPause: () => ui()?.pauseSalle(),
    onResume: () => ui()?.reprendreSalle(),
    onTitle: () => {
      if (game.scene.isActive('WorldScene') || game.scene.isPaused('WorldScene')) monde().sauver(false);
      game.scene.stop('UIScene');
      game.scene.stop('WorldScene');
      game.scene.start('TitleScene');
    },
    canTitle: () => enJeu(),
    onLeave: () => {
      if (enJeu()) monde().sauver(false);
    },
    leaveWarning: 'La partie est sauvegardée automatiquement aux grandes étapes ; ce qui suit la dernière étape sera perdu.',
    canOpenByKey: () => !!ui()?.peutPause(),
    canOpenByPad: () => !!ui()?.peutPause(),
    saveKeys: ['latinus_*'],
    records: () => [
      ['Sangliers vaincus', String(Salle.stat('sangliers'))],
      ['Formules lancées', String(Salle.stat('formules'))]
    ],
    guide: () => [
      { title: 'Se déplacer et frapper', text: 'ZQSD ou les flèches pour marcher (stick gauche à la manette). Espace frappe ; maintenu, il charge le coup.' },
      { title: 'Argos, votre chien', text: 'Tab (Select) vous fait diriger Argos. Il flaire les gisements, se glisse sous les haies et mord les bêtes.' },
      { title: "L'anneau", text: "Entrée (Y) ouvre le menu en anneau : armes, formules d'alchimie, objets et comportement d'Argos." },
      { title: 'À deux', text: 'Menu Pause, « Deux joueurs » : le second dirige Argos, avec la 2e manette ou les flèches (Maj droite mord, la touche ! creuse).' },
      { title: 'Au toucher', text: 'Croix à gauche, boutons à droite : COUP, ACTION, ANNEAU, ARGOS (bascule) et RETOUR. Toucher l\'image vaut ACTION. En paysage et en plein écran (coin haut droit), l\'image est plus grande.' },
      { title: 'Pause et réglages', text: 'Échap (Start) : pause, volumes, difficulté, commandes, retour au titre.' }
    ]
  });

  // Accès de contrôle (tests automatiques, console).
  Object.assign(window, { __game: game, __gs: GameState, __zoom: calculerZoom, __salle: Salle, __musique: Musique });
  Musique.armer();
}

demarrer();
