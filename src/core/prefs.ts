export interface Prefs {
  getTheme(): string | null;
  setTheme(id: string | null): void;
  getMuted(): boolean;
  setMuted(m: boolean): void;
}

const THEME_KEY = 'hmg.theme';
const MUTED_KEY = 'hmg.muted';

function defaultStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** Prefs over `storage`; falls back to an in-memory Map if storage is absent or throws. */
export function createPrefs(storage: Storage | null = defaultStorage()): Prefs {
  let backing: Storage | null = storage;
  const memory = new Map<string, string>();

  function get(key: string): string | null {
    if (backing) {
      try {
        return backing.getItem(key);
      } catch {
        backing = null;
      }
    }
    return memory.get(key) ?? null;
  }

  function set(key: string, value: string | null): void {
    if (backing) {
      try {
        if (value === null) backing.removeItem(key);
        else backing.setItem(key, value);
        return;
      } catch {
        backing = null;
      }
    }
    if (value === null) memory.delete(key);
    else memory.set(key, value);
  }

  return {
    getTheme: () => get(THEME_KEY),
    setTheme: (id) => set(THEME_KEY, id),
    getMuted: () => get(MUTED_KEY) !== '0',
    setMuted: (m) => set(MUTED_KEY, m ? '1' : '0'),
  };
}
