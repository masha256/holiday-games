/** Hard cap on live flakes for any snow effect. */
export const MAX_FLAKES = 80;

const BURST_FLAKES = 60;
const BURST_MS = 1500;
const FLAKE_COLOR = '#f4f1e8';

export interface SnowOptions {
  /** Live flake cap; clamped to 0..MAX_FLAKES (default MAX_FLAKES). */
  maxFlakes?: number;
  /** Called after each drawn frame with the live flake count (test/diagnostic hook). */
  onFrame?(count: number): void;
}

interface Flake {
  x: number;
  y: number;
  size: number; // 1–3 px square
  vx: number; // px per second
  vy: number; // px per second
}

function makeFlake(width: number, y: number, speed = 1): Flake {
  return {
    x: Math.random() * width,
    y,
    size: 1 + Math.floor(Math.random() * 3),
    vx: (Math.random() - 0.5) * 30 * speed,
    vy: (20 + Math.random() * 40) * speed,
  };
}

/** Moves flakes by `dt` ms and draws them as pixel squares. */
function stepAndDraw(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, flakes: Flake[], dt: number): void {
  const s = dt / 1000;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = FLAKE_COLOR;
  for (const f of flakes) {
    f.x += f.vx * s;
    f.y += f.vy * s;
    if (f.x < 0) f.x += canvas.width;
    else if (f.x >= canvas.width) f.x -= canvas.width;
    ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
  }
}

/**
 * Starts gently drifting ambient snow on `canvas`. Frames are skipped while the
 * document is hidden. Returns a stop function that cancels the animation and
 * clears the canvas. If no 2D context is available, returns a no-op stop.
 */
export function startSnow(canvas: HTMLCanvasElement, opts: SnowOptions = {}): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const max = Math.max(0, Math.min(MAX_FLAKES, Math.floor(opts.maxFlakes ?? MAX_FLAKES)));
  const flakes: Flake[] = [];
  for (let i = 0; i < max; i++) flakes.push(makeFlake(canvas.width, Math.random() * canvas.height));

  let last: number | null = null;
  let raf = 0;
  const frame = (t: number): void => {
    raf = requestAnimationFrame(frame);
    if (document.hidden) {
      last = null; // don't jump on resume
      return;
    }
    const dt = last === null ? 16 : Math.min(t - last, 100);
    last = t;
    stepAndDraw(ctx, canvas, flakes, dt);
    for (const f of flakes) {
      if (f.y > canvas.height) Object.assign(f, makeFlake(canvas.width, -f.size));
    }
    opts.onFrame?.(flakes.length);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
}

/** A one-shot ~1.5 s flurry of fast snow from the top of `canvas`; stops and clears itself. */
export function snowBurst(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const flakes: Flake[] = [];
  for (let i = 0; i < BURST_FLAKES; i++) {
    flakes.push(makeFlake(canvas.width, -Math.random() * canvas.height * 0.5, 4));
  }

  let start: number | null = null;
  let last = 0;
  const frame = (t: number): void => {
    if (start === null) {
      start = t;
      last = t;
    }
    if (t - start >= BURST_MS) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    stepAndDraw(ctx, canvas, flakes, Math.min(t - last, 100));
    last = t;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
