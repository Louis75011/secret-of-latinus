/**
 * Synthèse procédurale (WebAudio) : voix, séquenceur de pas et bruitages.
 * Tout le code ne dépend que de l'interface BaseAudioContext : le même chemin sert au jeu (AudioContext)
 * et au contrôle hors ligne (OfflineAudioContext, tools/verifier_audio.mjs).
 */
import musique from '../data/music.json';

export type Voix = 'lead' | 'flute' | 'cloche' | 'basse' | 'basseScie' | 'arpege' | 'nappe' | 'batterie';

export interface Piste {
  id: string;
  voix: Voix;
  gain: number;
  notes?: string;
  accords?: string[];
  motif?: string;
  fin?: string;
}

export interface Theme {
  nom: string;
  bpm: number;
  mesures: number;
  reverb: number;
  echo: number;
  pistes: Piste[];
}

export type ThemeId = 'titre' | 'atelier' | 'marais' | 'bibracte' | 'combat';
export const THEMES = (musique as unknown as { themes: Record<ThemeId, Theme> }).themes;
export const IDS_THEMES = Object.keys(THEMES) as ThemeId[];

interface Evt {
  midi: number;
  duree: number;
}
interface PisteCompilee {
  piste: Piste;
  /** Notes indexées par pas de départ. */
  parPas: Map<number, Evt>;
  accords: { racine: number; mineur: boolean }[];
}

