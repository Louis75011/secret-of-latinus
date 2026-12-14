import Phaser from 'phaser';
import { GAME_W, GAME_H, VERSION } from './config';
import { BootScene } from './scenes/BootScene';
import { WorldScene } from './scenes/WorldScene';
import { UIScene } from './scenes/UIScene';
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
    scene: [BootScene, WorldScene, UIScene]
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

  // Accès de contrôle (tests automatiques, console).
  Object.assign(window, { __game: game, __gs: GameState, __zoom: calculerZoom });
}

demarrer();
