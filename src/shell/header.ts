import type { Sound } from '../core/sound';
import type { ThemeController } from '../core/theme-controller';
import type { ThemeDefinition } from '../themes/types';

const AUTO = ''; // <select> value for "Auto (by date)" → theme.set(null)

/** The always-visible header: title (link home), theme picker and mute toggle. */
export function createHeader(deps: {
  themes: readonly ThemeDefinition[];
  theme: ThemeController;
  sound: Sound;
}): HTMLElement {
  const { themes, theme, sound } = deps;
  const header = document.createElement('header');
  header.className = 'site-header';

  const title = document.createElement('a');
  title.className = 'title';
  title.href = '#/';
  title.innerHTML = 'HOLIDAY<br>MINI GAMES';

  const controls = document.createElement('div');
  controls.className = 'controls';

  const picker = document.createElement('select');
  picker.setAttribute('aria-label', 'Theme');
  picker.append(new Option('Auto (by date)', AUTO));
  for (const t of themes) picker.append(new Option(t.name, t.id));
  picker.value = theme.selection() ?? AUTO;
  picker.addEventListener('change', () => theme.set(picker.value === AUTO ? null : picker.value));

  const mute = document.createElement('button');
  mute.type = 'button';
  mute.className = 'mute';
  mute.setAttribute('aria-label', 'Sound');
  mute.hidden = !sound.supported;
  const paintMute = (): void => {
    mute.setAttribute('aria-pressed', String(sound.muted));
    mute.textContent = sound.muted ? '🔇' : '🔊';
  };
  paintMute();
  mute.addEventListener('click', () => {
    sound.setMuted(!sound.muted);
    paintMute();
  });

  controls.append(picker, mute);
  header.append(title, controls);
  return header;
}
