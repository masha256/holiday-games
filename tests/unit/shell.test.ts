// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPrefs } from '../../src/core/prefs';
import type { Sound } from '../../src/core/sound';
import { createThemeController } from '../../src/core/theme-controller';
import type { GameContext, GameDefinition } from '../../src/games/types';
import { mountApp } from '../../src/shell/app';
import type { EffectsLayer } from '../../src/shell/effects-layer';
import { christmasTheme, themes } from '../../src/themes/index';

const JULY = new Date(2026, 6, 4);

function fakeGame(id: string) {
  const teardown = vi.fn();
  const mounts: { el: HTMLElement; ctx: GameContext }[] = [];
  const game: GameDefinition = {
    id,
    title: `Game ${id}`,
    blurb: `Blurb ${id}`,
    mount(el, ctx) {
      mounts.push({ el, ctx });
      el.textContent = `playing ${id}`;
      return teardown;
    },
  };
  return { game, teardown, mounts };
}

function fakeSound(opts: { supported?: boolean; muted?: boolean } = {}) {
  let muted = opts.muted ?? true;
  const sound = {
    supported: opts.supported ?? true,
    get muted() {
      return muted;
    },
    setMuted: vi.fn((m: boolean) => {
      muted = m;
    }),
    play: vi.fn(),
  } satisfies Sound;
  return sound;
}

function setup(opts: { saved?: string | null; sound?: ReturnType<typeof fakeSound> } = {}) {
  const a = fakeGame('alpha');
  const b = fakeGame('beta');
  const prefs = createPrefs(null);
  if (opts.saved !== undefined) prefs.setTheme(opts.saved);
  const effects = {
    setAmbient: vi.fn<EffectsLayer['setAmbient']>(),
    celebrate: vi.fn<EffectsLayer['celebrate']>(),
  };
  const theme = createThemeController({
    themes,
    prefs,
    today: JULY,
    urlOverride: null,
    root: document.documentElement,
    effects,
  });
  const sound = opts.sound ?? fakeSound();
  const root = document.createElement('div');
  document.body.append(root);
  const unmount = mountApp(root, { games: [a.game, b.game], theme, sound, effects });
  return { a, b, theme, sound, effects, root, unmount };
}

const view = (root: HTMLElement) => root.querySelector<HTMLElement>('main#view')!;
const picker = (root: HTMLElement) => root.querySelector<HTMLSelectElement>('header select')!;
const muteBtn = (root: HTMLElement) => root.querySelector<HTMLButtonElement>('header button[aria-label="Sound"]')!;

