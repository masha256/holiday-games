// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createPrefs } from '../../src/core/prefs';
import { createThemeController } from '../../src/core/theme-controller';
import type { EffectsLayer } from '../../src/shell/effects-layer';
import { christmasTheme, defaultTheme, themes } from '../../src/themes/index';

const JULY = new Date(2026, 6, 4);
const DEC = new Date(2026, 11, 12);

function setup(opts: { today?: Date; urlOverride?: string | null; saved?: string | null } = {}) {
  const prefs = createPrefs(null);
  if (opts.saved !== undefined) prefs.setTheme(opts.saved);
  const root = document.createElement('div');
  const effects = {
    setAmbient: vi.fn<EffectsLayer['setAmbient']>(),
    celebrate: vi.fn<EffectsLayer['celebrate']>(),
  };
  const tc = createThemeController({
    themes,
    prefs,
    today: opts.today ?? JULY,
    urlOverride: opts.urlOverride ?? null,
    root,
    effects,
  });
  return { tc, prefs, root, effects };
}

describe('theme controller', () => {
  it('resolves by date and applies on create', () => {
    const { tc, root, effects } = setup({ today: DEC });
    expect(tc.current().id).toBe('christmas');
    expect(tc.selection()).toBeNull();
    expect(root.dataset.theme).toBe('christmas');
    expect(root.style.getPropertyValue('--bg')).toBe(christmasTheme.cssVars['--bg']);
    expect(effects.setAmbient).toHaveBeenCalledWith(christmasTheme.effects?.ambient);
  });

  it('the url override wins over the saved pref and is not saved', () => {
    const { tc, prefs, root } = setup({ saved: 'default', urlOverride: 'christmas' });
    expect(tc.current().id).toBe('christmas');
    expect(tc.selection()).toBe('christmas');
    expect(root.dataset.theme).toBe('christmas');
    expect(prefs.getTheme()).toBe('default');
  });

  it('an invalid url override is ignored and nothing is saved or removed', () => {
    const { tc, prefs } = setup({ saved: 'christmas', urlOverride: 'nope' });
    expect(tc.current().id).toBe('christmas');
    expect(tc.selection()).toBe('christmas');
    expect(prefs.getTheme()).toBe('christmas');
  });

  it('selection is the saved pref when there is no url override', () => {
    const { tc } = setup({ saved: 'christmas' });
    expect(tc.current().id).toBe('christmas');
    expect(tc.selection()).toBe('christmas');
  });

  it('set(id) saves and applies', () => {
    const { tc, prefs, root, effects } = setup();
    expect(root.dataset.theme).toBe('default');
    tc.set('christmas');
    expect(prefs.getTheme()).toBe('christmas');
    expect(tc.current().id).toBe('christmas');
    expect(tc.selection()).toBe('christmas');
    expect(root.dataset.theme).toBe('christmas');
    expect(root.style.getPropertyValue('--bg')).toBe(christmasTheme.cssVars['--bg']);
    expect(effects.setAmbient).toHaveBeenLastCalledWith(christmasTheme.effects?.ambient);
  });

  it('set(id) replaces a url override', () => {
    const { tc, prefs } = setup({ urlOverride: 'christmas' });
    tc.set('default');
    expect(tc.current().id).toBe('default');
    expect(tc.selection()).toBe('default');
    expect(prefs.getTheme()).toBe('default');
  });

  it('set(null) clears the pref and re-resolves by date', () => {
    const { tc, prefs, root, effects } = setup({ saved: 'christmas' });
    tc.set(null);
    expect(prefs.getTheme()).toBeNull();
    expect(tc.selection()).toBeNull();
    expect(tc.current().id).toBe('default');
    expect(root.dataset.theme).toBe('default');
    expect(root.style.getPropertyValue('--bg')).toBe(defaultTheme.cssVars['--bg']);
    expect(effects.setAmbient).toHaveBeenLastCalledWith(undefined);
  });

  it('a stale saved id is removed on create', () => {
    const { tc, prefs } = setup({ saved: 'halloween' });
    expect(prefs.getTheme()).toBeNull();
    expect(tc.selection()).toBeNull();
    expect(tc.current().id).toBe('default');
  });

  it('subscribers fire on set and stop after unsubscribe', () => {
    const { tc } = setup();
    const seen: string[] = [];
    const off = tc.subscribe((t) => seen.push(t.id));
    tc.set('christmas');
    tc.set('default');
    off();
    tc.set('christmas');
    expect(seen).toEqual(['christmas', 'default']);
  });
});
