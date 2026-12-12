// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEffectsLayer } from '../../src/shell/effects-layer';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('effects layer', () => {
  it('adds two fixed, aria-hidden, non-interactive canvases', () => {
    createEffectsLayer(document.body, () => false);
    const canvases = [...document.body.querySelectorAll('canvas')];
    expect(canvases).toHaveLength(2);
    for (const c of canvases) {
      expect(c.getAttribute('aria-hidden')).toBe('true');
      expect(c.style.position).toBe('fixed');
      expect(c.style.pointerEvents).toBe('none');
    }
  });

  it('never calls the ambient fn under reduced motion', () => {
    const fx = createEffectsLayer(document.body, () => true);
    const ambient = vi.fn(() => () => {});
    fx.setAmbient(ambient);
    expect(ambient).not.toHaveBeenCalled();
  });

  it('never calls the celebrate fn under reduced motion', () => {
    const fx = createEffectsLayer(document.body, () => true);
    const celebrate = vi.fn();
    fx.celebrate(celebrate);
    expect(celebrate).not.toHaveBeenCalled();
  });

  it('catches a throwing ambient fn and logs it', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fx = createEffectsLayer(document.body, () => false);
    expect(() =>
      fx.setAmbient(() => {
        throw new Error('boom');
      }),
    ).not.toThrow();
    expect(err).toHaveBeenCalled();
  });

  it('catches a throwing celebrate fn and logs it', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fx = createEffectsLayer(document.body, () => false);
    expect(() =>
      fx.celebrate(() => {
        throw new Error('boom');
      }),
    ).not.toThrow();
    expect(err).toHaveBeenCalled();
  });

  it('replacing the ambient calls the previous stop', () => {
    const fx = createEffectsLayer(document.body, () => false);
    const stopA = vi.fn();
    fx.setAmbient(() => stopA);
    expect(stopA).not.toHaveBeenCalled();
    fx.setAmbient(() => () => {});
    expect(stopA).toHaveBeenCalledTimes(1);
    fx.setAmbient(undefined);
    fx.setAmbient(undefined);
    expect(stopA).toHaveBeenCalledTimes(1);
  });

  it('clearing the ambient calls its stop', () => {
    const fx = createEffectsLayer(document.body, () => false);
    const stop = vi.fn();
    fx.setAmbient(() => stop);
    fx.setAmbient(undefined);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('ambient and celebrate receive different canvases', () => {
    const fx = createEffectsLayer(document.body, () => false);
    let a: HTMLCanvasElement | undefined;
    let c: HTMLCanvasElement | undefined;
    fx.setAmbient((canvas) => {
      a = canvas;
      return () => {};
    });
    fx.celebrate((canvas) => {
      c = canvas;
    });
    expect(a).toBeInstanceOf(HTMLCanvasElement);
    expect(c).toBeInstanceOf(HTMLCanvasElement);
    expect(a).not.toBe(c);
    // celebrate is stacked above ambient
    const canvases = [...document.body.querySelectorAll('canvas')];
    expect(canvases.indexOf(c!)).toBeGreaterThan(canvases.indexOf(a!));
    // the stylesheet stacks them by data-layer
    expect(a!.dataset.layer).toBe('ambient');
    expect(c!.dataset.layer).toBe('celebrate');
  });

  it('sizes canvases to the window before calling an effect, and on resize', () => {
    window.innerWidth = 640;
    window.innerHeight = 480;
    const fx = createEffectsLayer(document.body, () => false);
    const sizes: [number, number][] = [];
    window.innerWidth = 800;
    window.innerHeight = 600;
    fx.setAmbient((canvas) => {
      sizes.push([canvas.width, canvas.height]);
      return () => {};
    });
    fx.celebrate((canvas) => {
      sizes.push([canvas.width, canvas.height]);
    });
    expect(sizes).toEqual([
      [800, 600],
      [800, 600],
    ]);
    window.innerWidth = 1024;
    window.innerHeight = 768;
    window.dispatchEvent(new Event('resize'));
    for (const c of document.body.querySelectorAll('canvas')) {
      expect([c.width, c.height]).toEqual([1024, 768]);
    }
  });
});
