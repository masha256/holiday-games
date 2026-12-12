import type { NoteSeq } from '../themes/types';
import type { Prefs } from './prefs';

export interface Sound {
  supported: boolean;
  muted: boolean;
  setMuted(m: boolean): void;
  play(seq: NoteSeq): void;
}

const GAIN = 0.08;
const ATTACK_S = 0.005;
const RELEASE_S = 0.015;

function defaultAudioCtor(): typeof AudioContext | undefined {
  return typeof AudioContext === 'undefined' ? undefined : AudioContext;
}

/**
 * Square-wave synth. The AudioContext is created lazily: on `setMuted(false)` (which runs in a
 * click) or on the first `play` while unmuted. With no AudioContext support everything is a no-op.
 */
export function createSound(prefs: Prefs, AudioCtor: typeof AudioContext | undefined = defaultAudioCtor()): Sound {
  let muted = prefs.getMuted();
  let ctx: AudioContext | null = null;

  function audio(): AudioContext | null {
    if (!AudioCtor) return null;
    try {
      ctx ??= new AudioCtor();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch {
      return null;
    }
    return ctx;
  }

  function schedule(ac: AudioContext, seq: NoteSeq): void {
    let t = ac.currentTime;
    for (const note of seq) {
      const dur = Math.max(0, note.ms) / 1000;
      if (note.freq > 0 && dur > 0) {
        // Short attack/release so repeated notes of the same pitch stay distinct.
        const attack = Math.min(ATTACK_S, dur / 3);
        const release = Math.min(RELEASE_S, dur / 3);
        const osc = ac.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(note.freq, t);
        const gain = ac.createGain();
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(GAIN, t + attack);
        gain.gain.setValueAtTime(GAIN, t + dur - release);
        gain.gain.linearRampToValueAtTime(0, t + dur);
        osc.connect(gain).connect(ac.destination);
        osc.start(t);
        osc.stop(t + dur);
      }
      t += dur;
    }
  }

  return {
    supported: AudioCtor !== undefined,
    get muted() {
      return muted;
    },
    setMuted(m) {
      muted = m;
      prefs.setMuted(m);
      if (!m) audio();
    },
    play(seq) {
      if (muted) return;
      const ac = audio();
      if (!ac) return;
      try {
        schedule(ac, seq);
      } catch {
        // Sound is decoration; never let it break a game.
      }
    },
  };
}
