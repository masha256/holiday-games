export interface EffectsLayer {
  setAmbient(fn?: (c: HTMLCanvasElement) => () => void): void;
  celebrate(fn?: (c: HTMLCanvasElement) => void): void;
}

function makeCanvas(layer: 'ambient' | 'celebrate'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.dataset.layer = layer; // styles.css stacks the layers around the page content
  c.setAttribute('aria-hidden', 'true');
  Object.assign(c.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    pointerEvents: 'none',
  });
  return c;
}

/**
 * Two stacked full-window canvases: ambient below, celebrate above (the snow effects clear
 * their whole canvas every frame, so they can't share one). Owns the running ambient effect.
 * Everything is a no-op while `reducedMotion()` is true; a throwing effect is logged and dropped.
 */
export function createEffectsLayer(parent: HTMLElement, reducedMotion: () => boolean): EffectsLayer {
  const ambientCanvas = makeCanvas('ambient');
  const celebrateCanvas = makeCanvas('celebrate');
  parent.append(ambientCanvas, celebrateCanvas);

  const size = (): void => {
    for (const c of [ambientCanvas, celebrateCanvas]) {
      c.width = window.innerWidth;
      c.height = window.innerHeight;
    }
  };
  size();
  window.addEventListener('resize', size);

  let stopAmbient: (() => void) | null = null;

  return {
    setAmbient(fn) {
      if (stopAmbient) {
        const stop = stopAmbient;
        stopAmbient = null;
        try {
          stop();
        } catch (e) {
          console.error(e);
        }
      }
      if (!fn || reducedMotion()) return;
      size();
      try {
        stopAmbient = fn(ambientCanvas);
      } catch (e) {
        console.error(e);
      }
    },
    celebrate(fn) {
      if (!fn || reducedMotion()) return;
      size();
      try {
        fn(celebrateCanvas);
      } catch (e) {
        console.error(e);
      }
    },
  };
}
