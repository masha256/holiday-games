# Holiday Mini Games: Phase 1 Design

Linear: RET-298

## Goal

A static, frontend-only retro arcade site that people share by link and play on a phone or laptop. Phase 1 ships
one game (tic-tac-toe) and two themes (a retro default and Christmas). The game and theme layers are pluggable:
a later theme is one new folder plus one line in `src/themes/index.ts`, and a later game is one new folder plus one registry line, with no changes to the shell.

**Success:** someone opens the URL on a phone in December and lands on a Christmas-themed arcade. They tap
tic-tac-toe and play a full game against the computer or a friend on the same device. Adding a Halloween theme
later means adding one theme folder and one line in the theme list, with no shell or game changes.

## Decisions

| Topic | Decision | Why |
|---|---|---|
| Audience | Casual public site, shared by link, phone + laptop | Requires a mobile-first layout and touch input |
| Modes | Vs computer (Easy, Hard) and 2 players on one device | Covers a solo player and two people on the couch; networked play needs a server |
| Theme choice | Auto by date window, manual picker override saved in `localStorage`, `?theme=` URL override for testing | The holiday theme shows up with no effort from the visitor, and it stays demoable outside the season |
| Theme depth | Look + pieces + effects + sound (muted by default) | One contract that every future theme fills the same way; muted avoids surprise noise |
| Shell | Arcade home with game cards; hash routes per game | Shareable links on any static host; game #2 slots in without redesign |
| Stack | Vite + vanilla TypeScript (strict), Vitest (+ jsdom), Playwright | Typed plugin contracts, no runtime framework, ~10–15 KB JS |

## Architecture

```
index.html
public/fonts/PressStart2P-Regular.woff2   self-hosted, OFL
src/
  main.ts              boot: read prefs → resolve theme → mount shell → start router
  styles.css           base layout; every colour, font and border comes from theme CSS vars
  shell/
    header.ts          title (links to #/), theme picker <select>, mute toggle
    home.ts            arcade menu: a card per registered game + a "more coming soon" card
    effects-layer.ts   two fixed full-screen <canvas> layers (ambient below, celebrate above); owns the running ambient effect
  core/
    router.ts          parseRoute(hash) (pure) + startRouter(onRoute)
    registry.ts        games: GameDefinition[]
    prefs.ts           get/set theme override + muted; in-memory fallback
    sound.ts           WebAudio square-wave synth: play(NoteSeq)
    theme-controller.ts current theme, apply(), subscribe()
  themes/
    types.ts           ThemeDefinition and related types
    resolve.ts         resolveTheme(themes, today, override) (pure)
    index.ts           themes: ThemeDefinition[] (default first)
    default/index.ts
    christmas/index.ts  (+ snow.ts effect)
  games/tic-tac-toe/
    engine.ts          pure rules
    ai.ts              pure computer player
    view.ts            DOM: mode picker, board, status, score, buttons
    index.ts           GameDefinition
tests/
  unit/…               Vitest (node + jsdom)
  e2e/smoke.spec.ts    Playwright
```

Pure modules (`engine`, `ai`, `resolve`, `parseRoute`) don't touch the DOM or globals and get exhaustive unit tests.

## Contracts

```ts
// games
interface GameContext {
  getTheme(): ThemeDefinition;
  onThemeChange(cb: (t: ThemeDefinition) => void): () => void; // returns unsubscribe
  sound: { play(seq: NoteSeq): void };                         // no-op when muted/unsupported
  celebrate(): void;                                           // runs the theme's celebrate effect, if any
}
interface GameDefinition {
  id: string;        // route segment, e.g. 'tic-tac-toe'; [a-z0-9-]+
  title: string;
  blurb: string;     // one line for the arcade card
  mount(el: HTMLElement, ctx: GameContext): () => void; // returns teardown
}

// themes
type MonthDay = `${number}-${number}`;          // 'MM-DD'
type Note = { freq: number; ms: number };       // freq 0 = rest
type NoteSeq = Note[];
interface ThemeDefinition {
  id: string;
  name: string;                                 // shown in the picker
  window?: { from: MonthDay; to: MonthDay };    // inclusive; may wrap the year
  cssVars: Record<`--${string}`, string>;
  pieces: { x: string; o: string };             // inline SVG markup
  effects?: {
    ambient?(canvas: HTMLCanvasElement): () => void; // returns stop
    celebrate?(canvas: HTMLCanvasElement): void;
  };
  sounds: { move: NoteSeq; win: NoteSeq; draw: NoteSeq };
}
```

A game never imports a theme. It reads pieces through `ctx.getTheme()` and re-renders on `ctx.onThemeChange`.

## Theme resolution

`resolveTheme(themes, today: Date, override: string | null): { theme, overrideValid: boolean }`

1. If `override` names an existing theme, return it.
2. Otherwise return the first theme (in `themes` order) whose window contains today's month-day. Windows are
   inclusive; `from > to` means the window wraps the year (`12-01`→`01-06` contains Dec 31 and Jan 1).
3. Otherwise return `default`.

The override comes from `?theme=<id>` (not saved) if present, else from the saved pref. A saved override that no
longer exists is removed from storage (`overrideValid: false`). The picker lists every theme plus **Auto (by date)**,
which clears the saved override. Picking a theme saves it and applies it at once.

Applying a theme sets its `cssVars` on `<html>`, sets `data-theme=<id>`, stops the running ambient effect, starts the
new one (unless reduced motion is on), and notifies subscribers. Game state is kept.

## Shell and routing

- Routes: `#/` or empty → home; `#/<gameId>` for a registered id → that game; anything else → home (and the hash is
  rewritten to `#/`).
- On route change the shell calls the current game's teardown before mounting the next view.
- The header is always visible: the title (link to `#/`), the theme picker and the mute toggle (a speaker icon button,
  `aria-pressed`).
