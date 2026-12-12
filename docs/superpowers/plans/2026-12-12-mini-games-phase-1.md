# Holiday Mini Games Phase 1 Implementation Plan

Linear: RET-298

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static retro arcade site with a tic-tac-toe game (vs CPU easy/hard, 2 players), a date-driven theme system and a default + Christmas theme.

**Architecture:** Vite + vanilla TypeScript. The pure modules (engine, ai, resolve, parseRoute) are unit-tested exhaustively; a thin DOM layer (shell, game view) is tested under jsdom; one Playwright smoke test runs against `vite preview`. Games and themes plug in through `GameDefinition` and `ThemeDefinition` (spec § Contracts).

**Tech Stack:** Node 26, Vite 8, TypeScript 7 (strict), Vitest 5 + jsdom, @playwright/test (Chromium).

**Spec:** `docs/superpowers/specs/2026-12-12-mini-games-phase-1-design.md`

## Global Constraints

- Frontend only; `npm run build` emits a static `dist/` that works from any static host. No backend, no third-party network requests at runtime (fonts self-hosted).
- Runtime dependencies: **none**. Dev dependencies only: `vite`, `typescript`, `vitest`, `jsdom`, `@playwright/test`.
- TypeScript `strict: true`, `noUncheckedIndexedAccess: true`; ES modules; target ES2022.
- Routes are hash routes: `#/` home, `#/<gameId>` game; unknown → home with the hash rewritten to `#/`.
- Theme windows are inclusive `MM-DD`; `from > to` wraps the year. Christmas window `12-01`→`01-06`.
- Sound is muted by default; the mute state and theme override persist in `localStorage` under the keys `hmg.theme` and `hmg.muted`.
- `prefers-reduced-motion: reduce` disables ambient and celebrate effects and CSS transitions.
- Ambient snow ≤ 80 flakes, paused while `document.hidden`.
- The CPU move delay is 400 ms (`CPU_DELAY_MS = 400`), cancelled by teardown and Change mode.
- Hard AI tie order `[4, 0, 2, 6, 8, 1, 3, 5, 7]`; scores `10 - depth` (win), `depth - 10` (loss), `0` (draw).
- Easy AI block probability: block when `rng() < 0.5`.
- Board sized `min(90vw, 60vh, 420px)`; cells ≥ 64 px; cells are `<button>`s with `aria-label="Row r, column c, empty|X|O"` (1-based).
- Commit messages carry the task's sub-ticket ID.

## Review Focus

1. **A theme switch while the CPU is "thinking":** the pending move must still land exactly once, and the pieces re-render — Task 7 test `theme change during CPU delay keeps one pending move`.
2. **Rapid double tap on a cell or on Play again** (mobile): no double move, no move placed during the CPU's turn — Task 7 test `clicks are ignored while locked or on occupied cells`.
3. **Navigating away mid-game then back:** the old timer and theme subscription are gone, and a fresh game starts — Task 7 test `teardown cancels timer and unsubscribes`; Task 6 test `route change tears down previous game`.
4. **Storage present but holding junk** (`hmg.muted = "banana"`, a removed theme id): treat it as the default, and remove the stale theme — Task 3 tests `prefs ignores malformed muted` and resolve `invalid override`.
5. **Date edge at midnight / timezone:** resolution uses the visitor's *local* month-day (`getMonth()/getDate()`), not UTC — Task 3 test `uses local date parts`.

---

