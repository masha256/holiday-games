import type { ThemeDefinition } from './types';
import { defaultTheme } from './default/index';
import { christmasTheme } from './christmas/index';

/** All themes; themes[0] is the fallback default. */
export const themes: readonly ThemeDefinition[] = [defaultTheme, christmasTheme];

export { defaultTheme, christmasTheme };
