/* Utilitaires communs des contrôles : serveur statique de dist/, Chromium invisible et muet. */
import { createRequire } from 'module';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire('/home/louisrouanet/outils/arx-playwright/package.json');
export const { chromium } = require('playwright');
export const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.json': 'application/json', '.woff2': 'font/woff2', '.ogg': 'audio/ogg'
};

export async function serveur(dossier = 'dist') {
  const base = path.join(root, dossier);
  const srv = http.createServer((req, res) => {
    const file = path.join(base, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!file.startsWith(base) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((r) => srv.listen(0, r));
  return { url: 'http://localhost:' + srv.address().port + '/', close: () => srv.close() };
}

/** Chromium sans fenêtre et sans son (jamais un onglet visible). */
export async function navigateur() {
  const dir = '/home/louisrouanet/.cache/ms-playwright';
  const exe = fs.readdirSync(dir).filter((d) => d.startsWith('chromium_headless_shell'))[0];
  return chromium.launch({
    executablePath: dir + '/' + exe + '/chrome-headless-shell-linux64/chrome-headless-shell',
    args: ['--mute-audio']
  });
}

/** Depuis l écran-titre : « Nouvelle partie » (première entrée), puis laisse démarrer la scène d ouverture. */
export async function nouvellePartie(page) {
  await page.waitForTimeout(1500);
  await page.keyboard.press("Space");
  await page.waitForTimeout(1800);
}
