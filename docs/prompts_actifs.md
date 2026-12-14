# Prompts d'images pour Gemini (assets pixel-art optionnels)

Le jeu dessine déjà tout par code au démarrage (sprites, portraits, tuiles, cadres, icônes). Ce fichier sert à **remplacer** ces dessins par de vrais PNG, un par un, sans toucher au code :

1. Générer l'image avec Gemini (prompts ci-dessous), la nettoyer si besoin (fond transparent, pas d'anti-crénelage).
2. La déposer dans `public/assets/portraits/` ou `public/assets/sprites/`.
3. La déclarer dans `public/assets/manifest.json` (format plus bas). Au démarrage, une texture déclarée l'emporte sur le dessin par code de même nom.

Règles communes à tous les prompts : pixel-art 16-bit façon Super Nintendo (1995), **sans anti-crénelage**, aucun dégradé lisse, contour sombre brun-noir `#1a1412` (jamais du noir pur), éclairage par le haut-gauche, fond transparent, aucune écriture dans l'image, aucun filigrane.

## Palette de l'acte I (univers celte)

| Rôle | Couleur |
|---|---|
| Mousse | `#3b5233` |
| Tourbe | `#4a3728` |
| Bronze | `#7a6a4f` |
| Ambre | `#d98a2b` |
| Contour | `#1a1412` |
| Os, lin | `#d8cbb8` |

Les trois autres univers (pour plus tard) : Rome (terre `#a84a32`, travertin `#d8cbb8`, pourpre `#6e1e2a`, mercure `#9ea8ad`), Grèce (égée `#1f5f8b`, marbre `#edeae4`, bronze doré `#c59b27`, olive `#556b2f`), Orient (or `#e0a938`, lapis `#1d3566`, ocre `#9c6b3b`, basalte `#262329`).

## 1. Portraits 64 x 64 (quatre personnages)

Format demandé : un PNG carré de 64 x 64 pixels par personnage, buste de face ou de trois quarts, cadre doré fin compris ou non (le jeu ajoute son propre cadre en bronze et or si l'image n'en a pas).

Gabarit commun : « Pixel-art portrait, 64x64 pixels, 16-bit Super Nintendo style, no anti-aliasing, limited palette of 16 colors, dark brown outline (#1a1412), soft top-left lighting, transparent background, bust of <PERSONNAGE>, expressive face readable at small size. Palette: moss green #3b5233, peat brown #4a3728, bronze #7a6a4f, amber #d98a2b, bone #d8cbb8. »

- **Léo** (`leo`) : jeune restaurateur d'art d'une trentaine d'années, cheveux châtains en désordre, blouse de travail beige tachée de pigments, loupe de restaurateur relevée sur le front, regard curieux et un peu inquiet. Accent ambre.
- **Argos** (`argos`) : chien-loup gris à poil dru, oreilles dressées, museau clair, collier de cuir brun orné d'une petite plaque de bronze, regard fidèle et vif. Palette grise (`#7d7f80`, `#9ea8ad`).
- **Diviciacos** (`diviciacos`) : druide âgé, longue barbe blanche, cheveux gris tressés, couronne de gui, capuchon de lin écru, yeux clairs et calmes, visage creusé. Accent vert mousse.
- **Gobannos** (`gobannos`) : forgeron gaulois massif, moustache rousse tombante, cheveux roux attachés, tablier de cuir, torse large, reflets de braise ambre sur le visage. Accent ambre.

Noms de fichiers : `public/assets/portraits/leo.png`, `argos.png`, `diviciacos.png`, `gobannos.png`. Déclaration : `"portraits": ["leo", "argos", "diviciacos", "gobannos"]`. Les médaillons de 16 x 16 du HUD restent dessinés par code.

## 2. Tileset celte 16 x 16

Une planche de tuiles de 16 x 16 pixels, alignées sur une grille sans marge, au moins 8 colonnes :

« Pixel-art tileset sheet, 16x16 pixel tiles on a strict grid with no gaps, 16-bit Super Nintendo top-down RPG style, no anti-aliasing, dark brown outline #1a1412, top-left lighting, Celtic Iron Age marshland and Gaulish hillfort, palette moss green #3b5233, peat brown #4a3728, bronze #7a6a4f, amber #d98a2b, bone #d8cbb8, water blue-grey. Tiles: 4 grass variants with tufts, 2 peat mud, 2 dirt path with edges, 4 shallow marsh water frames (animated ripple), reed border, oak tree trunk base, oak canopy (2x2 tiles), thatched roundhouse wall, thatched roof edge, wooden palisade (horizontal and vertical), wooden gate, standing menhir stone, burial mound, stone slab pressure plate, fallen log, mushroom ring. »

À réduire à une planche PNG et à lister dans le manifeste quand le chargement par planche sera branché (le sol actuel est tracé par code dans `src/art/tiles.ts`, 1200 x 540 px).

## 3. Feuilles de sprites

Chaque personnage est une feuille horizontale de 4 images : 0 repos, 1 et 2 pas de marche, 3 rebond (course). Vue de dessus en trois quarts, tourné vers la droite (le jeu retourne l'image pour la gauche).

« Pixel-art sprite sheet, 4 frames in a single horizontal row, transparent background, 16-bit Super Nintendo style, no anti-aliasing, dark brown outline #1a1412, top-left lighting, three-quarter top-down view facing right. Frame 1 idle, frames 2 and 3 walk cycle, frame 4 run bounce. »

- **Léo** (`hero`) : 4 images de **24 x 32** pixels, soit une feuille de 96 x 32. Jeune restaurateur en blouse beige, pantalon brun, bottes, loupe frontale. Fichier `public/assets/sprites/hero.png`.
- **Argos** (`dog`) : 4 images de **32 x 24** pixels, soit 128 x 24. Chien-loup gris, collier brun et plaque de bronze, queue relevée. Fichier `dog.png`.
- **Sanglier** (`boar`) : 4 images de **28 x 20** pixels, soit 112 x 20. Sanglier brun-noir hirsute, défenses claires, dos à soies dressées. Fichier `boar.png`.

Déclaration dans `public/assets/manifest.json` :

```json
{
  "portraits": ["leo", "argos", "diviciacos", "gobannos"],
  "sprites": [
    { "key": "hero", "file": "hero.png", "w": 24, "h": 32 },
    { "key": "dog", "file": "dog.png", "w": 32, "h": 24 },
    { "key": "boar", "file": "boar.png", "w": 28, "h": 20 }
  ]
}
```

Le champ facultatif `"audio": ["titre", "marais"]` déclare de la même façon des fichiers `public/assets/audio/<thème>.ogg` qui remplacent la musique procédurale du thème correspondant.

## 4. Autres éléments (même consigne de style)

- **Druide** (`npc_druide`) et **forgeron** (`npc_forgeron`) en pied, 24 x 32, immobiles.
- **Décors** : chêne (`tree`), hutte ronde (`hut`), menhir (`menhir`), tumulus (`mound`), dalle de pression (`plate`).
- **Icônes d'objets** 16 x 16 : massue, épée, braise, baume, fumée, miel, mortier, gui, cire, tourbe, résine.

Livrer chaque élément en PNG transparent, à l'échelle 1:1 (aucun agrandissement), puis vérifier l'absence de pixels semi-transparents.
