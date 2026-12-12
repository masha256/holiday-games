import type { NoteSeq, ThemeDefinition } from '../themes/types';

export interface GameContext {
  getTheme(): ThemeDefinition;
  onThemeChange(cb: (t: ThemeDefinition) => void): () => void; // returns unsubscribe
  sound: { play(seq: NoteSeq): void }; // no-op when muted/unsupported
  celebrate(): void; // runs the theme's celebrate effect, if any
}

export interface GameDefinition {
  id: string; // route segment, e.g. 'tic-tac-toe'; [a-z0-9-]+
  title: string;
  blurb: string; // one line for the arcade card
  mount(el: HTMLElement, ctx: GameContext): () => void; // returns teardown
}
