#!/usr/bin/env node
/*
 * Compose l'image de partage 1200x630 (public/img/partage.jpg) à partir d'une capture de jeu réel.
 * Usage : node tools/captures.mjs puis node tools/partage.mjs
 */
import fs from 'fs';
import path from 'path';
import { navigateur, root } from '../tests/lib.mjs';

const dossier = path.join(root, 'tmp-captures/photos');
const b64 = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(dossier, f)).toString('base64');
const html = `<body style="margin:0;width:1200px;height:630px;position:relative;overflow:hidden;background:#1a1412;font-family:'DejaVu Sans',Segoe UI,Arial,sans-serif;color:#edeae4">
<img src="${b64('8-bibracte.png')}" style="position:absolute;right:-330px;top:-120px;height:1000px;image-rendering:pixelated">
<div style="position:absolute;inset:0;background:linear-gradient(90deg,#1a1412 30%,rgba(26,20,18,.78) 58%,rgba(26,20,18,.05))"></div>
<div style="position:absolute;left:60px;top:78px;width:640px">
<div style="font-size:24px;letter-spacing:.3em;color:#c59b27">LA SALLE DE JEUX</div>
<div style="font-size:84px;font-weight:800;letter-spacing:.04em;color:#e0a938;margin-top:26px;line-height:1.02">SECRET<br>OF LATINUS</div>
<div style="font-size:30px;margin-top:22px;color:#d8cbb8">Un restaurateur d'art, son chien et la mémoire d'une sphère armillaire.</div>
<div style="margin-top:34px;display:inline-block;border:2px solid #d98a2b;border-radius:8px;padding:8px 18px;font-size:23px;color:#ffd9a0">Simili de Secret of Evermore &middot; Solo</div>
</div></body>`;
const nav = await navigateur();
const page = await (await nav.newContext({ viewport: { width: 1200, height: 630 } })).newPage();
await page.setContent(html);
await page.waitForTimeout(300);
fs.mkdirSync(path.join(root, "public/img"), { recursive: true });
await page.screenshot({ path: path.join(root, "public/img/partage.jpg"), type: "jpeg", quality: 90 });
await nav.close();
console.log("public/img/partage.jpg écrit");
