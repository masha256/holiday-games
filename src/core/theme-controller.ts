import type { EffectsLayer } from '../shell/effects-layer';
import { resolveTheme } from '../themes/resolve';
import type { ThemeDefinition } from '../themes/types';
import type { Prefs } from './prefs';

export interface ThemeController {
  current(): ThemeDefinition;
  /** URL override if present, else the saved pref, else null (= Auto). */
  selection(): string | null;
  /** null = auto; persists. */
  set(id: string | null): void;
  subscribe(cb: (t: ThemeDefinition) => void): () => void;
}

export function createThemeController(opts: {
  themes: readonly ThemeDefinition[];
  prefs: Prefs;
  today: Date;
  urlOverride: string | null;
  root: HTMLElement;
  effects: EffectsLayer;
}): ThemeController {
  const { themes, prefs, today, root, effects } = opts;
  const subscribers = new Set<(t: ThemeDefinition) => void>();

  // A stale saved id is removed; an invalid URL override is just ignored.
  if (!resolveTheme(themes, today, prefs.getTheme()).overrideValid) prefs.setTheme(null);
  let urlOverride = opts.urlOverride !== null && themes.some((t) => t.id === opts.urlOverride) ? opts.urlOverride : null;

  const selection = (): string | null => urlOverride ?? prefs.getTheme();

  let theme = resolveTheme(themes, today, selection()).theme;

  function paint(prev: ThemeDefinition | null): void {
    if (prev) for (const k of Object.keys(prev.cssVars)) root.style.removeProperty(k);
    for (const [k, v] of Object.entries(theme.cssVars)) root.style.setProperty(k, v);
    root.dataset.theme = theme.id;
    // Don't restart a running ambient effect when the theme itself didn't change.
    if (prev?.id !== theme.id) effects.setAmbient(theme.effects?.ambient);
  }

  paint(null);

  return {
    current: () => theme,
    selection,
    set(id) {
      const resolved = resolveTheme(themes, today, id);
      urlOverride = null; // an explicit pick replaces the URL override
      prefs.setTheme(resolved.overrideValid ? id : null);
      const prev = theme;
      theme = resolved.theme;
      paint(prev);
      for (const cb of [...subscribers]) cb(theme);
    },
    subscribe(cb) {
      subscribers.add(cb);
      return () => {
        subscribers.delete(cb);
      };
    },
  };
}
