Game Design & Technical Document : Project Orichalcum (Action-RPG type Secret of Evermore)
1. Vision et Architecture Technique
1.1 Concept Général
Action-RPG en vue de dessus 3/4 (top-down RPG 16-bit) inspiré de Secret of Evermore. Le joueur incarne un jeune restaurateur d'art et son chien fidèle projetés accidentellement à l'intérieur d'une mémoire artificielle antique (une sphère armillaire d'orichalque), traversant quatre strates civilisationnelles européennes d'Ouest en Est : Occident Celtique, Méditerranée Romaine, Grèce Hellénistique et Confins Orientaux / Byzantins.
1.2 Pile Technique (Stack)
￼ Moteur de jeu : Phaser 3 (WebGL / Canvas 2D, physique Arcade sans gravité).
￼ Langage & Build : TypeScript + Vite.
￼ Cartographie : Tiled (export JSON standard avec calques ⁠Ground⁠, ⁠Walls⁠, ⁠Decor⁠, ⁠Triggers⁠).
￼ Rendu Pixel-Art : Résolution interne native ⁠480x270⁠ (ratio 16:9) mise à l'échelle entière (⁠pixelArt: true⁠, ⁠roundPixels: true⁠).
1.3 Arborescence des fichiers
2. Mécaniques de Jeu Fondamentales
1. Duo Héros / Compagnon :
￼ Déplacement 8 directions. Le compagnon suit le héros à une distance de ⁠40px⁠ avec pathfinding simple.
￼ Bascule de contrôle (⁠Tab⁠) : Permet de contrôler directement le compagnon pour franchir des passages étroits, activer des dalles ou attaquer.
￼ Pistage automatique : À proximité d'un nœud d'ingrédient enfoui, le compagnon court vers le point, aboie/émet un signal visuel et déterre le composant.
2. Jauge d'Endurance et Charge :
￼ Chaque attaque vide la jauge (⁠0%⁠). Elle remonte à ⁠100%⁠ en ⁠1.0s⁠ à ⁠1.4s⁠ selon l'arme.
￼ Frapper avant ⁠100%⁠ applique un multiplicateur de dégâts égal au pourcentage actuel.
￼ Maintenir le bouton d'attaque lorsque la jauge est à ⁠100%⁠ charge une attaque spéciale (Niveau 1 à 4 selon l'évolution de l'arme).
3. Menu en Anneau (⁠RingMenu.ts⁠) :
￼ Touche ⁠Échap⁠ ou ⁠Entrée⁠ : met ⁠WorldScene⁠ en pause et affiche un cercle d'icônes autour du personnage actif.
￼ 4 sous-anneaux : Armes, Alchimie, Objets/Soins, Comportement du compagnon (Agressif, Défensif, Pistage).
4. Alchimie sans Mana :
￼ Consomme des paires d'ingrédients de l'inventaire. Chaque formule possède un niveau (⁠xp⁠ += 10 par lancement, niveau supérieur tous les ⁠100 xp⁠, puissance ⁠+15%⁠ par niveau).
3. Structure et Script des Dialogues d'Introduction
3.1 Architecture JSON des dialogues (⁠src/data/dialogues.json⁠)
Chaque dialogue est structuré sous forme de séquence de répliques déclenchées par ID d'événement ou interaction PNJ, avec support des portraits et des choix binaires.
3.2 Déroulé scénaristique de la séquence d'ouverture (10 premières minutes)
1. Scène 0 (Cinématique courte) : L'atelier de restauration contemporain (palette désaturée, éclairage de lampe). Argos heurte la sphère armillaire ; flash blanc et distorsion géométrique.
2. Scène 1 (Les Marais des Carnutes - Tutoriel de déplacement et combat) : Léo se réveille dans une clairière brumeuse. Tutoriel non-intrusif : déplacement, attaque à la massue de chêne, gestion de la jauge d'endurance face à deux sangliers sauvages.
3. Scène 2 (Pistage) : Argos repère automatiquement un gisement de tourbe sèche. Notification HUD expliquant l'icône d'odorat du compagnon.
4. Scène 3 (Bibracte-des-Brumes) : Arrivée à l'oppidum. Rencontre avec Diviciacos (obtention du mortier d'alchimie et de la Braise de Taranis) et Gobannos (forge de l'Épée longue de bronze).
4. Direction Artistique (Style 16-bit SNES)
4.1 Spécifications Techniques des Actifs Graphiques
￼ Référence esthétique : Secret of Evermore (SNES, 1995) et Illusion of Gaia — textures organiques détaillées, ombrages marqués (dithering léger), contours sombres non noirs (⁠#1a1412⁠ plutôt que ⁠#000000⁠).
￼ Grille de tuiles (Tilesets) : ⁠16x16⁠ pixels par tuile.
￼ Sprites des personnages :
￼ Héros & PNJ : ⁠24x32⁠ pixels (ancrage aux pieds, animations : ⁠idle⁠, ⁠walk_down⁠, ⁠walk_up⁠, ⁠walk_side⁠, ⁠attack⁠, ⁠cast⁠).
￼ Compagnon : ⁠32x24⁠ pixels (4 formes : Loup gris, Molosse d'Épire, Lévrier laconien, Guépard paré d'or).
￼ Boss : ⁠64x64⁠ à ⁠96x96⁠ pixels.
￼ Portraits de dialogue : ⁠64x64⁠ pixels, style illustration pixel-art détaillée encadrée d'une bordure en bronze ciselé.
4.2 Identité Visuelle et Palettes par Univers
Univers
Atmosphère & Éclairage
Palette Principale (Codes Hex)
Architecture & Décors
I. Occident Celtique
Brumeux, humide, sous-bois dense, lumière filtrée verte et ambrée.
Vert mousse #3b5233, Tourbe #4a3728, Bronze oxydé #7a6a4f, Ambre #d98a2b
Huttes rondes en torchis et chaume, palissades en bois, menhirs gravés de spirales, marais.
II. Méditerranée Romaine
Ensoleillé, poussiéreux, contrastes forts, marbre et brique cuite.
Terre cuite #a84a32, Travertin #d8cbb8, Pourpre #6e1e2a, Mercure #9ea8ad
Colonnes doriques, aqueducs en pierre, mosaïques géométriques, braseros, tentes militaires.
III. Grèce Hellénistique
Lumineux, minéral, mer azur, reflets métalliques et blancs éclatants.
Bleu Égée #1f5f8b, Marbre blanc #edeae4, Bronze doré #c59b27, Olive #556b2f
Temples à frontons, miroirs paraboliques, rouages hydrauliques en laiton, amphores.
IV. Confins Orientaux
Crépusculaire, steppes ocres et palais byzantins dorés.
Or byzantin #e0a938, Lapis-lazuli #1d3566, Ocre steppe #9c6b3b, Basalte #262329
Coupoles mosaïquées, astrolabes géants, kourganes funéraires, fresques rupestres.

4.3 Prompts de Génération d'Actifs (Prêts pour générateurs d'images / Pixel-art)
5. Feuille de Route d'Implémentation pour Claude Code
Étape 1 : Socle Moteur et Prototype Géométrique
￼ Initialiser Vite + TypeScript + Phaser 3.
￼ Créer ⁠WorldScene.ts⁠ et ⁠UIScene.ts⁠ avec rendu vectoriel temporaire.
￼ Implémenter ⁠Hero.ts⁠ (mouvement 8 directions, jauge d'endurance, charge) et ⁠Companion.ts⁠ (suivi, bascule ⁠Tab⁠, détection d'ingrédients).
Étape 2 : Systèmes RPG et Interfaces
￼ Intégrer les fichiers JSON (⁠weapons.json⁠, ⁠alchemy.json⁠, ⁠ingredients.json⁠, ⁠dialogues.json⁠).
￼ Coder ⁠RingMenu.ts⁠ (pause du jeu, navigation circulaire, sélection d'armes et lancement de formules alchimiques).
￼ Coder ⁠DialogueSystem.ts⁠ (affichage progressif du texte, portraits, déclenchement d'événements et remise d'objets).
Étape 3 : Intégration de l'Acte I (Vertical Slice)
￼ Charger les cartes Tiled ⁠act1_marsh.json⁠ et ⁠act1_village.json⁠.
￼ Remplacer les primitives graphiques par les spritesheets et tilesets de l'univers celtique.
￼ Implémenter l'IA des ennemis de base (Sanglier, Feu follet) et le combat de boss Cernunnos d'Écorce (mécanique de régénération interrompue par le sort de feu Braise de Taranis).
Étape 4 : Extension aux Actes II, III et IV
￼ Dupliquer la structure des scènes pour les mondes Romain, Grec et Oriental.
￼ Implémenter le changement d'apparence et de compétence passive du compagnon lors des transitions d'actes.