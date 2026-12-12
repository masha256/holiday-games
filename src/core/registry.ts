import type { GameDefinition } from '../games/types';

/** Every playable game, in arcade-menu order. */
export const games: GameDefinition[] = [];

export function gameIds(): string[] {
  return games.map((g) => g.id);
}