- Home shows one card per registered game (title, blurb, link) and a disabled "More games coming soon" card.

## Tic-tac-toe

**Flow:** `#/tic-tac-toe` shows the mode picker: three buttons labelled *CPU Easy*, *CPU Hard* and *2 players* (the labels from the approved mockup). Picking a
mode shows the board, a status line, the score, **Play again** and **Change mode**.

**Engine (`engine.ts`):** `Board = (Mark | null)[]` with 9 cells, row-major. `Mark = 'X' | 'O'`.
`emptyBoard()`, `nextTurn(board)` (X if the counts are equal, else O), `play(board, i)` → a new board (it throws on an
occupied cell, an index out of range, or a finished game), `outcome(board)` → `{ kind: 'win', mark, line: [a,b,c] } |
{ kind: 'draw' } | { kind: 'ongoing' }` over the 8 lines.

**Rules:**
- X always moves first.
- Vs computer: the player is X in round 1 and the sides alternate each round (round 2: the player is O and the CPU opens).
- Score for the session: vs computer *You / CPU / Draws*; 2 players *X / O / Draws*. It is kept in memory, reset by
  **Change mode** and by leaving the game. Nothing about games is persisted.
- Win: highlight the three cells, `ctx.celebrate()`, play `win`. Draw: play `draw`. Each mark played: play `move`.
  The board stays locked after a result until **Play again**.

**AI (`ai.ts`):** `chooseMove(board, side, level, rng: () => number): number`
- **Hard:** full minimax with scores `10 - depth` for a win, `depth - 10` for a loss and `0` for a draw. Ties go
  to the first cell in the fixed order `[4, 0, 2, 6, 8, 1, 3, 5, 7]`. Deterministic; never loses.
- **Easy:** if a move wins now, take it. Else, if the opponent has an immediate win, block it when `rng() < 0.5`.
  Else play `empties[floor(rng() * empties.length)]`.
- The view schedules the CPU move with a ~400 ms `setTimeout`. Input is locked meanwhile, and teardown or
  Change mode clears the timer.

**View, mobile and accessibility:**
- The board is a CSS grid sized to `min(90vw, 60vh, 420px)` square; each cell is a `<button>` of at least 64 px.
- Labels: `aria-label="Row r, column c, empty|X|O"`. Arrow keys move focus within the grid; Enter or Space plays.
- The status line (`aria-live="polite"`): "X to move", "Your move", "CPU is thinking…", "You win!", "CPU wins", "X wins!",
  "Draw".
- No hover-only cues. Pieces are the theme's SVG, re-rendered when the theme changes.

## Themes in phase 1

- **default** ("Retro"): no window; dark navy background, CRT green (X) / amber (O) accents, plain pixel X and O,
  no effects, square-wave blips.
- **christmas** ("Christmas"): window `12-01`→`01-06`; deep green / red / snow white; candy-cane X and wreath O as
  pixel-art SVG; ambient falling pixel snow (≤ 80 flakes, `requestAnimationFrame`, paused while `document.hidden`);
  a celebrate snow burst (~1.5 s); the win sound is the opening phrase of "Jingle Bells" (public domain).
- Font: Press Start 2P (SIL OFL 1.1), self-hosted woff2 with its licence file. The site makes no third-party requests.

## Sound

`sound.ts` creates the `AudioContext` lazily on the first user gesture after unmuting. Muted is the default and is
saved in prefs. `play(seq)` schedules square-wave oscillator notes back to back at low gain (~0.08). With no
`AudioContext` support the mute toggle is hidden and `play` is a no-op.

## Reduced motion

With `prefers-reduced-motion: reduce`, the ambient and celebrate effects don't run, and CSS transitions are off. The
win highlight stays.

## Failure handling

- `localStorage` throws or is missing → prefs live in memory for the visit; no error is shown.
- An unknown theme id (saved or from the URL) → ignored (a saved one is removed) → normal resolution.
- No WebAudio → mute toggle hidden, silent. No canvas 2D context → effects skipped.
- A theme effect that throws is caught (`console.error`) and the effect stops; the game goes on.
- An unknown route → home.

## Testing

- **Unit (Vitest, node):**
  - engine: all 8 win lines; a draw; illegal moves throw; `nextTurn`.
  - ai: hard never loses, checked exhaustively over every move sequence of the opponent with hard as X and as O.
    Easy always takes an immediate win; with a stubbed rng, it blocks at `< 0.5` and doesn't block at `≥ 0.5`;
    random picks stay in the empty cells.
  - resolve: inside and outside windows; year wrap (Dec 1, Dec 31, Jan 1, Jan 6 inside; Nov 30 and Jan 7 outside);
    override precedence; an invalid override; no match → default.
  - parseRoute: empty, `#/`, a known id, an unknown id, a trailing slash.
  - prefs: round trip; the in-memory fallback when storage throws.
- **Component (Vitest + jsdom):** mode picker renders; a click places a mark; a win locks the board and updates the
  score; a theme change re-renders the pieces and keeps the marks; teardown cancels a pending CPU move.
- **E2E (Playwright, Chromium, Pixel 7 viewport, against `vite preview`):** home → card → 2-player game to an X win;
  Hard mode played to the end ends in a draw or a CPU win; `?theme=christmas` sets `data-theme="christmas"`;
  switching the theme mid-game keeps the marks on the board.
- **Gates:** `npm run typecheck` (`tsc --noEmit`, strict), `npm test` (Vitest), `npm run e2e` (Playwright) and
  `npm run build` (Vite) all pass.

## Out of scope (phase 1)

Online/networked play, accounts, saved scores or stats, deploy/hosting, themes beyond default + Christmas, a second
game, PWA/offline, i18n, analytics.
