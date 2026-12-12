import './styles.css';
import { createPrefs } from './core/prefs';
import { games } from './core/registry';
import { createSound } from './core/sound';
import { createThemeController } from './core/theme-controller';
import { mountApp } from './shell/app';
import { createEffectsLayer } from './shell/effects-layer';
import { themes } from './themes/index';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const prefs = createPrefs();
const sound = createSound(prefs);
const effects = createEffectsLayer(document.body, () => reducedMotion.matches);
const theme = createThemeController({
  themes,
  prefs,
  today: new Date(),
  urlOverride: new URLSearchParams(location.search).get('theme'),
  root: document.documentElement,
  effects,
});

mountApp(document.getElementById('app')!, { games, theme, sound, effects });
