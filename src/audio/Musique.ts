/**
 * Moteur audio du jeu : musique procédurale en boucle, bruitages, et règles de volume.
 *  - silence tant que le joueur n'a pas fait un premier geste (touche, clic, toucher, bouton de manette) ;
 *  - volumes de musique et d'effets lus dans le menu commun (socle.js, événement « latinus-volume ») ;
 *  - musique réduite de 40 % pendant les dialogues, étouffée (filtre passe-bas) pendant la pause ;
 *  - tout est suspendu quand l'onglet ou la fenêtre perd le focus ;
 *  - un fichier assets/audio/<thème>.ogg, s'il est déclaré dans le manifeste, remplace le thème procédural.
 */
import { Salle } from '../systems/Salle';
import { THEMES, IDS_THEMES, chaine, dureePas, dureeBoucle, jouerEffet, limiteur, planifierPas, type Effet, type ThemeId } from './synth';

interface Lecture {
  id: ThemeId;
  pas: number;
  t: number;
  entree: GainNode;
  vivante: boolean;
  source?: AudioBufferSourceNode;
}

const ANTICIPATION = 0.25;

class Moteur {
  private ctx?: AudioContext;
  private musique!: GainNode;
  private duckGain!: GainNode;
  private etouffe!: BiquadFilterNode;
  private effets!: GainNode;
  private lectures: Lecture[] = [];
  private voulu: ThemeId | null = null;
  private pause = false;
  private dialogue = false;
  private fichiers = new Set<string>();
  private tampons = new Map<string, AudioBuffer>();
  private dernier = new Map<string, number>();
  private armee = false;
  private focus = true;

  /** Ids des thèmes pour lesquels public/assets/audio/<id>.ogg existe (lu dans le manifeste). */
  declarerFichiers(ids: string[]): void {
    ids.forEach((i) => this.fichiers.add(i));
  }

  /** Attend le premier geste du joueur avant de créer le contexte audio. */
  armer(): void {
    if (this.armee) return;
    this.armee = true;
    const demarrer = () => {
      window.removeEventListener('keydown', demarrer, true);
      window.removeEventListener('pointerdown', demarrer, true);
      window.removeEventListener('touchstart', demarrer, true);
      window.clearInterval(sonde);
      this.demarrer();
    };
    window.addEventListener('keydown', demarrer, true);
    window.addEventListener('pointerdown', demarrer, true);
    window.addEventListener('touchstart', demarrer, true);
    // Manette : un bouton enfoncé compte comme un geste (les navigateurs l'acceptent pour l'audio).
    const sonde = window.setInterval(() => {
      const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
      if (pads.some((p) => p && p.buttons.some((b) => b.pressed))) demarrer();
    }, 250);
    document.addEventListener('visibilitychange', () => this.surFocus(!document.hidden));
    window.addEventListener('blur', () => this.surFocus(false));
    window.addEventListener('focus', () => this.surFocus(!document.hidden));
    window.addEventListener('latinus-volume', () => this.majVolumes());
  }

  private demarrer(): void {
    if (this.ctx) return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    this.ctx = ctx;
    const lim = limiteur(ctx);
    lim.connect(ctx.destination);
    this.etouffe = ctx.createBiquadFilter();
    this.etouffe.type = 'lowpass';
    this.etouffe.frequency.value = 20000;
    this.etouffe.connect(lim);
    this.duckGain = ctx.createGain();
    this.duckGain.connect(this.etouffe);
    this.musique = ctx.createGain();
    this.musique.connect(this.duckGain);
    this.effets = ctx.createGain();
    this.effets.connect(lim);
    this.majVolumes(true);
    window.setInterval(() => this.avancer(), 40);
    if (!this.focus) void ctx.suspend();
    if (this.voulu) this.lancer(this.voulu);
  }

  private courbe(v: number): number {
    return Math.pow(Math.max(0, Math.min(1, v)), 1.6);
  }

  private majVolumes(immediat = false): void {
    if (!this.ctx) return;
    const v = Salle.volume();
    const t = this.ctx.currentTime;
    const dur = immediat ? 0 : 0.08;
    this.musique.gain.setTargetAtTime(this.courbe(v.music) * 0.9, t, dur || 0.001);
    this.effets.gain.setTargetAtTime(this.courbe(v.sfx), t, dur || 0.001);
    this.duckGain.gain.setTargetAtTime(this.dialogue ? 0.6 : 1, t, 0.15);
    this.etouffe.frequency.setTargetAtTime(this.pause ? 650 : 20000, t, 0.12);
  }

  private surFocus(actif: boolean): void {
    this.focus = actif;
    if (!this.ctx) return;
    if (actif) void this.ctx.resume();
    else void this.ctx.suspend();
  }

  /** Dialogue en cours : la musique descend de 40 %. */
  baisserPourDialogue(oui: boolean): void {
    this.dialogue = oui;
    this.majVolumes();
  }

  /** Menu de pause ouvert : la musique est étouffée. */
  etoufferPourPause(oui: boolean): void {
    this.pause = oui;
    this.majVolumes();
  }

  /** Choisit le thème joué (enchaînement en fondu). Sans effet si c'est déjà lui. */
  jouer(id: ThemeId | null): void {
    if (id === this.voulu) return;
    this.voulu = id;
    if (this.ctx) {
      this.coupeLectures();
      if (id) this.lancer(id);
    }
  }

