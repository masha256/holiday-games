import type { GameContext } from '../types';
import { chooseMove, type Level } from './ai';
import { emptyBoard, nextTurn, outcome, play, type Board, type Mark } from './engine';
import './ttt.css';

/** Pause before the computer's move, so it reads as a turn rather than an instant reply. */
export const CPU_DELAY_MS = 400;

type Mode = { kind: 'cpu'; level: Level } | { kind: 'pvp' };
type ScoreKey = 'you' | 'cpu' | 'x' | 'o' | 'draws';

const MODES: { label: string; mode: Mode }[] = [
  { label: 'CPU Easy', mode: { kind: 'cpu', level: 'easy' } },
  { label: 'CPU Hard', mode: { kind: 'cpu', level: 'hard' } },
  { label: '2 players', mode: { kind: 'pvp' } },
];

const ARROWS: Record<string, [number, number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

function button(className: string, text: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.textContent = text;
  b.addEventListener('click', onClick);
  return b;
}

/**
 * Renders tic-tac-toe into `el`: a mode picker, then the board, status, score and controls.
 * Returns teardown, which cancels any pending CPU move and stops listening for theme changes.
 */
export function mountTicTacToe(
  el: HTMLElement,
  ctx: GameContext,
  opts: { rng?: () => number } = {},
): () => void {
  const rng = opts.rng ?? Math.random;

  let mode: Mode = { kind: 'pvp' };
  let board: Board = emptyBoard();
  let round = 1;
  let score: Partial<Record<ScoreKey, number>> = {};
  /** Guards all board input: set during the CPU's turn and after a result. */
  let locked = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let cells: HTMLButtonElement[] = [];
  let boardEl: HTMLElement | null = null;
  let statusEl: HTMLElement | null = null;
  let scoreEl: HTMLElement | null = null;
  let againBtn: HTMLButtonElement | null = null;

  const root = document.createElement('section');
  root.className = 'ttt';
  el.replaceChildren(root);

  function cancelCpu(): void {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  /** The side the human plays vs the computer: X in odd rounds, O in even ones. */
  function playerSide(): Mark {
    return round % 2 === 1 ? 'X' : 'O';
  }

  function showPicker(): void {
    cancelCpu();
    cells = [];
    boardEl = statusEl = scoreEl = againBtn = null;
    const heading = document.createElement('h1');
    heading.className = 'ttt-heading';
    heading.textContent = 'Tic-Tac-Toe';
    const picker = document.createElement('div');
    picker.className = 'ttt-modes';
    for (const m of MODES) picker.append(button('ttt-btn', m.label, () => start(m.mode)));
    root.replaceChildren(heading, picker);
  }

  /** Runs `action`; if `trigger` had keyboard focus, moves focus to `target()` afterwards. */
  function keepFocus(trigger: HTMLElement, action: () => void, target: () => HTMLElement | null | undefined): void {
    const hadFocus = document.activeElement === trigger;
    action();
    if (hadFocus) target()?.focus();
  }

  function start(m: Mode): void {
    mode = m;
    round = 1;
    score = {};

    boardEl = document.createElement('div');
    boardEl.className = 'ttt-board';
    boardEl.setAttribute('role', 'group');
    boardEl.setAttribute('aria-label', 'Board');
    cells = Array.from({ length: 9 }, (_, i) => {
      const c = button('ttt-cell', '', () => onCell(i));
      c.addEventListener('keydown', (e) => onKey(e, i));
      return c;
    });
    boardEl.append(...cells);

    statusEl = document.createElement('p');
    statusEl.className = 'ttt-status';
    statusEl.setAttribute('aria-live', 'polite');

    scoreEl = document.createElement('dl');
    scoreEl.className = 'ttt-score';

    // Both buttons disappear from the tab order (disabled / removed), so focus follows the user.
    againBtn = button('ttt-btn ttt-btn--primary', 'Play again', () => {
      if (!againBtn) return;
      keepFocus(
        againBtn,
        () => {
          round++;
          newRound();
        },
        () => cells[0],
      );
    });
    const changeBtn: HTMLButtonElement = button('ttt-btn', 'Change mode', () =>
      keepFocus(changeBtn, showPicker, () => root.querySelector<HTMLButtonElement>('.ttt-modes button')),
    );
    const actions = document.createElement('div');
    actions.className = 'ttt-actions';
    actions.append(againBtn, changeBtn);

    root.replaceChildren(boardEl, statusEl, scoreEl, actions);
    newRound();
  }

  function newRound(): void {
    cancelCpu();
    board = emptyBoard();
    locked = false;
    render();
    if (mode.kind === 'cpu' && playerSide() !== 'X') scheduleCpu();
  }

  function onCell(i: number): void {
    if (locked || board[i] !== null) return;
    place(i);
    if (!locked && mode.kind === 'cpu') scheduleCpu();
  }

  function scheduleCpu(): void {
    if (mode.kind !== 'cpu') return;
    const { level } = mode;
    locked = true;
    render();
    timer = setTimeout(() => {
      timer = null;
      place(chooseMove(board, nextTurn(board), level, rng));
      if (outcome(board).kind === 'ongoing') locked = false;
      render();
    }, CPU_DELAY_MS);
  }

  /** Puts the next mark at `i`, plays its sound and settles a finished round. */
  function place(i: number): void {
    board = play(board, i);
    const theme = ctx.getTheme();
    ctx.sound.play(theme.sounds.move);
    const result = outcome(board);
    if (result.kind === 'win') {
      locked = true;
      bump(scoreKeyFor(result.mark));
      ctx.celebrate();
      ctx.sound.play(theme.sounds.win);
    } else if (result.kind === 'draw') {
      locked = true;
      bump('draws');
      ctx.sound.play(theme.sounds.draw);
    }
    render();
  }

  function scoreKeyFor(winner: Mark): ScoreKey {
    if (mode.kind === 'pvp') return winner === 'X' ? 'x' : 'o';
    return winner === playerSide() ? 'you' : 'cpu';
  }

  function bump(key: ScoreKey): void {
    score[key] = (score[key] ?? 0) + 1;
  }

  function statusText(): string {
    const result = outcome(board);
    if (result.kind === 'draw') return 'Draw';
    if (mode.kind === 'pvp') {
      return result.kind === 'win' ? `${result.mark} wins!` : `${nextTurn(board)} to move`;
    }
    if (result.kind === 'win') return result.mark === playerSide() ? 'You win!' : 'CPU wins';
    return nextTurn(board) === playerSide() ? 'Your move' : 'CPU is thinking…';
  }

  function render(): void {
    if (!boardEl || !statusEl || !scoreEl || !againBtn) return;
    const pieces = ctx.getTheme().pieces;
    const result = outcome(board);
    const winLine: readonly number[] = result.kind === 'win' ? result.line : [];
    cells.forEach((c, i) => {
      const mark = board[i] ?? null;
      const row = Math.floor(i / 3) + 1;
      const col = (i % 3) + 1;
      c.setAttribute('aria-label', `Row ${row}, column ${col}, ${mark ?? 'empty'}`);
      c.classList.toggle('ttt-cell--x', mark === 'X');
      c.classList.toggle('ttt-cell--o', mark === 'O');
      c.classList.toggle('ttt-cell--win', winLine.includes(i));
      if (mark) {
        c.dataset.mark = mark;
        c.innerHTML = mark === 'X' ? pieces.x : pieces.o; // trusted theme markup
      } else {
        delete c.dataset.mark;
        c.replaceChildren();
      }
    });
    boardEl.toggleAttribute('data-over', result.kind !== 'ongoing');
    statusEl.textContent = statusText();
    againBtn.disabled = result.kind === 'ongoing';
    renderScore();
  }

  function renderScore(): void {
    if (!scoreEl) return;
    const entries: [ScoreKey, string][] =
      mode.kind === 'cpu'
        ? [['you', 'You'], ['cpu', 'CPU'], ['draws', 'Draws']]
        : [['x', 'X'], ['o', 'O'], ['draws', 'Draws']];
    scoreEl.replaceChildren(
      ...entries.map(([key, label]) => {
        const item = document.createElement('div');
        item.className = 'ttt-score-item';
        item.dataset.score = key;
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        dd.className = 'ttt-score-value';
        dd.textContent = String(score[key] ?? 0);
        item.append(dt, dd);
        return item;
      }),
    );
  }

  function onKey(e: KeyboardEvent, i: number): void {
    if (e.key === 'Enter' || e.key === ' ') {
      // Handled here (not by the native click) so keyboard play works the same everywhere.
      e.preventDefault();
      onCell(i);
      return;
    }
    const step = ARROWS[e.key];
    if (!step) return;
    e.preventDefault();
    const row = Math.min(2, Math.max(0, Math.floor(i / 3) + step[0]));
    const col = Math.min(2, Math.max(0, (i % 3) + step[1]));
    cells[row * 3 + col]?.focus();
  }

  const unsubscribe = ctx.onThemeChange(() => render());
  showPicker();

  return () => {
    cancelCpu();
    unsubscribe();
    root.remove();
  };
}
