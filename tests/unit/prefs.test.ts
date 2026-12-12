import { describe, expect, it } from 'vitest';
import { createPrefs } from '../../src/core/prefs';

function memoryStorage(): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => {
      data.delete(k);
    },
    setItem: (k, v) => {
      data.set(k, String(v));
    },
  };
}

function throwingStorage(): Storage {
  const boom = () => {
    throw new Error('SecurityError');
  };
  return { length: 0, clear: boom, getItem: boom, key: boom, removeItem: boom, setItem: boom };
}

describe('prefs', () => {
  it('round-trips theme and muted through storage under hmg.* keys', () => {
    const storage = memoryStorage();
    const prefs = createPrefs(storage);

    prefs.setTheme('xmas');
    prefs.setMuted(false);
    expect(storage.data.get('hmg.theme')).toBe('xmas');
    expect(storage.data.get('hmg.muted')).toBe('0');

    const again = createPrefs(storage);
    expect(again.getTheme()).toBe('xmas');
    expect(again.getMuted()).toBe(false);

    again.setMuted(true);
    expect(storage.data.get('hmg.muted')).toBe('1');
    again.setTheme(null);
    expect(storage.data.has('hmg.theme')).toBe(false);
    expect(again.getTheme()).toBeNull();
  });

  it('muted defaults to true', () => {
    expect(createPrefs(memoryStorage()).getMuted()).toBe(true);
  });

  it('theme defaults to null', () => {
    expect(createPrefs(memoryStorage()).getTheme()).toBeNull();
  });

  it('prefs ignores malformed muted', () => {
    const storage = memoryStorage();
    storage.setItem('hmg.muted', 'banana');
    expect(createPrefs(storage).getMuted()).toBe(true);
  });

  it('falls back to memory when storage throws', () => {
    const prefs = createPrefs(throwingStorage());
    expect(prefs.getMuted()).toBe(true);
    prefs.setTheme('spring');
    prefs.setMuted(false);
    expect(prefs.getTheme()).toBe('spring');
    expect(prefs.getMuted()).toBe(false);
    prefs.setTheme(null);
    expect(prefs.getTheme()).toBeNull();
  });

  it('createPrefs(null) works in memory', () => {
    const prefs = createPrefs(null);
    expect(prefs.getMuted()).toBe(true);
    prefs.setMuted(false);
    prefs.setTheme('xmas');
    expect(prefs.getMuted()).toBe(false);
    expect(prefs.getTheme()).toBe('xmas');
  });
});
