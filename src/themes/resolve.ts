import type { MonthDay, ThemeDefinition } from './types';

/** Inclusive window test on zero-padded 'MM-DD' strings; `from > to` wraps the year. */
export function inWindow(md: string, w: { from: MonthDay; to: MonthDay }): boolean {
  return w.from <= w.to ? md >= w.from && md <= w.to : md >= w.from || md <= w.to;
}

function monthDay(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${mm}-${dd}`;
}

export function resolveTheme(
  themes: readonly ThemeDefinition[],
  today: Date,
  override: string | null,
): { theme: ThemeDefinition; overrideValid: boolean } {
  if (override !== null) {
    const chosen = themes.find((t) => t.id === override);
    if (chosen) return { theme: chosen, overrideValid: true };
  }
  const overrideValid = override === null;
  const md = monthDay(today);
  const dated = themes.find((t) => t.window !== undefined && inWindow(md, t.window));
  if (dated) return { theme: dated, overrideValid };
  const fallback = themes.find((t) => t.id === 'default');
  if (!fallback) throw new Error("resolveTheme: no theme with id 'default'");
  return { theme: fallback, overrideValid };
}