const PC: Record<string, number> = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function analyser(note: string): number | null {
  const m = /^([A-G][#b]?)(-?\d)$/.exec(note);
  return m ? 12 * (Number(m[2]) + 1) + PC[m[1]] : null;
}

function accord(sym: string) {
  const m = /^([A-G][b#]?)(m?)$/.exec(sym)!;
  return { racine: 12 * 3 + PC[m[1]], mineur: m[2] === 'm' };
}

const cache = new Map<ThemeId, PisteCompilee[]>();
export function compiler(id: ThemeId): PisteCompilee[] {
  const dejaFait = cache.get(id);
  if (dejaFait) return dejaFait;
  const th = THEMES[id];
  const out = th.pistes.map((piste) => {
    const parPas = new Map<number, Evt>();
    if (piste.notes) {
      let pas = 0;
      for (const jeton of piste.notes.split(/\s+/)) {
        const [n, d] = jeton.split(':');
        const duree = Number(d);
        const midi = n === '-' ? null : analyser(n);
        if (midi !== null) parPas.set(pas, { midi, duree });
        pas += duree;
      }
    }
    return { piste, parPas, accords: (piste.accords ?? []).map(accord) };
  });
  cache.set(id, out);
  return out;
}

// ------------------------------------------------------------------ Aides audio

let bruit: AudioBuffer | null = null;
let bruitCtx: BaseAudioContext | null = null;
/** Une seconde de bruit blanc, pseudo-aléatoire déterministe (même rendu à chaque exécution). */
function tampon(ctx: BaseAudioContext): AudioBuffer {
  if (bruit && bruitCtx === ctx) return bruit;
  const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = 12345;
  for (let i = 0; i < d.length; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    d[i] = (s / 4294967296) * 2 - 1;
  }
  bruit = b;
  bruitCtx = ctx;
  return b;
}

/** Réponse impulsionnelle de réverbération générée (bruit à décroissance exponentielle). */
export function impulsion(ctx: BaseAudioContext, duree = 1.6): AudioBuffer {
  const n = Math.floor(ctx.sampleRate * duree);
  const b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let s = 777 + c * 91;
    for (let i = 0; i < n; i++) {
      s = (s * 1664525 + 1013904223) >>> 0;
      d[i] = ((s / 4294967296) * 2 - 1) * Math.pow(1 - i / n, 2.6);
    }
  }
  return b;
}

function enveloppe(g: GainNode, t: number, pic: number, attaque: number, duree: number, relache: number): void {
  const a = Math.max(0.002, attaque);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(pic, t + a);
  g.gain.setValueAtTime(pic * 0.7, t + Math.max(a + 0.001, duree));
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree + relache);
}

function osc(ctx: BaseAudioContext, type: OscillatorType, freq: number, t: number, fin: number, dest: AudioNode, detune = 0): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  o.detune.value = detune;
  o.connect(dest);
  o.start(t);
  o.stop(fin);
  return o;
}

// ------------------------------------------------------------------ Voix

function note(ctx: BaseAudioContext, voix: Voix, midi: number, t: number, duree: number, gain: number, dest: AudioNode): void {
  const f = hz(midi);
  const g = ctx.createGain();
  g.connect(dest);
  switch (voix) {
    case 'lead': {
      const filtre = ctx.createBiquadFilter();
      filtre.type = 'lowpass';
      filtre.frequency.value = 3200;
      filtre.connect(g);
      enveloppe(g, t, gain, 0.008, duree * 0.85, 0.08);
      osc(ctx, 'square', f, t, t + duree + 0.12, filtre);
      osc(ctx, 'square', f, t, t + duree + 0.12, filtre, 7);
      break;
    }
    case 'flute': {
      enveloppe(g, t, gain, 0.05, duree * 0.9, 0.12);
      const o = osc(ctx, 'triangle', f, t, t + duree + 0.2, g);
      const lfo = ctx.createOscillator();
      const lg = ctx.createGain();
      lfo.frequency.value = 5.2;
      lg.gain.value = 5;
      lfo.connect(lg).connect(o.detune);
      lfo.start(t);
      lfo.stop(t + duree + 0.2);
      osc(ctx, 'sine', f * 2, t, t + duree + 0.2, g, 0);
      break;
    }
    case 'cloche': {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(1.1, duree * 1.4));
      osc(ctx, 'sine', f, t, t + 2, g);
      osc(ctx, 'sine', f * 2.76, t, t + 0.6, g);
      osc(ctx, 'sine', f * 5.4, t, t + 0.25, g);
      break;
    }
    case 'basse': {
      enveloppe(g, t, gain, 0.01, duree * 0.8, 0.06);
      osc(ctx, 'triangle', f, t, t + duree + 0.1, g);
      break;
    }
    case 'basseScie': {
      const filtre = ctx.createBiquadFilter();
      filtre.type = 'lowpass';
      filtre.frequency.setValueAtTime(900, t);
      filtre.frequency.exponentialRampToValueAtTime(260, t + duree);
      filtre.connect(g);
      enveloppe(g, t, gain, 0.006, duree * 0.8, 0.05);
      osc(ctx, 'sawtooth', f, t, t + duree + 0.1, filtre);
      break;
    }
    case 'arpege': {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + duree * 1.6);
      osc(ctx, 'square', f, t, t + duree * 1.7, g);
      break;
    }
    default:
      break;
  }
}

/** Nappe : un accord tenu pendant une mesure (triangles légèrement désaccordés, attaque et relâchement lents). */
function nappe(ctx: BaseAudioContext, ac: { racine: number; mineur: boolean }, t: number, duree: number, gain: number, dest: AudioNode): void {
  const g = ctx.createGain();
  const filtre = ctx.createBiquadFilter();
  filtre.type = 'lowpass';
  filtre.frequency.value = 1400;
  g.connect(filtre).connect(dest);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + duree * 0.35);
  g.gain.setValueAtTime(gain, t + duree * 0.75);
  g.gain.linearRampToValueAtTime(0.0001, t + duree + 0.25);
  const base = ac.racine + 12;
  for (const dec of [0, ac.mineur ? 3 : 4, 7]) {
    osc(ctx, 'triangle', hz(base + dec), t, t + duree + 0.3, g, -6);
    osc(ctx, 'triangle', hz(base + dec), t, t + duree + 0.3, g, 6);
  }
}

