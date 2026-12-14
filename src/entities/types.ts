import type { Point, Character } from './Character';
import type { Boar } from './Boar';

/** Nœud d'ingrédient enfoui, repéré par le flair du compagnon. */
export interface ScentNode {
  id: number;
  ingredient: string;
  x: number;
  y: number;
  dug: boolean;
  sprite: Phaser.GameObjects.Image;
}

/** Ce que les entités attendent de la scène du monde (évite les imports circulaires). */
export interface WorldApi {
  nearestEnemy(from: Point, radius: number): Boar | null;
  nearestNode(from: Point, radius: number): ScentNode | null;
  digNode(node: ScentNode, by: Character): void;
  meleeHit(by: Character, center: Point, radius: number, damage: number, special: boolean): void;
  bark(by: Character, text: string): void;
}
