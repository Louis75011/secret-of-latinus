# Secret of Latinus

**[Jouer en ligne](https://secret-of-latinus.vercel.app)** : https://secret-of-latinus.vercel.app

Action-RPG 16-bit en vue de dessus, **simili de Secret of Evermore** (Super Nintendo, 1995). Léo, jeune restaurateur d'art, et son chien Argos sont projetés dans la mémoire d'une sphère armillaire d'orichalque et remontent quatre strates de l'Europe antique, d'Occident en Orient. L'acte I (marais des Carnutes et Bibracte-des-Brumes) est jouable.

**Un ou deux joueurs.** En solo, on dirige Léo, et Argos, le chien, est piloté par l'ordinateur ; la touche Tab donne la main à Argos (trou de haie, dalle de pression, morsure, pistage). À deux (menu Pause ou Options, « Deux joueurs »), le second joueur dirige Argos : la caméra cadre les deux, aucun ne sort de l'écran, et celui qui tombe se relève au bout de 8 secondes près de l'autre. Léo garde les dialogues, les armes, l'alchimie et l'anneau.

Version 1.2.0. Clavier, manette (Steam Deck compris) ou écran tactile (croix et boutons, comme les autres jeux de la salle), plein écran avec F, installable comme application (PWA). Fait avec Vite, TypeScript et Phaser 3.90, en 480 x 270 pixels natifs avec zoom entier (rendu net, sans flou). Tout le graphisme et tout le son sont produits par du code : aucun fichier image ou audio n'est nécessaire pour jouer.

## Principe

- **Duo héros / compagnon** : Argos suit Léo à 40 px (suivi par la traîne du meneur).
- **Jauge d'endurance** : chaque coup la vide ; frapper avant 100 % ne porte qu'une fraction du coup. À 100 %, maintenir la touche charge une attaque spéciale (niveau 1 à 4 selon l'arme).
- **Pistage** : quand Argos flaire un ingrédient enfoui (icône FLAIR), il court, aboie et le déterre.
- **Alchimie sans mana** : chaque formule consomme une paire d'ingrédients, gagne 10 xp par lancer, un niveau tous les 100 xp, +15 % de puissance par niveau.
- **Menu en anneau** : quatre sous-anneaux (Armes, Alchimie, Objets, Comportement d'Argos), le monde en pause.
- **Sauvegarde automatique** à chaque jalon (réveil, arrivée à Bibracte, rencontre de Diviciacos, dalle, cache de miel, épée forgée) ; « Continuer » depuis l'écran-titre. La partie est stockée dans le navigateur (`latinus_sauvegarde`).
- **Difficulté** (menu commun de la salle de jeux) : facile (dégâts subis x 0,6, bêtes à 70 % de résistance), normal, difficile (dégâts subis x 1,5, bêtes à 140 %).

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
| Pause (menu commun : volumes, difficulté, commandes) | Échap | Start |
| Plein écran | F | - |
| Joueur 2 : marcher | Flèches (sans manette) | 2e manette |
| Joueur 2 : mordre / creuser | Maj droite ou Pavé 0 / touche ! ou Pavé . | A de la 2e manette |

Manettes à deux : la première à Léo, la seconde à Argos ; avec une seule manette et un clavier, elle va à Argos et Léo se joue au clavier (sans clavier, comme sur Steam Deck, elle reste à Léo et il en faut une seconde pour Argos) ; sans manette, le clavier est partagé (Léo sur ZQSD, Argos sur les flèches). Au toucher, le second joueur a besoin d'une manette ou d'un clavier.

Au toucher : croix glissante à gauche, boutons RETOUR, ARGOS (bascule), ACTION, ANNEAU et COUP à droite ; toucher l'image vaut ACTION ; le bouton de pause du socle est en haut à gauche, le plein écran en haut à droite. Tenir le téléphone en paysage donne une image bien plus grande.

Le clavier est lu par position physique : ZQSD sur AZERTY correspond à WASD sur QWERTY. La manette retenue est la première réellement branchée.

## Lancement local

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # vérification TypeScript puis dist/
npm run preview    # sert dist/ sur http://localhost:4173
```

## Contrôles automatisés

Tous les tests tournent dans un Chromium invisible et muet (Playwright, `--mute-audio`) : rien ne s'ouvre, aucun son n'est émis.

```bash
npm run build
node tests/nettete.mjs                 # zoom entier, texte à 3 couleurs, 8 combinaisons de taille et de densité
node tests/parcours.mjs                # titre, options, clavier, manette simulée, souris, sauvegarde, pause, difficulté
node tests/mobile.mjs                  # téléphone en portrait et en paysage : croix, boutons, titre au doigt, pause
node tests/duo.mjs                     # deux joueurs : clavier partagé, une et deux manettes, laisse, relève
node tests/audio_regles.mjs            # règles de volume : geste initial, dialogue, pause, perte du focus
node tools/verifier_audio.mjs          # rendu hors ligne de chaque thème (silence, NaN, pic, boucle) + WAV dans tmp-audio/
node tests/vues.mjs tmp-captures/v     # captures d'écran de référence
```

## Structure

```
index.html                  page unique, version affichée en bas à droite
socle.js                    menu commun de la salle de jeux (copie de ~/Projets/jeux/socle.js, à ne pas modifier ici)
manifest.webmanifest, sw.js, icons/   installation (PWA), service worker réseau d'abord
vite.config.ts, tsconfig.json, vercel.json
docs/evermore_antiquity_gdd.md   GDD d'origine
docs/prompts_actifs.md           prompts Gemini pour remplacer les dessins par code par de vrais PNG
public/assets/manifest.json      portraits, sprites et thèmes audio optionnels qui remplacent le code
public/assets/fonts/             police bitmap générée (tools/make_font.mjs)
src/
  main.ts                   jeu Phaser 480x270, zoom entier, plein écran, branchement du menu commun
  config.ts                 version, palettes des quatre univers
  art/                      tout le dessin par code : sprites, portraits, tuiles, interface, titre, sphère armillaire
  audio/synth.ts            voix, séquenceur et bruitages WebAudio ; audio/Musique.ts : moteur, volumes, thèmes
  data/                     alchemy, dialogues, ingredients, items, weapons, music (partitions) en JSON
  input/Controls.ts         clavier + manette unifiés
  scenes/                   BootScene, TitleScene (titre, options, commandes, crédits), WorldScene, UIScene
  entities/                 Character, Hero (Léo), Companion (Argos), Boar (sanglier)
  systems/                  GameState, DialogueSystem, Save, Settings, Salle (pont vers socle.js), data
  ui/                       Text (police bitmap), Pixel, RingMenu
tests/, tools/              contrôles automatisés et générateurs (police, partitions)
```

## Écrire un dialogue (`src/data/dialogues.json`)

Le fichier a trois blocs : `speakers`, `npcs` et `dialogues`.

```json
{
  "speakers": {
    "leo": { "name": "Léo", "color": "#d98a2b", "portrait": "#c47a3a" }
  },
  "npcs": {
    "diviciacos": [
      { "if": "!met_diviciacos", "dialogue": "diviciacos_rencontre" },
      { "dialogue": "diviciacos_repete" }
    ]
  },
  "dialogues": {
    "diviciacos_rencontre": {
      "mood": "atelier",
      "lines": [
        { "speaker": "diviciacos", "text": "Un étranger aux habits étranges.", "events": [{ "type": "set_flag", "flag": "met_diviciacos" }] },
        { "speaker": "leo", "text": "Vous savez ce qui m'arrive ?", "choice": {
          "options": [
            { "label": "Aidez-moi à rentrer.", "next": "diviciacos_aide" },
            { "label": "Je n'ai besoin de personne." }
          ]
        } }
      ]
    }
  }
}
```

- `speakers` : nom affiché, couleur du nom, et couleur de repli du portrait (le portrait `portrait_<id>` dessiné par code ou fourni en PNG est utilisé en priorité).
- `npcs` : pour chaque personnage parlant, la première règle dont la condition `if` est vraie gagne ; `!drapeau` signifie « drapeau non posé ». Sans `if`, la règle est la règle par défaut.
- `dialogues` : une suite de `lines` ; `mood` facultatif (`atelier` affiche la sphère armillaire derrière le dialogue) ; `next` sur une réplique enchaîne sur un autre dialogue.
- `events` d'une réplique ou d'une option de choix : `give_item`, `give_ingredient`, `give_weapon`, `learn_formula`, `set_flag`, `notify`, `flash`.
- Un drapeau cité dans `src/systems/Save.ts` (`JALONS`) déclenche une sauvegarde automatique à la fin du dialogue.

## Licence

MIT, voir `LICENSE`. © 2026 Louis Rouanet (arx-systema.fr).