function frappe(ctx: BaseAudioContext, c: string, t: number, gain: number, dest: AudioNode): void {
  const g = ctx.createGain();
  g.connect(dest);
  if (c === 'k') {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.14);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.22);
    return;
  }
  const src = ctx.createBufferSource();
  src.buffer = tampon(ctx);
  const f = ctx.createBiquadFilter();
  if (c === 's') {
    f.type = 'bandpass';
    f.frequency.value = 1800;
    g.gain.setValueAtTime(gain * 0.7, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  } else if (c === 'h') {
    f.type = 'highpass';
    f.frequency.value = 7000;
    g.gain.setValueAtTime(gain * 0.28, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
  } else {
    // 't' : petit tic d'horlogerie (atelier).
    f.type = 'bandpass';
    f.frequency.value = 3600;
    f.Q.value = 6;
    g.gain.setValueAtTime(gain * 0.35, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
  }
  src.connect(f).connect(g);
  src.start(t, 0.1);
  src.stop(t + 0.2);
}

// ------------------------------------------------------------------ Séquenceur

export const dureePas = (th: Theme) => 60 / th.bpm / 4;
export const dureeBoucle = (th: Theme) => th.mesures * 16 * dureePas(th);

/** Programme tout ce qui démarre au pas donné (0 à mesures x 16 - 1) à l'instant t. */
export function planifierPas(ctx: BaseAudioContext, id: ThemeId, pas: number, t: number, dest: AudioNode): void {
  const th = THEMES[id];
  const dp = dureePas(th);
  const total = th.mesures * 16;
  const mesure = Math.floor(pas / 16);
  const dansMesure = pas % 16;
  for (const pc of compiler(id)) {
    const p = pc.piste;
    if (p.voix === 'nappe') {
      if (dansMesure === 0) nappe(ctx, pc.accords[mesure], t, 16 * dp, p.gain, dest);
    } else if (p.voix === 'batterie') {
      const motif = p.fin && mesure === th.mesures - 1 ? p.fin : p.motif ?? '';
      const c = motif[dansMesure];
      if (c && c !== '.') frappe(ctx, c, t, p.gain, dest);
    } else {
      const e = pc.parPas.get(pas);
      if (e) note(ctx, p.voix, e.midi, t, e.duree * dp * (p.voix === 'cloche' ? 1 : 0.92), p.gain, dest);
    }
  }
  void total;
}

/** Chaîne de sortie d'un thème : réverbération générée + écho, vers `sortie`. Renvoie l'entrée à utiliser. */
export function chaine(ctx: BaseAudioContext, id: ThemeId, sortie: AudioNode): GainNode {
  const th = THEMES[id];
  const entree = ctx.createGain();
  entree.connect(sortie);
  const conv = ctx.createConvolver();
  conv.buffer = impulsion(ctx);
  const wet = ctx.createGain();
  wet.gain.value = th.reverb * 0.5;
  entree.connect(conv).connect(wet).connect(sortie);
  const delai = ctx.createDelay(1);
  delai.delayTime.value = (60 / th.bpm) * 0.75;
  const retour = ctx.createGain();
  retour.gain.value = 0.32;
  const eg = ctx.createGain();
  eg.gain.value = th.echo * 0.5;
  const tonal = ctx.createBiquadFilter();
  tonal.type = 'lowpass';
  tonal.frequency.value = 2600;
  entree.connect(delai);
  delai.connect(tonal).connect(retour).connect(delai);
  tonal.connect(eg).connect(sortie);
  return entree;
}

/** Limiteur de sortie : jamais au-dessus de -1 dBFS en pratique. */
export function limiteur(ctx: BaseAudioContext): DynamicsCompressorNode {
  const c = ctx.createDynamicsCompressor();
  c.threshold.value = -10;
  c.knee.value = 6;
  c.ratio.value = 14;
  c.attack.value = 0.003;
  c.release.value = 0.12;
  return c;
}

// ------------------------------------------------------------------ Bruitages

export type Effet =
  | 'menu_bouge' | 'menu_valide' | 'menu_retour' | 'coup' | 'coup_fort' | 'touche' | 'degats' | 'bete_morte'
  | 'ramasse' | 'formule' | 'sauvegarde' | 'dialogue' | 'anneau' | 'pas_fouille' | 'porte';

export const EFFETS: Effet[] = [
  'menu_bouge', 'menu_valide', 'menu_retour', 'coup', 'coup_fort', 'touche', 'degats', 'bete_morte',
  'ramasse', 'formule', 'sauvegarde', 'dialogue', 'anneau', 'pas_fouille', 'porte'
];

function bip(ctx: BaseAudioContext, dest: AudioNode, t: number, type: OscillatorType, f0: number, f1: number, duree: number, gain: number): void {
  const g = ctx.createGain();
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duree);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + duree + 0.02);
}

