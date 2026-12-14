#!/usr/bin/env node
/*
 * Écrit src/data/music.json : les partitions des cinq thèmes (titre, atelier, marais, Bibracte, combat).
 * Les mélodies sont écrites à la main ici ; les basses et arpèges sont dérivés des accords.
 * Notation : « NOTE:durée » (durée en doubles-croches, 16 par mesure), « - » = silence ; accords « Am », « F », « E »...
 * Le script vérifie que chaque piste fait exactement mesures x 16 pas.
 * Usage : node tools/make_music.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const NOMS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };

const midi = (nom, oct) => 12 * (oct + 1) + PC[nom];
const nom = (m) => NOMS[m % 12] + (Math.floor(m / 12) - 1);

/** « Am » -> { racine: 'A', mineur: true }. */
function accord(sym) {
  const m = /^([A-G][b#]?)(m?)$/.exec(sym);
  if (!m) throw new Error('accord inconnu ' + sym);
  return { racine: m[1], mineur: m[2] === 'm' };
}

/** Basse dérivée des accords : motif [[degré, durée]] répété à chaque mesure (R racine, V quinte, O octave, - silence). */
function basse(accords, motif, oct = 2) {
  const out = [];
  for (const sym of accords) {
    const a = accord(sym);
    const r = midi(a.racine, oct);
    for (const [d, n] of motif) {
      if (d === '-') out.push(`-:${n}`);
      else out.push(`${nom(d === 'R' ? r : d === 'V' ? r + 7 : r + 12)}:${n}`);
    }
  }
  return out.join(' ');
}

/** Arpège : degrés 0 racine, 1 tierce, 2 quinte, 3 octave. */
function arpege(accords, degres, duree, oct = 4) {
  const out = [];
  for (const sym of accords) {
    const a = accord(sym);
    const r = midi(a.racine, oct);
    const dec = [0, a.mineur ? 3 : 4, 7, 12];
    for (const d of degres) out.push(`${nom(r + dec[d])}:${duree}`);
  }
  return out.join(' ');
}

const THEMES = {
  titre: {
    nom: 'Titre',
    bpm: 72,
    reverb: 0.5,
    echo: 0.25,
    accords: ['Am', 'F', 'C', 'G', 'Am', 'F', 'E', 'Am'],
    pistes: (ac) => [
      { id: 'nappe', voix: 'nappe', gain: 0.075, accords: ac },
      { id: 'basse', voix: 'basse', gain: 0.34, notes: basse(ac, [['R', 8], ['V', 4], ['R', 4]]) },
      { id: 'arpege', voix: 'arpege', gain: 0.075, notes: arpege(ac, [0, 1, 2, 1, 0, 1, 2, 1], 2) },
      {
        id: 'melodie', voix: 'lead', gain: 0.16,
        notes: [
          'E5:4 -:2 C5:2 D5:4 E5:4',
          'F5:6 E5:2 C5:4 A4:4',
          'G4:4 C5:4 E5:4 G5:4',
          'F5:6 D5:2 B4:4 -:4',
          'E5:4 -:2 C5:2 D5:4 E5:4',
          'F5:4 A5:4 G5:4 E5:4',
          'E5:6 G#5:2 B5:4 G#5:4',
          'A5:12 -:4'
        ].join(' ')
      },
      { id: 'batterie', voix: 'batterie', gain: 0.7, motif: 'k...h...k...h...' }
    ]
  },
  atelier: {
    nom: 'Atelier',
    bpm: 60,
    reverb: 0.7,
    echo: 0.35,
    accords: ['Dm', 'Bb', 'Gm', 'A', 'Dm', 'Bb', 'Gm', 'A'],
    pistes: (ac) => [
      { id: 'nappe', voix: 'nappe', gain: 0.085, accords: ac },
      { id: 'basse', voix: 'basse', gain: 0.28, notes: basse(ac, [['R', 16]]) },
      {
        id: 'melodie', voix: 'cloche', gain: 0.2,
        notes: [
          'D5:2 -:2 F5:2 -:2 A5:4 -:4',
          'Bb5:2 -:2 A5:2 -:2 F5:4 -:4',
          'G5:2 -:2 Bb5:2 -:2 D6:4 -:4',
          'C#6:2 -:2 A5:2 -:2 E5:4 -:4',
          'D5:2 F5:2 A5:2 D6:2 C6:4 -:4',
          'Bb5:2 A5:2 F5:2 D5:2 F5:8',
          'G5:4 F5:2 E5:2 D5:8',
          'C#5:4 E5:4 A4:8'
        ].join(' ')
      },
      { id: 'tic', voix: 'batterie', gain: 0.4, motif: 't...t...t...t...' }
    ]
  },
  marais: {
    nom: 'Marais des Carnutes',
    bpm: 88,
    reverb: 0.6,
    echo: 0.3,
    accords: ['Em', 'D', 'Em', 'C', 'Em', 'D', 'C', 'Em'],
    pistes: (ac) => [
      { id: 'nappe', voix: 'nappe', gain: 0.08, accords: ac },
      { id: 'basse', voix: 'basse', gain: 0.34, notes: basse(ac, [['R', 6], ['-', 2], ['V', 4], ['R', 4]]) },
      { id: 'harpe', voix: 'arpege', gain: 0.07, notes: arpege(ac, [0, 2, 1, 2, 0, 2, 1, 2], 2) },
      {
        id: 'melodie', voix: 'flute', gain: 0.2,
        notes: [
          'B4:4 E5:4 D5:4 B4:4',
          'A4:4 D5:4 F#5:4 A5:4',
          'G5:6 E5:2 D5:4 B4:4',
          'E5:4 G5:4 E5:4 D5:4',
          'B4:2 D5:2 E5:4 G5:4 B5:4',
          'A5:4 F#5:4 D5:4 A4:4',
          'G4:4 C5:4 E5:4 D5:4',
          'E5:12 -:4'
        ].join(' ')
      },
      { id: 'batterie', voix: 'batterie', gain: 0.55, motif: 'k.......k.h.k...' }
    ]
  },
  bibracte: {
    nom: 'Bibracte-des-Brumes',
    bpm: 108,
    reverb: 0.3,
    echo: 0.2,
    accords: ['D', 'A', 'G', 'D', 'D', 'A', 'G', 'A'],
    pistes: (ac) => [
      { id: 'nappe', voix: 'nappe', gain: 0.055, accords: ac },
      { id: 'basse', voix: 'basseScie', gain: 0.3, notes: basse(ac, [['R', 4], ['V', 4], ['R', 4], ['V', 4]]) },
      {
        id: 'melodie', voix: 'lead', gain: 0.17,
        notes: [
          'F#5:2 A5:2 F#5:2 D5:2 E5:4 F#5:4',
          'E5:2 A5:2 E5:2 C#5:2 E5:4 A4:4',
          'D5:2 G5:2 D5:2 B4:2 D5:4 G4:4',
          'F#5:4 A5:4 F#5:4 D5:4',
          'A5:2 F#5:2 A5:2 D6:2 C#6:4 A5:4',
          'C#6:2 A5:2 E5:2 A5:2 B5:4 A5:4',
          'B5:2 G5:2 D5:2 G5:2 B5:4 D6:4',
          'C#6:4 B5:2 A5:2 E5:4 -:4'
        ].join(' ')
      },
      { id: 'batterie', voix: 'batterie', gain: 0.75, motif: 'k.h.s.h.k.h.s.h.', fin: 'k.h.s.h.ksh.s.hh' }
    ]
  },
  combat: {
    nom: 'Combat',
    bpm: 150,
    reverb: 0.15,
    echo: 0.15,
    accords: ['Dm', 'Dm', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'A'],
    pistes: (ac) => [
      { id: 'nappe', voix: 'nappe', gain: 0.05, accords: ac },
      { id: 'basse', voix: 'basseScie', gain: 0.3, notes: basse(ac, [['R', 2], ['R', 2], ['O', 2], ['R', 2], ['R', 2], ['R', 2], ['O', 2], ['R', 2]]) },
      {
        id: 'melodie', voix: 'lead', gain: 0.17,
        notes: [
          'D5:2 D5:2 F5:2 A5:2 G5:4 F5:4',
          'E5:2 F5:2 E5:2 D5:2 A4:8',
          'Bb4:2 D5:2 F5:2 Bb5:2 A5:4 F5:4',
          'G5:2 E5:2 C5:2 E5:2 G5:8',
          'D5:2 F5:2 A5:2 D6:2 C6:4 A5:4',
          'Bb5:2 A5:2 G5:2 F5:2 E5:4 D5:4',
          'D6:2 C6:2 Bb5:2 A5:2 G5:4 F5:4',
          'E5:2 A5:2 C#6:2 E6:2 A5:8'
        ].join(' ')
      },
      { id: 'batterie', voix: 'batterie', gain: 0.8, motif: 'k.h.s.hkk.h.s.h.', fin: 'k.s.k.s.k.s.ssss' }
    ]
  }
};

function pas(notes) {
  return notes.split(/\s+/).reduce((n, t) => n + Number(t.split(':')[1]), 0);
}

const sortie = { version: 1, themes: {} };
for (const [id, t] of Object.entries(THEMES)) {
  const mesures = t.accords.length;
  const pistes = t.pistes(t.accords);
  for (const p of pistes) {
    if (p.notes && pas(p.notes) !== mesures * 16) throw new Error(`${id}/${p.id} : ${pas(p.notes)} pas au lieu de ${mesures * 16}`);
    if (p.accords && p.accords.length !== mesures) throw new Error(`${id}/${p.id} : accords`);
    if (p.motif && p.motif.length !== 16) throw new Error(`${id}/${p.id} : motif`);
    if (p.fin && p.fin.length !== 16) throw new Error(`${id}/${p.id} : fin`);
  }
  sortie.themes[id] = { nom: t.nom, bpm: t.bpm, mesures, reverb: t.reverb, echo: t.echo, pistes };
}
fs.mkdirSync(path.join(racine, 'src/data'), { recursive: true });
fs.writeFileSync(path.join(racine, 'src/data/music.json'), JSON.stringify(sortie, null, 1) + '\n');
console.log('src/data/music.json écrit :', Object.keys(sortie.themes).join(', '));
