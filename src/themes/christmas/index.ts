import type { ThemeDefinition } from '../types';
import { pixelSvg } from '../pixel-svg';
import { snowBurst, startSnow } from './snow';

// Candy-cane X: two 2-px diagonals in alternating red/white bands.
const X = [
  '................',
  '.rr..........rr.',
  '..rr........rr..',
  '...ww......ww...',
  '....ww....ww....',
  '.....rr..rr.....',
  '......rrrr......',
  '.......ww.......',
  '.......ww.......',
  '......rrrr......',
  '.....rr..rr.....',
  '....ww....ww....',
  '...ww......ww...',
  '..rr........rr..',
  '.rr..........rr.',
  '................',
];

// Wreath O: ring of mixed greens with red berries and a red/gold bow at the bottom.
const O = [
  '................',
  '.....hGrhGG.....',
  '...GGhhhggGGG...',
  '..gGghghghGrGh..',
  '..hrhh....Gggg..',
  '.GhgG......hgGh.',
  '.hGg........hGg.',
  '.ggG........Ghh.',
  '.GgG........GrG.',
  '.hrh........ggg.',
  '.GhgG......hgGh.',
  '..Gghrr..rrgrG..',
  '..gGGrryyrrGGh..',
  '...GghrhgrGhG...',
  '.....hrGGrG.....',
  '.....r....r.....',
];

const RED = '#e23b3b';
const palette = {
  r: RED,
  w: '#f4f1e8',
  g: '#3fae5a',
  G: '#1f7a3a',
  h: '#7fd36b',
  y: '#ffd34d',
};

// Note frequencies (Hz)
const C5 = 523.25;
const D5 = 587.33;
const E5 = 659.25;
const G5 = 783.99;

export const christmasTheme: ThemeDefinition = {
  id: 'christmas',
  name: 'Christmas',
  window: { from: '12-01', to: '01-06' },
  cssVars: {
    '--bg': '#0f3d2a',
    '--fg': '#f4f1e8',
    '--accent-x': RED,
    '--accent-o': '#3fae5a',
    '--board-bg': '#0a2a1d',
    '--cell-bg': '#14533a',
    '--cell-border': '#f4f1e8',
    '--highlight': '#ffd34d',
    '--font': '"Press Start 2P", monospace',
  },
  pieces: { x: pixelSvg(X, palette), o: pixelSvg(O, palette) },
  effects: {
    ambient: (canvas) => startSnow(canvas),
    celebrate: (canvas) => snowBurst(canvas),
  },
  sounds: {
    // Sleigh-bell blip: E6 B6
    move: [
      { freq: 1318.51, ms: 50 },
      { freq: 1975.53, ms: 50 },
    ],
    // "Jingle Bells" opening: E E E · E E E · E G C D E  (1.8 s)
    win: [
      { freq: E5, ms: 120 },
      { freq: E5, ms: 120 },
      { freq: E5, ms: 240 },
      { freq: E5, ms: 120 },
      { freq: E5, ms: 120 },
      { freq: E5, ms: 240 },
      { freq: E5, ms: 120 },
      { freq: G5, ms: 120 },
      { freq: C5, ms: 180 },
      { freq: D5, ms: 60 },
      { freq: E5, ms: 360 },
    ],
    // G5 · E5 · C5 — a gentle descending close
    draw: [
      { freq: G5, ms: 150 },
      { freq: E5, ms: 150 },
      { freq: 0, ms: 50 },
      { freq: C5, ms: 300 },
    ],
  },
};
