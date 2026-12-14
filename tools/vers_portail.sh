#!/usr/bin/env bash
# Convertit les captures (tools/captures.mjs) en images du portail : 1280x720, 480x270, vignette 640x360.
# L ordre est celui de la fiche Présentation (légendes dans portail_jeux/img/photos.js).
cd "$(dirname "$0")/.." || exit 1
src="tmp-captures/photos"
dst="${1:-$HOME/Projets/jeux/portail_jeux/img/secret-of-latinus}"
mkdir -p "$dst"
order=(1-titre 2-atelier 3-marais 6-combat 4-diviciacos 5-gobannos 7-anneau 8-bibracte 9-pause)
for i in 0 1 2 3 4 5 6 7 8; do
  n=$((i + 1))
  convert "$src/${order[$i]}.png" -resize 1280x720! -quality 82 "$dst/$n.jpg"
  convert "$src/${order[$i]}.png" -resize 480x270! -quality 80 "$dst/v$n.jpg"
done
convert "$src/8-bibracte.png" -resize 640x360! -quality 82 "$dst/vignette.jpg"
ls "$dst" | wc -l