  get theme(): ThemeId | null {
    return this.voulu;
  }

  private coupeLectures(): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    for (const l of this.lectures) {
      l.vivante = false;
      l.entree.gain.cancelScheduledValues(t);
      l.entree.gain.setValueAtTime(l.entree.gain.value, t);
      l.entree.gain.linearRampToValueAtTime(0, t + 0.9);
      try {
        l.source?.stop(t + 1);
      } catch {
        /* déjà arrêtée */
      }
    }
    const anciennes = this.lectures;
    this.lectures = [];
    window.setTimeout(() => anciennes.forEach((l) => l.entree.disconnect()), 1500);
  }

  private lancer(id: ThemeId): void {
    const ctx = this.ctx!;
    const entree = ctx.createGain();
    entree.gain.setValueAtTime(0, ctx.currentTime);
    entree.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.6);
    const l: Lecture = { id, pas: 0, t: ctx.currentTime + 0.12, entree, vivante: true };
    this.lectures.push(l);
    if (this.fichiers.has(id)) {
      void this.lireFichier(l);
      return;
    }
    const sortie = chaine(ctx, id, entree);
    (l as Lecture & { sortie?: AudioNode }).sortie = sortie;
    entree.connect(this.musique);
  }

  private async lireFichier(l: Lecture): Promise<void> {
    const ctx = this.ctx!;
    try {
      let b = this.tampons.get(l.id);
      if (!b) {
        const rep = await fetch(`assets/audio/${l.id}.ogg`);
        if (!rep.ok) throw new Error('absent');
        b = await ctx.decodeAudioData(await rep.arrayBuffer());
        this.tampons.set(l.id, b);
      }
      if (!l.vivante) return;
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.loop = true;
      s.connect(l.entree);
      l.entree.connect(this.musique);
      s.start();
      l.source = s;
    } catch {
      // Fichier absent ou illisible : retour au thème procédural.
      this.fichiers.delete(l.id);
      l.vivante = false;
      if (this.voulu === l.id) {
        this.lectures = this.lectures.filter((x) => x !== l);
        this.lancer(l.id);
      }
    }
  }

  private avancer(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    for (const l of this.lectures) {
      if (!l.vivante || l.source || this.fichiers.has(l.id)) continue;
      const th = THEMES[l.id];
      const sortie = (l as Lecture & { sortie?: AudioNode }).sortie;
      if (!sortie) continue;
      const dp = dureePas(th);
      if (l.t < ctx.currentTime - 0.5) l.t = ctx.currentTime + 0.05; // rattrapage après une suspension
      while (l.t < ctx.currentTime + ANTICIPATION) {
        planifierPas(ctx, l.id, l.pas, l.t, sortie);
        l.pas = (l.pas + 1) % (th.mesures * 16);
        l.t += dp;
      }
    }
  }

  /** Bruitage ponctuel (ignoré avant le premier geste ; une même note ne se répète pas à moins de 40 ms). */
  effet(e: Effet): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const now = performance.now();
    if (now - (this.dernier.get(e) ?? 0) < 40) return;
    this.dernier.set(e, now);
    jouerEffet(ctx, e, this.effets);
  }

  /** État lisible par les tests. */
  etat() {
    return {
      demarre: !!this.ctx,
      contexte: this.ctx?.state ?? 'absent',
      theme: this.voulu,
      dialogue: this.dialogue,
      pause: this.pause,
      duck: this.duckGain?.gain.value ?? 1,
      filtre: this.etouffe?.frequency.value ?? 20000,
      musique: this.musique?.gain.value ?? 0,
      effets: this.effets?.gain.value ?? 0
    };
  }

  /**
   * Rend un thème hors ligne (sans carte son) pour le contrôle de qualité : renvoie les deux canaux.
   * Même chemin de code que le jeu : chaîne de réverbération, limiteur, planification pas à pas.
   */
  async rendre(id: ThemeId, secondes: number, rate = 44100): Promise<Float32Array[]> {
    const off = new OfflineAudioContext(2, Math.floor(secondes * rate), rate);
    const lim = limiteur(off);
    lim.connect(off.destination);
    const bus = off.createGain();
    bus.gain.value = this.courbe(0.8) * 0.9;
    bus.connect(lim);
    const sortie = chaine(off, id, bus);
    const th = THEMES[id];
    const dp = dureePas(th);
    const pasTotal = Math.ceil(secondes / dp);
    for (let i = 0; i < pasTotal; i++) planifierPas(off, id, i % (th.mesures * 16), i * dp, sortie);
    const buf = await off.startRendering();
    return [buf.getChannelData(0), buf.getChannelData(1)];
  }

  /** Rend chaque bruitage hors ligne (contrôle : ni silence, ni valeur invalide, ni dépassement). */
  async rendreEffet(e: Effet, secondes = 1.5, rate = 44100): Promise<Float32Array> {
    const off = new OfflineAudioContext(1, Math.floor(secondes * rate), rate);
    const lim = limiteur(off);
    lim.connect(off.destination);
    const bus = off.createGain();
    bus.gain.value = this.courbe(0.8);
    bus.connect(lim);
    jouerEffet(off, e, bus, 0.01);
    return (await off.startRendering()).getChannelData(0);
  }

  durees() {
    return Object.fromEntries(IDS_THEMES.map((i) => [i, dureeBoucle(THEMES[i])]));
  }
}

export const Musique = new Moteur();