### Task 1: Project scaffold and tic-tac-toe engine — RET-300

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html` (minimal placeholder `<div id="app">`), `src/main.ts` (empty boot stub), `src/games/tic-tac-toe/engine.ts`
- Test: `tests/unit/engine.test.ts`

**Interfaces:**
- Produces:
  - `type Mark = 'X' | 'O'`; `type Cell = Mark | null`; `type Board = readonly Cell[]` (length 9, row-major)
  - `type Outcome = { kind: 'win'; mark: Mark; line: [number, number, number] } | { kind: 'draw' } | { kind: 'ongoing' }`
  - `emptyBoard(): Board`, `nextTurn(board: Board): Mark`, `outcome(board: Board): Outcome`, `play(board: Board, i: number): Board`, `emptyCells(board: Board): number[]`, `LINES: readonly [number, number, number][]`
  - npm scripts: `dev`, `build` (`tsc --noEmit && vite build`), `preview`, `typecheck`, `test` (`vitest run`), `e2e` (added in Task 8)

- [ ] **Step 1: Scaffold.** `package.json` (`"type": "module"`, `"private": true`, dev deps from Global Constraints, latest versions), `tsconfig.json` per Global Constraints with `"types": ["vite/client"]`, `vite.config.ts` with a `test` block (`environment: 'node'`, `include: ['tests/unit/**/*.test.ts']`). Run `npm install`. Add `package-lock.json` to the commit.
- [ ] **Step 2: Write the failing tests** in `tests/unit/engine.test.ts`:
  - `each of the 8 LINES wins for X and for O`: for each line, a board with that line filled → `outcome` = `{kind:'win', mark, line}`.
  - `full board with no line is a draw`: `['X','O','X','X','O','O','O','X','X']` → `{kind:'draw'}`.
  - `nextTurn`: empty → `'X'`; after one X → `'O'`.
  - `play places nextTurn's mark and returns a new board` (the input is unchanged).
  - `play throws` on an occupied cell, `i` of -1 or 9, a non-integer, or a board whose outcome isn't `ongoing`.
  - `emptyCells` returns ascending indices.
- [ ] **Step 3: Run** `npm test` → FAIL (module missing).
- [ ] **Step 4: Implement `engine.ts`.**
- [ ] **Step 5: Run** `npm test && npm run typecheck` → PASS.
- [ ] **Step 6: Commit** `git commit -m "feat: scaffold + tic-tac-toe engine (<this task's sub-ticket ID>)"`.

### Task 2: Computer player — RET-301

**Files:**
- Create: `src/games/tic-tac-toe/ai.ts`
- Test: `tests/unit/ai.test.ts`

**Interfaces:**
- Consumes: Task 1 engine.
- Produces: `type Level = 'easy' | 'hard'`; `chooseMove(board: Board, side: Mark, level: Level, rng: () => number): number`. Precondition: `outcome(board).kind === 'ongoing'` and `nextTurn(board) === side` (it throws otherwise).

- [ ] **Step 1: Write the failing tests:**
  - `hard never loses as O`: depth-first over every legal X move sequence, with hard answering each O turn; assert no terminal outcome is `{win, mark:'X'}`.
  - `hard never loses as X`: the same with hard opening.
  - `hard opens in the centre` (empty board → `4`) and `hard takes an immediate win over a block`.
  - `hard is deterministic` (the same board gives the same move with different rngs).
  - `easy takes an immediate win` (rng always 0.99).
  - `easy blocks when rng < 0.5`: X threatens 0-1-2, O to move, rng `() => 0.49` → `2`.
  - `easy does not force a block when rng >= 0.5`: same board, an rng sequence `[0.5, 0]` → `emptyCells[0]` (the random pick uses the second rng call).
  - `easy returns an empty cell` for 200 seeded random draws.
  - `throws when it isn't side's turn or the game is over`.
- [ ] **Step 2: Run** `npm test -- ai` → FAIL.
- [ ] **Step 3: Implement.** Hard: minimax over `emptyCells` iterated in the tie order `[4,0,2,6,8,1,3,5,7]`, keeping the first best (strict `>`), scores per Global Constraints. Easy: win → block (consumes one `rng()` only when a block exists) → `empties[Math.floor(rng() * empties.length)]`.
- [ ] **Step 4: Run** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5: Commit** `feat: tic-tac-toe AI easy/hard (<this task's sub-ticket ID>)`.

### Task 3: Theme contract, resolution and prefs — RET-302

**Files:**
- Create: `src/themes/types.ts`, `src/themes/resolve.ts`, `src/core/prefs.ts`
- Test: `tests/unit/resolve.test.ts`, `tests/unit/prefs.test.ts`