function go(hash: string): void {
  location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

let cleanup: (() => void) | null = null;

beforeEach(() => {
  history.replaceState(null, '', '#/');
});

afterEach(() => {
  cleanup?.();
  cleanup = null;
  document.body.innerHTML = '';
});

function start(opts?: Parameters<typeof setup>[0]) {
  const s = setup(opts);
  cleanup = s.unmount;
  return s;
}

describe('shell: home', () => {
  it('home lists a card per game plus a disabled coming-soon card', () => {
    const { root } = start();
    const cards = [...view(root).querySelectorAll<HTMLAnchorElement>('a.card')];
    expect(cards.map((c) => c.getAttribute('href'))).toEqual(['#/alpha', '#/beta']);
    expect(cards[0]!.textContent).toContain('Game alpha');
    expect(cards[0]!.textContent).toContain('Blurb alpha');
    expect(cards[0]!.textContent).toContain('PLAY');
    const soon = view(root).querySelector<HTMLElement>('.card--soon')!;
    expect(soon).not.toBeNull();
    expect(soon.tagName).not.toBe('A');
    expect(soon.getAttribute('aria-disabled')).toBe('true');
    expect(soon.textContent).toContain('More games coming soon');
    expect(view(root).textContent).toContain('SELECT A GAME');
  });
});

describe('shell: routing', () => {
  it('navigating to #/<id> mounts the game in #view', () => {
    const { root, a } = start();
    go('#/alpha');
    expect(a.mounts).toHaveLength(1);
    expect(a.mounts[0]!.el).toBe(view(root));
    expect(view(root).textContent).toBe('playing alpha');
  });

  it('route change tears down previous game', () => {
    const { root, a, b } = start();
    go('#/alpha');
    go('#/beta');
    expect(a.teardown).toHaveBeenCalledTimes(1);
    expect(b.mounts).toHaveLength(1);
    go('#/');
    expect(b.teardown).toHaveBeenCalledTimes(1);
    expect(a.teardown).toHaveBeenCalledTimes(1);
    expect(view(root).querySelectorAll('a.card')).toHaveLength(2);
  });

  it('a game route on start mounts that game', () => {
    history.replaceState(null, '', '#/beta');
    const { b } = start();
    expect(b.mounts).toHaveLength(1);
  });

  it('unmount stops the router and tears down the current game', () => {
    const { a, unmount } = start();
    go('#/alpha');
    unmount();
    cleanup = null;
    expect(a.teardown).toHaveBeenCalledTimes(1);
    go('#/beta');
    go('#/alpha');
    expect(a.mounts).toHaveLength(1);
  });

  it('builds the game context from deps', () => {
    const { a, theme, sound, effects } = start();
    go('#/alpha');
    const ctx = a.mounts[0]!.ctx;
    expect(ctx.getTheme()).toBe(theme.current());
    const seen = vi.fn();
    const off = ctx.onThemeChange(seen);
    theme.set('christmas');
    expect(seen).toHaveBeenCalledWith(christmasTheme);
    off();
    theme.set('default');
    expect(seen).toHaveBeenCalledTimes(1);
    ctx.sound.play([{ freq: 440, ms: 10 }]);
    expect(sound.play).toHaveBeenCalledWith([{ freq: 440, ms: 10 }]);
    theme.set('christmas');
    ctx.celebrate();
    expect(effects.celebrate).toHaveBeenCalledWith(christmasTheme.effects?.celebrate);
  });
});

describe('shell: header', () => {
  it('title links to #/', () => {
    const { root } = start();
    const title = root.querySelector<HTMLAnchorElement>('header a.title')!;
    expect(title.getAttribute('href')).toBe('#/');
    expect(title.textContent).toMatch(/HOLIDAY\s*MINI GAMES/);
  });

  it('the picker lists Auto plus every theme, preselected to Auto when nothing is chosen', () => {
    const { root } = start();
    const opts = [...picker(root).options];
    expect(opts.map((o) => o.textContent)).toEqual(['Auto (by date)', 'Retro', 'Christmas']);
    expect(opts.map((o) => o.value)).toEqual(['', 'default', 'christmas']);
    expect(picker(root).value).toBe('');
  });

  it('the picker is preselected to theme.selection()', () => {
    const { root } = start({ saved: 'christmas' });
    expect(picker(root).value).toBe('christmas');
  });

  it('change calls theme.set (empty → null)', () => {
    const { root, theme } = start();
    const set = vi.spyOn(theme, 'set');
    picker(root).value = 'christmas';
    picker(root).dispatchEvent(new Event('change'));
    expect(set).toHaveBeenLastCalledWith('christmas');
    expect(document.documentElement.dataset.theme).toBe('christmas');
    picker(root).value = '';
    picker(root).dispatchEvent(new Event('change'));
    expect(set).toHaveBeenLastCalledWith(null);
  });

  it('the mute button shows aria-pressed = muted and toggles sound.setMuted', () => {
    const { root, sound } = start();
    const btn = muteBtn(root);
    expect(btn.hidden).toBe(false);
    expect(btn.getAttribute('aria-pressed')).toBe('true');
    expect(btn.textContent).toBe('🔇');
    btn.click();
    expect(sound.setMuted).toHaveBeenLastCalledWith(false);
    expect(btn.getAttribute('aria-pressed')).toBe('false');
    expect(btn.textContent).toBe('🔊');
    btn.click();
    expect(sound.setMuted).toHaveBeenLastCalledWith(true);
    expect(btn.getAttribute('aria-pressed')).toBe('true');
  });

  it('the mute button starts unpressed when sound is not muted', () => {
    const { root } = start({ sound: fakeSound({ muted: false }) });
    expect(muteBtn(root).getAttribute('aria-pressed')).toBe('false');
  });

  it('the mute button is hidden when sound is unsupported', () => {
    const { root } = start({ sound: fakeSound({ supported: false }) });
    expect(muteBtn(root).hidden).toBe(true);
  });
});
