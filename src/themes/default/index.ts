import type { ThemeDefinition } from '../types';
import { pixelSvg } from '../pixel-svg';

// Pieces are drawn in currentColor; the board CSS colours them from --accent-x / --accent-o.
const X = [
  '................',
  '.##..........##.',
  '..##........##..',
  '...##......##...',
  '....##....##....',
  '.....##..##.....',
  '......####......',
  '.......##.......',
  '.......##.......',
  '......####......',
  '.....##..##.....',
  '....##....##....',
  '...##......##...',
  '..##........##..',
  '.##..........##.',
  '................',
];

const O = [
  '................',
  '......####......',
  '....########....',
  '...##########...',
  '..###......###..',
  '..##........##..',
  '.###........###.',
  '.###........###.',
  '.###........###.',
  '.###........###.',
  '..##........##..',
  '..###......###..',
  '...##########...',
  '....########....',
  '......####......',
  '................',
];

const ink = { '#': 'currentColor' };

export const defaultTheme: ThemeDefinition = {
  id: 'default',
  name: 'Retro',
  cssVars: {
    '--bg': '#121a33',
    '--fg': '#d6f5d6',
    '--accent-x': '#39ff6a',
    '--accent-o': '#ffb000',
    '--board-bg': '#0b1024',
    '--cell-bg': '#1b2547',
    '--cell-border': '#39ff6a',
    '--highlight': '#ffb000',
    '--font': '"Press Start 2P", monospace',
  },
  pieces: { x: pixelSvg(X, ink), o: pixelSvg(O, ink) },
  sounds: {
    move: [{ freq: 880, ms: 50 }],
    // C5 E5 G5 C6 arpeggio
    win: [
      { freq: 523.25, ms: 100 },
      { freq: 659.25, ms: 100 },
      { freq: 783.99, ms: 100 },
      { freq: 1046.5, ms: 300 },
    ],
    // E4 · C4 — a flat "meh"
    draw: [
      { freq: 329.63, ms: 150 },
      { freq: 0, ms: 50 },
      { freq: 261.63, ms: 250 },
    ],
  },
};
