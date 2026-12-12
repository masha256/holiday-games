import { describe, expect, it } from 'vitest';
import { inWindow, resolveTheme } from '../../src/themes/resolve';
import type { MonthDay, ThemeDefinition } from '../../src/themes/types';

function fakeTheme(id: string, window?: { from: MonthDay; to: MonthDay }): ThemeDefinition {
  return {
    id,
    name: id,
    ...(window ? { window } : {}),
    cssVars: {},
    pieces: { x: '<svg></svg>', o: '<svg></svg>' },
    sounds: { move: [], win: [], draw: [] },
  };
}

const def = fakeTheme('default');
const xmas = fakeTheme('xmas', { from: '12-01', to: '01-06' });
const spring = fakeTheme('spring', { from: '03-20', to: '04-10' });
const themes = [def, xmas, spring] as const;

const on = (month: number, day: number) => new Date(2026, month - 1, day, 12);

describe('resolveTheme by date', () => {
  it.each([
    [12, 1],
    [12, 25],
    [12, 31],
    [1, 1],
    [1, 6],
  ])('%i/%i → xmas', (m, d) => {
    expect(resolveTheme(themes, on(m, d), null)).toEqual({ theme: xmas, overrideValid: true });
  });

  it.each([
    [11, 30],
    [1, 7],
    [7, 4],
  ])('%i/%i → default', (m, d) => {
    expect(resolveTheme(themes, on(m, d), null).theme).toBe(def);
  });

  it('4/1 → spring', () => {
    expect(resolveTheme(themes, on(4, 1), null).theme).toBe(spring);
  });

  it('uses local date parts on both sides of midnight', () => {
    // Precondition: TZ is pinned to a negative offset, so these local times differ from UTC.
    const lateNov30 = new Date(2026, 10, 30, 23, 30); // local Nov 30, already Dec 1 in UTC
    const earlyDec1 = new Date(2026, 11, 1, 0, 0, 1); // local Dec 1
    expect(lateNov30.getUTCDate()).toBe(1);
    expect(lateNov30.getUTCMonth()).toBe(11);

    expect(resolveTheme(themes, lateNov30, null).theme).toBe(def);
    expect(resolveTheme(themes, earlyDec1, null).theme).toBe(xmas);
  });

  it('the first matching window wins when two overlap', () => {
    const early = fakeTheme('early', { from: '12-20', to: '12-31' });
    expect(resolveTheme([def, early, xmas], on(12, 25), null).theme).toBe(early);
    expect(resolveTheme([def, xmas, early], on(12, 25), null).theme).toBe(xmas);
  });

  it('throws when there is no default theme', () => {
    expect(() => resolveTheme([xmas], on(7, 4), null)).toThrow();
  });
});

describe('resolveTheme with override', () => {
  it('a valid override wins over the date', () => {
    expect(resolveTheme(themes, on(12, 25), 'spring')).toEqual({ theme: spring, overrideValid: true });
  });

  it('an unknown override falls back to the date and is flagged invalid', () => {
    expect(resolveTheme(themes, on(12, 25), 'gone')).toEqual({ theme: xmas, overrideValid: false });
  });
});

describe('inWindow', () => {
  it('handles a non-wrapping window inclusively', () => {
    const w = { from: '03-20', to: '04-10' } as const;
    expect(inWindow('03-19', w)).toBe(false);
    expect(inWindow('03-20', w)).toBe(true);
    expect(inWindow('04-10', w)).toBe(true);
    expect(inWindow('04-11', w)).toBe(false);
  });

  it('handles a wrapping window inclusively', () => {
    const w = { from: '12-01', to: '01-06' } as const;
    expect(inWindow('11-30', w)).toBe(false);
    expect(inWindow('12-01', w)).toBe(true);
    expect(inWindow('01-06', w)).toBe(true);
    expect(inWindow('01-07', w)).toBe(false);
  });
});
