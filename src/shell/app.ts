import { startRouter, type Route } from '../core/router';
import type { Sound } from '../core/sound';
import type { ThemeController } from '../core/theme-controller';
import type { GameContext, GameDefinition } from '../games/types';
import { themes } from '../themes/index';
import type { EffectsLayer } from './effects-layer';
import { createHeader } from './header';
import { renderHome } from './home';

export interface AppDeps {
  games: GameDefinition[];
  theme: ThemeController;
  sound: Sound;
  effects: EffectsLayer;
}

/** Renders the header and `<main id="view">`, then routes home/games into the view. Returns unmount. */
export function mountApp(root: HTMLElement, deps: AppDeps): () => void {
  const { games, theme, sound, effects } = deps;

  const view = document.createElement('main');
  view.id = 'view';
  root.replaceChildren(createHeader({ themes, theme, sound }), view);

  const ctx: GameContext = {
    getTheme: () => theme.current(),
    onThemeChange: (cb) => theme.subscribe(cb),
    sound: { play: (seq) => sound.play(seq) },
    celebrate: () => effects.celebrate(theme.current().effects?.celebrate),
  };

  let teardown: (() => void) | null = null;

  function show(route: Route): void {
    if (teardown) {
      const stop = teardown;
      teardown = null;
      stop();
    }
    view.replaceChildren();
    const game = route.kind === 'game' ? games.find((g) => g.id === route.id) : undefined;
    if (game) teardown = game.mount(view, ctx);
    else renderHome(view, games);
  }

  const stopRouter = startRouter(
    games.map((g) => g.id),
    show,
  );

  return () => {
    stopRouter();
    teardown?.();
    teardown = null;
    root.replaceChildren();
  };
}
