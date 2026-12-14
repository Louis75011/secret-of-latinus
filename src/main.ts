import Phaser from 'phaser';
import { GAME_W, GAME_H, VERSION } from './config';
import { BootScene } from './scenes/BootScene';
import { WorldScene } from './scenes/WorldScene';
import { UIScene } from './scenes/UIScene';
import { TitleScene, COMMANDES } from './scenes/TitleScene';
import { Salle } from './systems/Salle';
import { Musique } from './audio/Musique';
import { controls } from './input/Controls';
import { GameState } from './systems/GameState';
import { Settings } from './systems/Settings';

const versionEl = document.getElementById('version');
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
  if (Settings.affichage === 'plein') {
    return Math.min(window.innerWidth / GAME_W, window.innerHeight / GAME_H);
  }
  const z = Math.max(1, Math.floor(Math.min((window.innerWidth * dpr) / GAME_W, (window.innerHeight * dpr) / GAME_H) + 1e-6));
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
  game.events.on(Phaser.Core.Events.PRE_STEP, () => controls.update());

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
    toggles: [{ label: "Secousses d'écran", get: () => Settings.secousses, set: (v: boolean) => Settings.set('secousses', v) }],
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
      { title: 'Pause et réglages', text: 'Échap (Start) : pause, volumes, difficulté, commandes, retour au titre.' }
    ]
  });

  // Accès de contrôle (tests automatiques, console).
  Object.assign(window, { __game: game, __gs: GameState, __zoom: calculerZoom, __salle: Salle, __musique: Musique });
  Musique.armer();
}

demarrer();