function souffle(ctx: BaseAudioContext, dest: AudioNode, t: number, type: BiquadFilterType, f: number, duree: number, gain: number, f1?: number): void {
  const s = ctx.createBufferSource();
  s.buffer = tampon(ctx);
  const fl = ctx.createBiquadFilter();
  fl.type = type;
  fl.frequency.setValueAtTime(f, t);
  if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + duree);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
  s.connect(fl).connect(g).connect(dest);
  s.start(t, 0.2);
  s.stop(t + duree + 0.02);
}

export function jouerEffet(ctx: BaseAudioContext, e: Effet, dest: AudioNode, t = ctx.currentTime + 0.005): void {
  switch (e) {
    case 'menu_bouge': bip(ctx, dest, t, 'square', 660, 640, 0.05, 0.12); break;
    case 'menu_valide': bip(ctx, dest, t, 'square', 523, 523, 0.07, 0.14); bip(ctx, dest, t + 0.07, 'square', 784, 784, 0.12, 0.14); break;
    case 'menu_retour': bip(ctx, dest, t, 'square', 523, 392, 0.12, 0.12); break;
    case 'coup': souffle(ctx, dest, t, 'bandpass', 2400, 0.12, 0.5, 700); bip(ctx, dest, t, 'triangle', 180, 90, 0.08, 0.2); break;
    case 'coup_fort': souffle(ctx, dest, t, 'bandpass', 1500, 0.28, 0.7, 300); bip(ctx, dest, t, 'sawtooth', 220, 55, 0.25, 0.22); break;
    case 'touche': bip(ctx, dest, t, 'square', 200, 70, 0.1, 0.22); souffle(ctx, dest, t, 'lowpass', 900, 0.1, 0.5); break;
    case 'degats': bip(ctx, dest, t, 'sawtooth', 300, 110, 0.18, 0.2); souffle(ctx, dest, t, 'lowpass', 1200, 0.16, 0.4); break;
    case 'bete_morte': bip(ctx, dest, t, 'sawtooth', 240, 40, 0.5, 0.22); souffle(ctx, dest, t, 'lowpass', 700, 0.4, 0.5, 120); break;
    case 'ramasse': bip(ctx, dest, t, 'square', 880, 880, 0.05, 0.12); bip(ctx, dest, t + 0.05, 'square', 1175, 1175, 0.09, 0.12); break;
    case 'formule':
      souffle(ctx, dest, t, 'bandpass', 500, 0.5, 0.4, 3000);
      bip(ctx, dest, t, 'triangle', 392, 784, 0.4, 0.2);
      bip(ctx, dest, t + 0.1, 'sine', 784, 1568, 0.4, 0.14);
      break;
    case 'sauvegarde':
      [523, 659, 784, 1047].forEach((f, i) => bip(ctx, dest, t + i * 0.08, 'square', f, f, 0.14, 0.11));
      break;
    case 'dialogue': bip(ctx, dest, t, 'square', 420, 400, 0.03, 0.05); break;
    case 'anneau': bip(ctx, dest, t, 'triangle', 600, 700, 0.06, 0.14); break;
    case 'pas_fouille': souffle(ctx, dest, t, 'lowpass', 700, 0.14, 0.5); souffle(ctx, dest, t + 0.16, 'lowpass', 600, 0.14, 0.45); break;
    case 'porte': souffle(ctx, dest, t, 'lowpass', 300, 0.7, 0.7, 80); bip(ctx, dest, t, 'sawtooth', 70, 45, 0.7, 0.18); break;
  }
}
