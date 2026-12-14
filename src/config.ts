/** Constantes globales du prototype. */
export const VERSION = '0.1.0';
export const GAME_W = 480;
export const GAME_H = 270;
export const FONT = '"Press Start 2P", monospace';
export const PORTAIL_URL = 'https://salle-de-jeux-louis.vercel.app';

/** Palettes par univers (section 4.2 du GDD). */
export const PALETTES = {
  celte: { mousse: 0x3b5233, tourbe: 0x4a3728, bronze: 0x7a6a4f, ambre: 0xd98a2b },
  rome: { terre: 0xa84a32, travertin: 0xd8cbb8, pourpre: 0x6e1e2a, mercure: 0x9ea8ad },
  grece: { egee: 0x1f5f8b, marbre: 0xedeae4, bronzeDore: 0xc59b27, olive: 0x556b2f },
  orient: { or: 0xe0a938, lapis: 0x1d3566, ocre: 0x9c6b3b, basalte: 0x262329 }
} as const;

/** Contour sombre non noir (section 4.1). */
export const CONTOUR = 0x1a1412;
