#!/usr/bin/env python3
"""Ajoute la carte et les légendes de Secret of Latinus au portail (idempotent). Usage : python3 tools/portail_patch.py"""
import os

portail = os.path.expanduser("~/Projets/jeux/portail_jeux")
p = os.path.join(portail, "index.html")
s = open(p, encoding="utf8").read()
if "secret-of-latinus" in s:
    print("carte déjà présente")
else:
    carte = '''
  <li style="--accent: #d98a2b">
    <a class="card" href="https://secret-of-latinus.vercel.app">
      <div class="art" aria-hidden="true"><img src="img/secret-of-latinus/vignette.jpg" width="640" height="360" alt=""></div>
      <div class="body">
        <h3>Secret of Latinus</h3>
        <p class="genre">Simili de Secret of Evermore (Super Nintendo, 1995), en vue de dessus</p>
        <p class="text">Léo, restaurateur d'art, et son chien Argos traversent le marais des Carnutes et Bibracte-des-Brumes : pistage, alchimie sans mana, menu en anneau. Sauvegarde automatique, musique composée par le code.</p>
        <div class="tags"><span>Solo</span><span>Manette</span><span>Clavier</span></div>
        <div class="play">Jouer</div>
      </div>
    </a>
    <button type="button" class="show" data-game="secret-of-latinus" aria-haspopup="dialog" aria-label="Présentation de Secret of Latinus">Présentation</button>
    <a class="local" data-folder="secret-of-latinus" hidden>Copie locale</a>
  </li>
'''
    marqueur = '<a class="local" data-folder="arx-vigilia-custodia-civitatis" hidden>Copie locale</a>\n  </li>\n'
    assert s.count(marqueur) == 1, "marqueur introuvable"
    s = s.replace(marqueur, marqueur + carte)
    s = s.replace("Mosaïque des onze jeux", "Mosaïque des douze jeux")
    s = s.replace("partage.jpg?v=7", "partage.jpg?v=8")
    open(p, "w", encoding="utf8").write(s)
    print("carte ajoutée")

p = os.path.join(portail, "img/photos.js")
s = open(p, encoding="utf8").read()
if '"secret-of-latinus"' in s:
    print("légendes déjà présentes")
else:
    legendes = [
        "Écran titre : nouvelle partie, continuer, options, commandes et crédits",
        "L'atelier de restauration : la sphère armillaire d'orichalque s'éveille",
        "Le marais des Carnutes : Léo et Argos, son chien, au réveil",
        "Un sanglier dans le marais : Léo frappe, Argos mord",
        "Diviciacos, le druide, sur le seuil de Bibracte",
        "Gobannos, le forgeron, et son enclume chaude",
        "Le menu en anneau : armes, alchimie, objets et comportement d'Argos",
        "Bibracte-des-Brumes : huttes de chaume sous la palissade",
        "Le menu Pause commun de la salle de jeux",
    ]
    bloc = ',\n  "secret-of-latinus": [\n' + ",\n".join('    "%s"' % l.replace('"', '\\"') for l in legendes) + "\n  ]\n};"
    fin = s.rstrip()
    assert fin.endswith("\n  ]\n};"), "fin de photos.js inattendue"
    s = fin[: -len("\n};")] + bloc[0:] + "\n"
    open(p, "w", encoding="utf8").write(s)
    print("légendes ajoutées")
