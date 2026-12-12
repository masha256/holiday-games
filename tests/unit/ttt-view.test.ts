// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { games } from '../../src/core/registry';
import { chooseMove } from '../../src/games/tic-tac-toe/ai';
import { ticTacToe } from '../../src/games/tic-tac-toe/index';
import { CPU_DELAY_MS, mountTicTacToe } from '../../src/games/tic-tac-toe/view';
import type { GameContext } from '../../src/games/types';
import type { ThemeDefinition } from '../../src/themes/types';

function theme(id: string): ThemeDefinition {
  return {
    id,
    name: id,
    cssVars: {},
    pieces: { x: `<svg data-piece="x-${id}"></svg>`, o: `<svg data-piece="o-${id}"></svg>` },
    sounds: {
      move: [{ freq: 1, ms: 1 }],
      win: [{ freq: 2, ms: 1 }],
      draw: [{ freq: 3, ms: 1 }],
    },
  };
}

const A = theme('a');
const B = theme('b');

function fakeCtx() {
  let current = A;
  const subs = new Set<(t: ThemeDefinition) => void>();
  const play = vi.fn<(seq: ThemeDefinition['sounds']['move']) => void>();
  const celebrate = vi.fn<() => void>();
  const ctx: GameContext = {
    getTheme: () => current,
    onThemeChange(cb) {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    sound: { play },
    celebrate,
  };
  return {
    ctx,
    play,
    celebrate,
    subs,
    setTheme(t: ThemeDefinition) {
      current = t;
      for (const cb of subs) cb(t);
    },
    sounds(kind: 'move' | 'win' | 'draw') {
      return play.mock.calls.filter(([seq]) => seq === A.sounds[kind] || seq === B.sounds[kind]).length;
    },
  };
}

let el: HTMLElement;
let teardown: (() => void) | null;

beforeEach(() => {
  vi.useFakeTimers();
  el = document.createElement('main');
  document.body.append(el);
  teardown = null;
});

afterEach(() => {
  teardown?.();
  el.remove();
  vi.useRealTimers();
});

function mount(rng: () => number = () => 0) {
  const f = fakeCtx();
  teardown = mountTicTacToe(el, f.ctx, { rng });
  return f;
}

const button = (name: RegExp) => {
  const b = [...el.querySelectorAll('button')].find((x) => name.test(x.textContent ?? ''));
  if (!b) throw new Error(`no button ${name}`);
  return b;
};
const cells = () => [...el.querySelectorAll<HTMLButtonElement>('.ttt-cell')];
const cell = (i: number) => {
  const c = cells()[i];
  if (!c) throw new Error(`no cell ${i}`);
  return c;
};
const marks = () => cells().map((c) => c.dataset.mark ?? '');
const status = () => el.querySelector('.ttt-status')?.textContent;
const score = (key: string) => el.querySelector(`[data-score="${key}"] .ttt-score-value`)?.textContent;
const tap = (...is: number[]) => is.forEach((i) => cell(i).click());

describe('registration', () => {
  it('registers tic-tac-toe in the arcade', () => {
    expect(ticTacToe).toMatchObject({
      id: 'tic-tac-toe',
      title: 'Tic-Tac-Toe',
      blurb: 'Three in a row. Beat the CPU or a friend.',
    });
    expect(games).toContain(ticTacToe);
    expect(CPU_DELAY_MS).toBe(400);
  });
});

describe('mode picker', () => {
  it('shows mode picker with Easy, Hard, 2 players', () => {
    mount();
    expect(button(/easy/i)).toBeTruthy();
    expect(button(/hard/i)).toBeTruthy();
    expect(button(/2 players/i)).toBeTruthy();
    expect(cells()).toHaveLength(0);
  });
});

describe('2 players', () => {
  it('a click places X then O', () => {
    mount();
    button(/2 players/i).click();
    expect(status()).toBe('X to move');
    tap(4);
    expect(marks()[4]).toBe('X');
    expect(status()).toBe('O to move');
    tap(0);
    expect(marks()[0]).toBe('O');
    expect(cell(4).innerHTML).toContain('data-piece="x-a"');
    expect(cell(0).innerHTML).toContain('data-piece="o-a"');
  });

  it('X wins highlights the line, locks the board, plays win, calls celebrate, score X=1', () => {
    const f = mount();
    button(/2 players/i).click();
    tap(0, 3, 1, 4, 2);
    expect(status()).toBe('X wins!');
    const won = cells()
      .map((c, i) => (c.classList.contains('ttt-cell--win') ? i : -1))
      .filter((i) => i >= 0);
    expect(won).toEqual([0, 1, 2]);
    expect(f.sounds('win')).toBe(1);
    expect(f.celebrate).toHaveBeenCalledTimes(1);
    expect(score('x')).toBe('1');
    expect(score('o')).toBe('0');
    expect(score('draws')).toBe('0');
    tap(5);
    expect(marks()[5]).toBe('');
  });

  it('draw plays draw and Draws=1', () => {
    const f = mount();
    button(/2 players/i).click();
    // X O X / X O O / O X X
    tap(0, 1, 2, 4, 3, 5, 7, 6, 8);
    expect(status()).toBe('Draw');
    expect(f.sounds('draw')).toBe(1);
    expect(f.sounds('win')).toBe(0);
    expect(f.celebrate).not.toHaveBeenCalled();
    expect(score('draws')).toBe('1');
  });

  it('Play again clears the board, keeps score', () => {
    mount();
    button(/2 players/i).click();
    tap(0, 3, 1, 4, 2);
    button(/play again/i).click();
    expect(marks()).toEqual(Array(9).fill(''));
    expect(cells().some((c) => c.classList.contains('ttt-cell--win'))).toBe(false);
    expect(status()).toBe('X to move');
    expect(score('x')).toBe('1');
    tap(8);
    expect(marks()[8]).toBe('X');
  });

  it('Change mode returns to the picker and resets score', () => {
    mount();
    button(/2 players/i).click();
    tap(0, 3, 1, 4, 2);
    button(/change mode/i).click();
    expect(cells()).toHaveLength(0);
    button(/2 players/i).click();
    expect(score('x')).toBe('0');
    expect(marks()).toEqual(Array(9).fill(''));
  });
});

describe('vs CPU', () => {
  it("after the player's move, CPU moves after CPU_DELAY_MS", () => {
    mount();
    button(/hard/i).click();
    expect(status()).toBe('Your move');
    tap(0);
    expect(status()).toBe('CPU is thinking…');
    vi.advanceTimersByTime(CPU_DELAY_MS - 1);
    expect(marks().filter((m) => m === 'O')).toHaveLength(0);
    vi.advanceTimersByTime(1);
    expect(marks().filter((m) => m === 'O')).toHaveLength(1);
    expect(marks()[4]).toBe('O'); // hard answers a corner with the centre
    expect(status()).toBe('Your move');
  });

  it('round 2 CPU opens as X', () => {
    mount();
    button(/hard/i).click();
    playUntilOver(); // round 1: the player is X
    expect(status()).not.toBe('Your move');
    button(/play again/i).click();
    expect(status()).toBe('CPU is thinking…');
    expect(marks()).toEqual(Array(9).fill(''));
    tap(0); // locked while the CPU opens
    expect(marks()[0]).toBe('');
    vi.advanceTimersByTime(CPU_DELAY_MS);
    expect(marks()[4]).toBe('X');
    expect(marks().filter(Boolean)).toHaveLength(1);
    expect(status()).toBe('Your move');
    tap(0);
    expect(marks()[0]).toBe('O');
  });

  it('status copy: You win! / CPU wins / Draw', () => {
    // Easy with rng → 0.99: never blocks, plays the last empty cell.
    mount(() => 0.99);
    button(/easy/i).click();
    tap(0); // X0, CPU → 8
    vi.advanceTimersByTime(CPU_DELAY_MS);
    tap(1); // X1, CPU → 7
    vi.advanceTimersByTime(CPU_DELAY_MS);
    tap(2); // X wins 0-1-2
    expect(status()).toBe('You win!');
    expect(score('you')).toBe('1');

    button(/change mode/i).click();
    button(/hard/i).click();
    tap(1); // X1, CPU 4
    vi.advanceTimersByTime(CPU_DELAY_MS);
    tap(2); // X2, CPU blocks at 0
    vi.advanceTimersByTime(CPU_DELAY_MS);
    tap(3); // CPU completes 0-4-8
    vi.advanceTimersByTime(CPU_DELAY_MS);
    expect(status()).toBe('CPU wins');
    expect(score('cpu')).toBe('1');
    expect(score('you')).toBe('0');

    button(/change mode/i).click();
    button(/hard/i).click();
    // The player answers with hard's own move, so the round must be drawn.
    for (let turn = 0; turn < 5 && !el.querySelector('.ttt-board[data-over]'); turn++) {
      const board = marks().map((m) => (m === '' ? null : (m as 'X' | 'O')));
      tap(chooseMove(board, 'X', 'hard', () => 0));
      vi.advanceTimersByTime(CPU_DELAY_MS);
    }
    expect(status()).toBe('Draw');
    expect(score('draws')).toBe('1');
  });

  it('clicks are ignored while locked or on occupied cells', () => {
    const f = mount();
    button(/hard/i).click();
    tap(0);
    tap(0); // double click on one cell
    tap(5); // during the CPU delay
    expect(marks().filter(Boolean)).toEqual(['X']);
    expect(f.sounds('move')).toBe(1);
    vi.advanceTimersByTime(CPU_DELAY_MS);
    tap(4); // occupied by the CPU
    expect(marks()[4]).toBe('O');
    expect(f.sounds('move')).toBe(2);

    button(/change mode/i).click();
    button(/2 players/i).click();
    tap(0, 3, 1, 4, 2); // X wins
    const before = marks();
    tap(5, 6); // after a result
    expect(marks()).toEqual(before);
  });

  it('theme change during CPU delay keeps one pending move', () => {
    const f = mount();
    button(/hard/i).click();
    tap(0);
    vi.advanceTimersByTime(CPU_DELAY_MS / 2);
    f.setTheme(B);
    expect(cell(0).innerHTML).toContain('data-piece="x-b"');
    expect(cell(0).innerHTML).not.toContain('x-a');
    vi.advanceTimersByTime(CPU_DELAY_MS * 3);
    expect(marks().filter((m) => m === 'O')).toHaveLength(1);
    expect(cell(4).innerHTML).toContain('data-piece="o-b"');
  });

  it('Change mode cancels the pending CPU move', () => {
    mount();
    button(/hard/i).click();
    tap(0);
    button(/change mode/i).click();
    button(/2 players/i).click();
    vi.advanceTimersByTime(CPU_DELAY_MS * 3);
    expect(marks()).toEqual(Array(9).fill(''));
    expect(status()).toBe('X to move');
  });

  it('teardown cancels timer and unsubscribes', () => {
    const f = mount();
    expect(f.subs.size).toBe(1);
    button(/hard/i).click();
    tap(0);
    const board = el.querySelector('.ttt-board');
    teardown?.();
    teardown = null;
    expect(() => vi.advanceTimersByTime(CPU_DELAY_MS * 3)).not.toThrow();
    expect(board?.querySelectorAll('[data-mark="O"]')).toHaveLength(0);
    expect(f.subs.size).toBe(0);
    expect(f.play.mock.calls).toHaveLength(1); // only the player's move
  });
});

describe('accessibility', () => {
  it('cells have aria-labels "Row r, column c, empty|X|O"', () => {
    mount();
    button(/2 players/i).click();
    expect(cell(0).getAttribute('aria-label')).toBe('Row 1, column 1, empty');
    expect(cell(5).getAttribute('aria-label')).toBe('Row 2, column 3, empty');
    tap(5, 7);
    expect(cell(5).getAttribute('aria-label')).toBe('Row 2, column 3, X');
    expect(cell(7).getAttribute('aria-label')).toBe('Row 3, column 2, O');
    expect(cells().every((c) => c.tagName === 'BUTTON')).toBe(true);
  });

  it('ArrowRight/ArrowDown move focus; Enter plays', () => {
    mount();
    button(/2 players/i).click();
    cell(0).focus();
    const key = (k: string) =>
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }));
    key('ArrowRight');
    expect(document.activeElement).toBe(cell(1));
    key('ArrowDown');
    expect(document.activeElement).toBe(cell(4));
    key('ArrowLeft');
    expect(document.activeElement).toBe(cell(3));
    key('ArrowUp');
    expect(document.activeElement).toBe(cell(0));
    key('ArrowUp'); // stays inside the grid
    expect(document.activeElement).toBe(cell(0));
    key('ArrowDown');
    key('ArrowDown');
    key('ArrowDown');
    expect(document.activeElement).toBe(cell(6));
    key('Enter');
    expect(marks()[6]).toBe('X');
    key('ArrowRight');
    key(' ');
    expect(marks()[7]).toBe('O');
  });

  it('Play again moves focus to the first cell when it had focus', () => {
    mount();
    button(/2 players/i).click();
    tap(0, 3, 1, 4, 2);
    const again = button(/play again/i);
    again.focus();
    again.click();
    expect(document.activeElement).toBe(cell(0));
  });

  it('Play again does not move focus when it did not have focus', () => {
    mount();
    button(/2 players/i).click();
    tap(0, 3, 1, 4, 2);
    button(/play again/i).click();
    expect(document.activeElement).toBe(document.body);
  });

  it('Change mode moves focus to the first mode button when it had focus', () => {
    mount();
    button(/2 players/i).click();
    const change = button(/change mode/i);
    change.focus();
    change.click();
    expect(document.activeElement).toBe(button(/cpu easy/i));
  });

  it('Change mode does not move focus when it did not have focus', () => {
    mount();
    button(/2 players/i).click();
    button(/change mode/i).click();
    expect(document.activeElement).toBe(document.body);
  });

  it('status line has aria-live="polite"', () => {
    mount();
    button(/easy/i).click();
    expect(el.querySelector('.ttt-status')?.getAttribute('aria-live')).toBe('polite');
  });

  it('move sound plays once per placed mark', () => {
    const f = mount();
    button(/hard/i).click();
    tap(0);
    expect(f.sounds('move')).toBe(1);
    vi.advanceTimersByTime(CPU_DELAY_MS);
    expect(f.sounds('move')).toBe(2);
    tap(1);
    vi.advanceTimersByTime(CPU_DELAY_MS);
    expect(f.sounds('move')).toBe(4);
    expect(f.play.mock.calls).toHaveLength(4);
  });
});

/** Player taps the first empty cell each turn, waiting out the CPU, until the round ends. */
function playUntilOver() {
  for (let guard = 0; guard < 20; guard++) {
    vi.advanceTimersByTime(CPU_DELAY_MS);
    if (!el.querySelector('.ttt-board[data-over]') && status() === 'Your move') {
      const i = marks().indexOf('');
      tap(i);
    }
    if (el.querySelector('.ttt-board[data-over]')) return;
  }
  throw new Error('round never ended');
}
