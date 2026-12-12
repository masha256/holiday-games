export type MonthDay = `${number}-${number}`; // 'MM-DD'
export type Note = { freq: number; ms: number }; // freq 0 = rest
export type NoteSeq = Note[];

export interface ThemeDefinition {
  id: string;
  name: string;
  window?: { from: MonthDay; to: MonthDay }; // inclusive; may wrap the year
  cssVars: Record<`--${string}`, string>;
  pieces: { x: string; o: string }; // inline SVG markup
  effects?: {
    ambient?(canvas: HTMLCanvasElement): () => void;
    celebrate?(canvas: HTMLCanvasElement): void;
  };
  sounds: { move: NoteSeq; win: NoteSeq; draw: NoteSeq };
}