**Interfaces:**
- Produces:
  - `types.ts`: `MonthDay`, `Note`, `NoteSeq`, `ThemeDefinition` exactly as in spec § Contracts.
  - `resolveTheme(themes: readonly ThemeDefinition[], today: Date, override: string | null): { theme: ThemeDefinition; overrideValid: boolean }`. `overrideValid` is `true` when the override is null or names a theme. The fallback is the theme with id `'default'` (it throws if that's missing).
  - `inWindow(md: string /* 'MM-DD' */, w: { from: MonthDay; to: MonthDay }): boolean`.
  - `interface Prefs { getTheme(): string | null; setTheme(id: string | null): void; getMuted(): boolean; setMuted(m: boolean): void }`; `createPrefs(storage?: Storage | null): Prefs`. Keys are `hmg.theme` and `hmg.muted` (`'1'`/`'0'`); `setTheme(null)` removes the key.

- [ ] **Step 1: Write the failing resolve tests** with fake themes `default` (no window), `xmas` (`12-01`→`01-06`) and `spring` (`03-20`→`04-10`):
  - Dec 1, Dec 25, Dec 31, Jan 1, Jan 6 → xmas; Nov 30, Jan 7 → default; Apr 1 → spring; Jul 4 → default.
  - Override `'spring'` on Dec 25 → spring, `overrideValid: true`; override `'gone'` → xmas, `overrideValid: false`.
  - `uses local date parts`: `new Date(2026, 11, 1, 0, 0, 1)` (local) → xmas.
  - The first matching window wins when two overlap (order of `themes`).
- [ ] **Step 2: Write the failing prefs tests:** a round trip with an in-memory `Storage` stub; `muted defaults to true`; `prefs ignores malformed muted` (`'banana'` → `true`); `falls back to memory when storage throws` (a stub whose `getItem`/`setItem` throw: set and then get work within the instance); `createPrefs(null)` works.
- [ ] **Step 3: Run** → FAIL.
- [ ] **Step 4: Implement** `types.ts`, `resolve.ts` (zero-padded month-day string compare; wrap when `from > to`), `prefs.ts` (try/catch each storage call and switch to a `Map` on the first throw; default arg `globalThis.localStorage` read inside a try).
- [ ] **Step 5: Run** `npm test && npm run typecheck` → PASS.
- [ ] **Step 6: Commit** `feat: theme contract, date resolution, prefs (<this task's sub-ticket ID>)`.

### Task 4: Default and Christmas themes — RET-303

**Files:**
- Create: `src/themes/default/index.ts`, `src/themes/christmas/index.ts`, `src/themes/christmas/snow.ts`, `src/themes/index.ts`, `public/fonts/PressStart2P-Regular.woff2`, `public/fonts/OFL.txt`
- Test: `tests/unit/themes.test.ts` (jsdom environment via a `// @vitest-environment jsdom` header)

**Interfaces:**
- Consumes: Task 3 `ThemeDefinition`.
- Produces: `themes: readonly ThemeDefinition[]` (`[defaultTheme, christmasTheme]`); ids `'default'` (name "Retro") and `'christmas'` (name "Christmas"). Every theme sets the CSS vars `--bg`, `--fg`, `--accent-x`, `--accent-o`, `--board-bg`, `--cell-bg`, `--cell-border`, `--highlight`, `--font` (`'"Press Start 2P", monospace'`). The snow export is `startSnow(canvas: HTMLCanvasElement, opts?: { maxFlakes?: number }): () => void` and `snowBurst(canvas: HTMLCanvasElement): void` (~1.5 s, self-stopping).

- [ ] **Step 1: Write the failing tests:**
  - `every theme defines all required CSS vars`, `pieces.x/o parse as <svg> with a viewBox` (DOMParser), `sounds.move/win/draw are non-empty with freq >= 0 and ms > 0`, `ids are unique and themes[0].id === 'default'`.
  - `christmas window is 12-01..01-06`.
  - `startSnow never exceeds maxFlakes and stop() cancels the frame`: stub `canvas.getContext` returning a recorder, stub `requestAnimationFrame`/`cancelAnimationFrame`, step 500 frames, assert the live flake count ≤ 80 (expose the count through an optional `opts.onFrame?(count)` hook) and that after `stop()` no frame is pending.
  - `startSnow returns a no-op stop when getContext returns null`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Pixel-art SVGs use `shape-rendering="crispEdges"` with `<rect>` pixels, viewBox `0 0 16 16`: a red/white candy-cane X and a green wreath O with a red bow; default plain X/O drawn in `currentColor`. Christmas `win` = the "Jingle Bells" opening phrase (E E E · E E E · E G C D E) as square notes; keep each sequence ≤ 2 s. Snow: 1–3 px squares, random drift, skip frames while `document.hidden`. Download Press Start 2P woff2 + OFL from the Google Fonts repo (`github.com/google/fonts/tree/main/ofl/pressstart2p`; convert TTF→woff2 if only TTF is available, or ship the TTF and name the file accordingly).
- [ ] **Step 4: Run** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5: Commit** `feat: default + christmas themes, snow effect, pixel font (<this task's sub-ticket ID>)`.

### Task 5: Core runtime: router, registry, sound, theme controller, effects layer — RET-304

**Files:**
- Create: `src/core/router.ts`, `src/core/registry.ts`, `src/core/sound.ts`, `src/core/theme-controller.ts`, `src/shell/effects-layer.ts`, `src/games/types.ts`
- Test: `tests/unit/router.test.ts`, `tests/unit/theme-controller.test.ts` (jsdom), `tests/unit/sound.test.ts`

**Interfaces:**
- Consumes: Task 3 (`resolveTheme`, `Prefs`), Task 4 (`themes`).
- Produces:
  - `src/games/types.ts`: `GameContext`, `GameDefinition` exactly as in spec § Contracts.
  - `type Route = { kind: 'home' } | { kind: 'game'; id: string } | { kind: 'notfound' }`; `parseRoute(hash: string, gameIds: readonly string[]): Route`; `startRouter(gameIds, onRoute: (r: Route) => void): () => void` (it listens to `hashchange`, fires once on start, and on `notfound` rewrites the hash with `history.replaceState(null, '', '#/')` (no new history entry, so Back still works — Ruling R12) and calls `onRoute({ kind: 'home' })` directly).
  - `registry.ts`: `games: GameDefinition[]` (empty here; Task 7 adds tic-tac-toe) and `gameIds(): string[]`.
  - `interface Sound { supported: boolean; muted: boolean; setMuted(m: boolean): void; play(seq: NoteSeq): void }`; `createSound(prefs: Prefs, AudioCtor?: typeof AudioContext | undefined): Sound`. The AudioContext is created lazily on the first `play` while unmuted (or on `setMuted(false)`, which runs inside a click); gain 0.08; square wave; each note gets a short attack/release envelope (~5 ms / ~15 ms) so repeated notes stay distinct (Ruling R7).
  - `interface ThemeController { current(): ThemeDefinition; selection(): string | null /* URL override if present, else saved pref, else null = Auto */; set(id: string | null): void /* null = auto; persists */; subscribe(cb): () => void }`; `createThemeController(opts: { themes; prefs; today: Date; urlOverride: string | null; root: HTMLElement; effects: EffectsLayer })`. Applying a theme sets each css var on `root.style`, `root.dataset.theme = id`, calls `effects.setAmbient(theme.effects?.ambient)`, notifies subscribers.
  - `interface EffectsLayer { setAmbient(fn?: (c: HTMLCanvasElement) => () => void): void; celebrate(fn?: (c: HTMLCanvasElement) => void): void }`; `createEffectsLayer(parent: HTMLElement, reducedMotion: () => boolean): EffectsLayer`. Two stacked fixed, `pointer-events:none`, `aria-hidden` canvases sized to the window (resized on `resize`): one for the ambient effect, one above it for celebrate (both snow effects clear their whole canvas every frame, so they must not share one — Ruling R5). Canvases are sized to the window (`width = innerWidth`, `height = innerHeight`) before any effect fn is called (Ruling R6). Both methods are no-ops under reduced motion; each effect call is wrapped in try/catch → `console.error` and stop.

- [ ] **Step 1: Write the failing tests:**
  - router: `''`/`'#'`/`'#/'` → home; `'#/tic-tac-toe'` and `'#/tic-tac-toe/'` with the id registered → game; `'#/nope'` → notfound; `startRouter` rewrites notfound to `#/` (jsdom).
  - theme-controller: the urlOverride wins and **is not saved**; `set('christmas')` saves and applies (`root.dataset.theme`, a css var); `set(null)` clears the pref and re-resolves by date; a stale saved id is removed on create; subscribers fire on set and stop after unsubscribe; `effects.setAmbient` is called with the new theme's ambient.
  - effects-layer: `reducedMotion() → true` means the ambient fn is never called; a throwing ambient fn is caught (spy on `console.error`) and doesn't rethrow; replacing the ambient calls the previous stop; `ambient and celebrate receive different canvases`.
  - sound: `supported:false` when AudioCtor is undefined and `play` doesn't throw; muted by default → `play` creates no context; after `setMuted(false)` `play` schedules one oscillator per non-rest note (fake AudioContext recorder); `setMuted` persists to prefs.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test && npm run typecheck` → PASS.
- [ ] **Step 5: Commit** `feat: router, registry, sound, theme controller, effects layer (<this task's sub-ticket ID>)`.

### Task 6: Shell: header, arcade home, boot — RET-305

**Files:**
- Create: `src/shell/header.ts`, `src/shell/home.ts`, `src/shell/app.ts`, `src/styles.css`
- Modify: `index.html` (lang, viewport meta, title "Holiday Mini Games", `<link>` to styles via the import in main), `src/main.ts`
- Test: `tests/unit/shell.test.ts` (jsdom)

**Interfaces:**
- Consumes: Task 5 everything; `games` from the registry.
- Produces: `mountApp(root: HTMLElement, deps: { games: GameDefinition[]; theme: ThemeController; sound: Sound; effects: EffectsLayer }): () => void` in `app.ts`. It renders `<header>` + `<main id="view">`, starts the router, mounts home or a game into `#view`, and builds each game's `GameContext` from deps (`celebrate` → `effects.celebrate(theme.current().effects?.celebrate)`). `main.ts` reads `?theme=` from `location.search`, `matchMedia('(prefers-reduced-motion: reduce)')`, creates prefs/sound/effects/theme, calls `mountApp(document.getElementById('app')!, …)`.

- [ ] **Step 1: Write the failing tests** (with a fake game whose `mount` records calls and returns a spy teardown):
  - `home lists a card per game plus a disabled coming-soon card`; the card links to `#/<id>`.
  - `navigating to #/<id> mounts the game in #view`; `route change tears down previous game` (spy called once).
  - header: the picker has the options `Auto (by date)`, `Retro`, `Christmas`, preselected to `theme.selection()` (null → Auto); `change` calls `theme.set`. The mute button shows `aria-pressed` = muted, toggles `sound.setMuted`, and is hidden when `!sound.supported`.
  - `title links to #/`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** `styles.css`: `@font-face` for Press Start 2P (`font-display: swap`, `src: url('/fonts/PressStart2P-Regular.woff2') format('woff2')` — Task 4 shipped it there); all colours from vars; `image-rendering: pixelated`; mobile-first layout; `@media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important } }`.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run build` → PASS. Run `npm run dev` and check in a phone-sized browser window that home renders in both themes (`?theme=christmas`).
- [ ] **Step 5: Commit** `feat: shell, header, arcade home, boot (<this task's sub-ticket ID>)`.

### Task 7: Tic-tac-toe view and registration — RET-306

**Files:**
- Create: `src/games/tic-tac-toe/view.ts`, `src/games/tic-tac-toe/index.ts`, `src/games/tic-tac-toe/ttt.css`
- Modify: `src/core/registry.ts` (add the game)
- Test: `tests/unit/ttt-view.test.ts` (jsdom, `vi.useFakeTimers()`)

**Interfaces:**
- Consumes: Tasks 1–2 (engine, ai), Task 5 `GameContext`.
- Produces: `ticTacToe: GameDefinition` (`id: 'tic-tac-toe'`, `title: 'Tic-Tac-Toe'`, `blurb: 'Three in a row. Beat the CPU or a friend.'`); `export const CPU_DELAY_MS = 400`; `mountTicTacToe(el, ctx, opts?: { rng?: () => number }): () => void`.

- [ ] **Step 1: Write the failing tests** (a fake ctx with a controllable theme, a `sound.play` spy and a `celebrate` spy):
  - `shows mode picker with Easy, Hard, 2 players`.
  - 2 players: `a click places X then O`; `X wins highlights the line, locks the board, plays win, calls celebrate, score X=1`; `draw plays draw and Draws=1`; `Play again clears the board, keeps score`; `Change mode returns to the picker and resets score`.
  - vs CPU: `after the player's move, CPU moves after CPU_DELAY_MS` (no CPU mark at 399 ms, one at 400 ms); `round 2 CPU opens as X` (the player is O); status copy `"Your move"` / `"CPU is thinking…"` / `"You win!"` / `"CPU wins"` / `"Draw"`; 2-player copy `"X to move"` / `"X wins!"`.
  - `clicks are ignored while locked or on occupied cells` (during the CPU delay, after a result, a double click on one cell).
  - `theme change during CPU delay keeps one pending move`: switch theme mid-delay → the pieces' SVG changes and exactly one CPU mark appears after the timer.
  - `teardown cancels timer and unsubscribes`: teardown during the delay → no mark, no throw after advancing timers; the theme subscription count goes back to 0.
  - `cells have aria-labels "Row r, column c, empty|X|O"`; `ArrowRight/ArrowDown move focus; Enter plays`.
  - `status line has aria-live="polite"`.
  - `move sound plays once per placed mark`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement.** Board: a CSS grid at `width: min(90vw, 60vh, 420px); aspect-ratio: 1`, cells `min-height: 64px`, pieces from `ctx.getTheme().pieces` via `innerHTML` (trusted theme markup). One `locked` flag guards input. Register the game in `registry.ts`.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run build` → PASS; play a few games in `npm run dev` (phone viewport, both themes).
- [ ] **Step 5: Commit** `feat: tic-tac-toe view + registration (<this task's sub-ticket ID>)`.

### Task 8: Playwright smoke test and final gates — RET-307

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/smoke.spec.ts`, `README.md`
- Modify: `package.json` (add the `e2e` script: `playwright test`)

**Interfaces:**
- Consumes: the built app (Tasks 1–7).
- Produces: `npm run e2e`; a README with the scripts, how to add a theme (one folder + a line in `src/themes/index.ts`) and a game (one folder + a line in `src/core/registry.ts`), and `?theme=` for testing.

- [ ] **Step 1: Config.** `webServer: { command: 'npm run build && npm run preview -- --port 4173 --strictPort', url: 'http://localhost:4173', reuseExistingServer: false }`, a single project `devices['Pixel 7']` (Chromium). Install the browser: `npx playwright install chromium` (if system libraries are missing, report BLOCKED with the error; don't install OS packages).
- [ ] **Step 2: Write the tests:**
  - `home → card → 2 players → X wins`: tap cells 0,3,1,4,2 → the status reads `X wins!`, three cells highlighted.
  - `hard mode never lets the player win`: pick Hard and tap the first empty cell each turn until the game ends (wait for the status to leave `CPU is thinking…`) → the status is `Draw` or `CPU wins`.
  - `?theme=christmas applies`: `html[data-theme="christmas"]`.
  - `switching theme mid-game keeps marks`: 2 players, place 2 marks, pick Retro in the header picker → `data-theme="default"`, 2 cells still labelled X/O.
  - `unknown route goes home`: `/#/nope` → URL hash `#/`, the arcade card is visible.
  - `reduced motion disables snow`: context with `reducedMotion: 'reduce'`, `/?theme=christmas` → after ~500 ms the ambient canvas (`canvas[data-layer="ambient"]`) has no non-transparent pixels (read via `getImageData` in `page.evaluate`) (Ruling R14).
  - Mode buttons are labelled `CPU Easy`, `CPU Hard`, `2 players` (spec § Tic-tac-toe).
- [ ] **Step 3: Run** `npm run e2e` → PASS.
- [ ] **Step 4: Final gates:** `npm run typecheck && npm test && npm run e2e && npm run build` all green; record the counts.
- [ ] **Step 5: Commit** `test: playwright smoke + README (<this task's sub-ticket ID>)`.
