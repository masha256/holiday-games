export type Mark = 'X' | 'O';
export type Cell = Mark | null;
/** 9 cells, row-major. */
export type Board = readonly Cell[];

export type Outcome =
  | { kind: 'win'; mark: Mark; line: [number, number, number] }
  | { kind: 'draw' }
  | { kind: 'ongoing' };

export const LINES: readonly [number, number, number][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function emptyBoard(): Board {
  return Array<Cell>(9).fill(null);
}

/** X always moves first, so it is X's turn whenever the marks are level. */
export function nextTurn(board: Board): Mark {
  let x = 0;
  let o = 0;
  for (const cell of board) {
    if (cell === 'X') x++;
    else if (cell === 'O') o++;
  }
  return x <= o ? 'X' : 'O';
}

export function outcome(board: Board): Outcome {
  for (const line of LINES) {
    const [a, b, c] = line;
    const mark = board[a];
    if (mark && mark === board[b] && mark === board[c]) {
      return { kind: 'win', mark, line: [a, b, c] };
    }
  }
  return emptyCells(board).length === 0 ? { kind: 'draw' } : { kind: 'ongoing' };
}

export function emptyCells(board: Board): number[] {
  const cells: number[] = [];
  board.forEach((cell, i) => {
    if (cell === null) cells.push(i);
  });
  return cells;
}

/** Returns a new board with nextTurn's mark at `i`; the input is not modified. */
export function play(board: Board, i: number): Board {
  if (!Number.isInteger(i) || i < 0 || i >= board.length) {
    throw new RangeError(`Invalid cell index: ${i}`);
  }
  if (board[i] !== null) {
    throw new Error(`Cell ${i} is already occupied`);
  }
  if (outcome(board).kind !== 'ongoing') {
    throw new Error('Game is already over');
  }
  const next = board.slice();
  next[i] = nextTurn(board);
  return next;
}
