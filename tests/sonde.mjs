#!/usr/bin/env node
/* Sonde de débogage : évalue une expression dans la page du jeu. Usage : node tests/sonde.mjs "<expression>" */
import { serveur, navigateur } from './lib.mjs';

const srv = await serveur();
const browser = await navigateur();
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 }, serviceWorkers: 'block' })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
await page.goto(srv.url);
await page.waitForTimeout(2000);
console.log(JSON.stringify(await page.evaluate(process.argv[2]), null, 1));
await browser.close();
srv.close();
