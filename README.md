# Holiday Mini Games

A retro, pixel-styled arcade of small browser games with seasonal themes. Static site:
Vite + vanilla TypeScript, no backend, no runtime dependencies, no third-party network
requests. `npm run build` emits `dist/`, which works from any static host (asset URLs are
relative).

**Live:** https://masha256.github.io/holiday-games/. Every push to `main` is tested, built and
published by `.github/workflows/pages.yml`.

## Scripts

| Command             | What it does                                                   |
| ------------------- | -------------------------------------------------------------- |
| `npm run dev`       | Vite dev server with hot reload                                |
| `npm run build`     | Typecheck, then build the static site into `dist/`             |
| `npm run preview`   | Serve the built `dist/` locally                                |
| `npm run typecheck` | `tsc --noEmit` over `src/`, `tests/` and the Vite config       |
| `npm test`          | Unit tests (Vitest, `tests/unit/**`)                           |
| `npm run e2e`       | Playwright smoke tests (`tests/e2e/`), on a Pixel 7 profile    |

`npm run e2e` builds the site and serves it on port 4173 itself. First time only, download
the browser: `npx playwright install chromium`.

## Themes

The active theme is picked by date (each theme may declare a `window`, e.g. Christmas runs
`12-01` to `01-06`), falling back to the `default` (Retro) theme. The header picker overrides
this and the choice is remembered; "Auto (by date)" goes back to date-based picking.

For testing, force a theme with the `?theme=` query parameter, before the hash:

```
http://localhost:5173/?theme=christmas#/tic-tac-toe
```

An unknown id is ignored. Picking a theme in the header replaces the URL override.

### Adding a theme

1. Create a folder `src/themes/<id>/` with an `index.ts` exporting a `ThemeDefinition`
   (see `src/themes/types.ts` for the exact shape): `id`, `name`, optional date `window`,
   `cssVars`, the piece SVGs `pieces.x` / `pieces.o` (`src/themes/pixel-svg.ts` turns a pixel
   grid into one), the `sounds.move` / `sounds.win` / `sounds.draw` note sequences and optional
   canvas effects `effects.ambient` / `effects.celebrate`.
2. Add one line to the `themes` array in `src/themes/index.ts`.

Effects are skipped when the user prefers reduced motion.

## Games

Routes are hash-based: `#/` is the arcade home, `#/<game-id>` opens a game; unknown routes go
home.

### Adding a game

1. Create a folder `src/games/<id>/` with an `index.ts` exporting a `GameDefinition` (see
   `src/games/types.ts`): `id` (the route segment), `title`, `blurb` for the home card, and
   `mount(el, ctx)` returning a teardown function. Use `ctx` for the current theme, sounds and
   the celebrate effect.
2. Add one line to the `games` array in `src/core/registry.ts`.
