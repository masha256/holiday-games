import type { GameDefinition } from '../types';
import { mountTicTacToe } from './view';

export const ticTacToe: GameDefinition = {
  id: 'tic-tac-toe',
  title: 'Tic-Tac-Toe',
  blurb: 'Three in a row. Beat the CPU or a friend.',
  mount: (el, ctx) => mountTicTacToe(el, ctx),
};
