import Phaser from 'phaser';
import '@fontsource/press-start-2p/400.css';
import { GAME_W, GAME_H, VERSION } from './config';
import { BootScene } from './scenes/BootScene';
import { WorldScene } from './scenes/WorldScene';
import { UIScene } from './scenes/UIScene';
import { controls } from './input/Controls';
import { GameState } from './systems/GameState';

const versionEl = document.getElementById('version');
if (versionEl) versionEl.textContent = `v${VERSION}`;

/** Zoom entier : le plus grand multiple de 480x270 qui tient dans la fenêtre. */
function zoomEntier(): number {
  return Math.max(1, Math.floor(Math.min(window.innerWidth / GAME_W, window.innerHeight / GAME_H)));
}

async function demarrer(): Promise<void> {
  // La police pixel doit être chargée avant la création des textes Phaser.
  try {
    await document.fonts.load('8px "Press Start 2P"');
  } catch {
    /* repli monospace */
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'jeu',
    width: GAME_W,
    height: GAME_H,
    backgroundColor: '#1a1412',
    pixelArt: true,
    roundPixels: true,
    physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 0 }, debug: false } },
    scale: { mode: Phaser.Scale.NONE, zoom: zoomEntier(), autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [BootScene, WorldScene, UIScene]
  });

  const ajuster = () => game.scale.setZoom(zoomEntier());
  window.addEventListener('resize', ajuster);
  document.addEventListener('fullscreenchange', () => setTimeout(ajuster, 50));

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
  Object.assign(window, { __game: game, __gs: GameState });
}

void demarrer();
