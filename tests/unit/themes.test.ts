// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { themes } from '../../src/themes/index';
import { snowBurst, startSnow } from '../../src/themes/christmas/snow';

const REQUIRED_VARS = [
  '--bg',
  '--fg',
  '--accent-x',
  '--accent-o',
  '--board-bg',
  '--cell-bg',
  '--cell-border',
  '--highlight',
  '--font',
] as const;

describe('themes', () => {
  it('every theme defines all required CSS vars', () => {
    for (const t of themes) {
      for (const v of REQUIRED_VARS) {
        expect(t.cssVars[v], `${t.id} ${v}`).toBeTruthy();
      }
      expect(t.cssVars['--font']).toBe('"Press Start 2P", monospace');
    }
  });

  it('pieces.x/o parse as <svg> with a viewBox', () => {
    const parser = new DOMParser();
    for (const t of themes) {
      for (const markup of [t.pieces.x, t.pieces.o]) {
        const doc = parser.parseFromString(markup, 'image/svg+xml');
        expect(doc.getElementsByTagName('parsererror')).toHaveLength(0);
        const root = doc.documentElement;
        expect(root.tagName).toBe('svg');
        expect(root.getAttribute('viewBox')).toBe('0 0 16 16');
        expect(root.getElementsByTagName('rect').length).toBeGreaterThan(0);
      }
    }
  });

  it('sounds.move/win/draw are non-empty with freq >= 0 and ms > 0', () => {
    for (const t of themes) {
      for (const seq of [t.sounds.move, t.sounds.win, t.sounds.draw]) {
        expect(seq.length).toBeGreaterThan(0);
        let total = 0;
        for (const n of seq) {
          expect(n.freq).toBeGreaterThanOrEqual(0);
          expect(n.ms).toBeGreaterThan(0);
          total += n.ms;
        }
        expect(total).toBeLessThanOrEqual(2000);
      }
    }
  });

  it("ids are unique and themes[0].id === 'default'", () => {
    const ids = themes.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(themes[0]?.id).toBe('default');
    expect(themes[0]?.name).toBe('Retro');
    expect(themes[0]?.window).toBeUndefined();
  });

  it('christmas window is 12-01..01-06', () => {
    const xmas = themes.find((t) => t.id === 'christmas');
    expect(xmas?.name).toBe('Christmas');
    expect(xmas?.window).toEqual({ from: '12-01', to: '01-06' });
    expect(xmas?.effects?.ambient).toBeTypeOf('function');
    expect(xmas?.effects?.celebrate).toBeTypeOf('function');
  });
});

describe('snow', () => {
  let pending: Map<number, FrameRequestCallback>;
  let nextId: number;
  let now: number;

  function step(frames: number, dtMs = 16): void {
    for (let i = 0; i < frames; i++) {
      now += dtMs;
      const callbacks = [...pending.values()];
      pending.clear();
      for (const cb of callbacks) cb(now);
    }
  }

  function makeCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const recorder = { clearRect: vi.fn(), fillRect: vi.fn(), fillStyle: '' };
    vi.spyOn(canvas, 'getContext').mockReturnValue(
      recorder as unknown as CanvasRenderingContext2D,
    );
    return canvas;
  }

  beforeEach(() => {
    pending = new Map();
    nextId = 1;
    now = 0;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      const id = nextId++;
      pending.set(id, cb);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      pending.delete(id);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('startSnow never exceeds maxFlakes and stop() cancels the frame', () => {
    const counts: number[] = [];
    const stop = startSnow(makeCanvas(), { onFrame: (c) => counts.push(c) });
    step(500);
    expect(counts.length).toBe(500);
    expect(Math.max(...counts)).toBeLessThanOrEqual(80);
    expect(Math.max(...counts)).toBeGreaterThan(0);
    expect(pending.size).toBe(1);
    stop();
    expect(pending.size).toBe(0);
  });

  it('startSnow honours a smaller maxFlakes and clamps larger ones to 80', () => {
    const small: number[] = [];
    const big: number[] = [];
    const stopSmall = startSnow(makeCanvas(), { maxFlakes: 10, onFrame: (c) => small.push(c) });
    const stopBig = startSnow(makeCanvas(), { maxFlakes: 500, onFrame: (c) => big.push(c) });
    step(500);
    stopSmall();
    stopBig();
    expect(Math.max(...small)).toBeLessThanOrEqual(10);
    expect(Math.max(...small)).toBeGreaterThan(0);
    expect(Math.max(...big)).toBeLessThanOrEqual(80);
  });

  it('startSnow skips frames while document.hidden', () => {
    const counts: number[] = [];
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const stop = startSnow(makeCanvas(), { onFrame: (c) => counts.push(c) });
    step(50);
    expect(counts).toHaveLength(0);
    expect(pending.size).toBe(1); // still scheduled, ready to resume
    hidden.mockReturnValue(false);
    step(5);
    expect(counts).toHaveLength(5);
    stop();
  });

  it('startSnow returns a no-op stop when getContext returns null', () => {
    const canvas = document.createElement('canvas');
    vi.spyOn(canvas, 'getContext').mockReturnValue(null);
    const stop = startSnow(canvas);
    expect(pending.size).toBe(0);
    expect(() => stop()).not.toThrow();
  });

  it('snowBurst stops itself after ~1.5 s', () => {
    snowBurst(makeCanvas());
    expect(pending.size).toBe(1);
    step(60); // ~1 s
    expect(pending.size).toBe(1);
    step(60); // ~2 s total
    expect(pending.size).toBe(0);
  });

  it('snowBurst is a no-op when getContext returns null', () => {
    const canvas = document.createElement('canvas');
    vi.spyOn(canvas, 'getContext').mockReturnValue(null);
    expect(() => snowBurst(canvas)).not.toThrow();
    expect(pending.size).toBe(0);
  });
});
