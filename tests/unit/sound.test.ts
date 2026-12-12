import { describe, expect, it } from 'vitest';
import { createPrefs } from '../../src/core/prefs';
import { createSound } from '../../src/core/sound';

/** Records what a test AudioContext was asked to do. */
function fakeAudio() {
  const log = { contexts: 0, oscillators: [] as { type: string; freq: number; start: number; stop: number }[] };
  class FakeParam {
    value = 0;
    setValueAtTime(v: number) {
      this.value = v;
      return this;
    }
    linearRampToValueAtTime(v: number) {
      this.value = v;
      return this;
    }
  }
  class FakeNode {
    connect<T>(n: T): T {
      return n;
    }
  }
  class FakeCtx {
    currentTime = 1;
    state = 'running';
    destination = new FakeNode();
    constructor() {
      log.contexts++;
    }
    resume() {
      return Promise.resolve();
    }
    createGain() {
      return Object.assign(new FakeNode(), { gain: new FakeParam() });
    }
    createOscillator() {
      const rec = { type: '', freq: 0, start: -1, stop: -1 };
      log.oscillators.push(rec);
      const frequency = new FakeParam();
      return {
        frequency,
        connect<T>(n: T): T {
          return n;
        },
        set type(t: string) {
          rec.type = t;
        },
        start(t: number) {
          rec.freq = frequency.value;
          rec.start = t;
        },
        stop(t: number) {
          rec.stop = t;
        },
      };
    }
  }
  return { log, Ctor: FakeCtx as unknown as typeof AudioContext };
}

describe('sound', () => {
  it('is unsupported without an AudioContext and play does not throw', () => {
    const prefs = createPrefs(null);
    prefs.setMuted(false);
    const s = createSound(prefs, undefined);
    expect(s.supported).toBe(false);
    expect(() => s.play([{ freq: 440, ms: 100 }])).not.toThrow();
    expect(() => s.setMuted(false)).not.toThrow();
  });

  it('is muted by default and play creates no context', () => {
    const { log, Ctor } = fakeAudio();
    const s = createSound(createPrefs(null), Ctor);
    expect(s.supported).toBe(true);
    expect(s.muted).toBe(true);
    s.play([{ freq: 440, ms: 100 }]);
    expect(log.contexts).toBe(0);
  });

  it('after setMuted(false), play schedules one square oscillator per non-rest note, back to back', () => {
    const { log, Ctor } = fakeAudio();
    const s = createSound(createPrefs(null), Ctor);
    s.setMuted(false);
    expect(s.muted).toBe(false);
    s.play([
      { freq: 440, ms: 100 },
      { freq: 0, ms: 50 },
      { freq: 440, ms: 100 },
    ]);
    expect(log.contexts).toBe(1);
    expect(log.oscillators).toEqual([
      { type: 'square', freq: 440, start: 1, stop: 1.1 },
      { type: 'square', freq: 440, start: expect.closeTo(1.15, 9), stop: expect.closeTo(1.25, 9) },
    ]);
    s.play([{ freq: 220, ms: 10 }]);
    expect(log.contexts).toBe(1);
  });

  it('setMuted persists to prefs', () => {
    const prefs = createPrefs(null);
    const s = createSound(prefs, fakeAudio().Ctor);
    s.setMuted(false);
    expect(prefs.getMuted()).toBe(false);
    s.setMuted(true);
    expect(prefs.getMuted()).toBe(true);
    expect(s.muted).toBe(true);
  });

  it('starts unmuted when prefs say so', () => {
    const prefs = createPrefs(null);
    prefs.setMuted(false);
    expect(createSound(prefs, fakeAudio().Ctor).muted).toBe(false);
  });
});
