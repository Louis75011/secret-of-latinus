# Secret of Latinus - prototype

Action-RPG 16-bit en vue de dessus, simili de **Secret of Evermore** (SNES, 1995). Un jeune restaurateur d'art, Léo, et son chien Argos sont projetés dans la mémoire d'une sphère armillaire d'orichalque et remontent quatre strates de l'Europe antique, d'Occident en Orient.

Titre de travail. Version 0.1.0 : prototype géométrique (étapes 1 et 2 de la feuille de route du GDD, `docs/evermore_antiquity_gdd.md`). Jouer en ligne : à venir.

## Principe

- **Duo héros / compagnon** : Argos suit Léo à 40 px (suivi par la traîne du meneur). Tab donne la main à Argos : trou de haie, dalle de pression, morsure.
- **Jauge d'endurance** : chaque coup la vide ; frapper avant 100 % ne porte qu'une fraction du coup. À 100 %, maintenir la touche charge une attaque spéciale (niveau 1 à 4 selon l'arme).
- **Pistage** : quand Argos flaire un ingrédient enfoui (icône FLAIR), il court, aboie et le déterre.
- **Alchimie sans mana** : chaque formule consomme une paire d'ingrédients, gagne 10 xp par lancer, un niveau tous les 100 xp, +15 % de puissance par niveau.
- **Menu en anneau** : quatre sous-anneaux (Armes, Alchimie, Objets, Comportement d'Argos), le monde en pause.

## Commandes

| Action | Clavier | Manette |
|---|---|---|
| Se déplacer (8 directions) | ZQSD (AZERTY) ou WASD (QWERTY), flèches | Stick gauche, croix |
| Frapper / maintenir pour charger | Espace ou J | A |
| Parler, creuser (Argos dirigé) | E (Espace près d'un personnage) | A |
| Diriger Léo ou Argos | Tab | Select ou LB |
| Menu en anneau | Entrée | Y |
| Anneau : tourner / changer d'anneau | Gauche-droite / haut-bas | Croix ou stick |
| Valider / fermer | Espace / Échap ou Entrée | A / B ou Y |
| Pause | Échap | Start |
| Plein écran | F | - |

Le clavier est lu par position physique : ZQSD sur AZERTY correspond à WASD sur QWERTY. La manette retenue est la première réellement branchée (Steam Deck).

## Lancement local

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # vérification TypeScript puis dist/
npm run preview    # sert dist/ sur http://localhost:4173
```

## Structure

```
index.html                  page unique, version affichée en bas à droite
vite.config.ts, tsconfig.json, vercel.json
docs/evermore_antiquity_gdd.md   GDD d'origine
public/assets/              tilesets, sprites, portraits, maps (Tiled) - étape 3
src/
  main.ts                   jeu Phaser 480x270, zoom entier, plein écran
  config.ts                 version, palettes des quatre univers, police
  input/Controls.ts         clavier + manette unifiés
  scenes/BootScene.ts       textures géométriques provisoires
  scenes/WorldScene.ts      marais des Carnutes et Bibracte-des-Brumes (tracé provisoire)
  scenes/UIScene.ts         HUD, notifications, pause provisoire
  entities/Character.ts     base commune (jauge, dégâts, suivi par traîne)
  entities/Hero.ts          Léo : attaques et charge
  entities/Companion.ts     Argos : suivi, comportements, pistage
  entities/Boar.ts          sanglier de tutoriel
  systems/GameState.ts      inventaire, armes, formules, drapeaux, bus d'événements
  systems/DialogueSystem.ts texte progressif, portraits, choix, événements
  systems/data.ts           types des données
  ui/RingMenu.ts            menu en anneau
  data/                     weapons, alchemy, ingredients, items, dialogues (JSON)
```

## Déploiement

Vercel : import du dépôt, aucun réglage (`vercel.json` fixe `npm run build` et `dist/`). Chaque poussée sur `main` redéploie.

## Pistes d'évolution

- Étape 3 : cartes Tiled `act1_marsh.json` et `act1_village.json`, spritesheets celtiques, Feu follet, boss Cernunnos d'Écorce (régénération coupée par la Braise de Taranis).
- Étape 4 : actes II à IV (Rome, Grèce, Orient), métamorphose d'Argos à chaque acte (Molosse d'Épire, Lévrier laconien, Guépard paré d'or).
- Salle de jeux : menu Pause commun (`socle.js`), PWA hors ligne, photos du portail.

## Licence

MIT - Louis Rouanet, [arx-systema.fr](https://arx-systema.fr).
