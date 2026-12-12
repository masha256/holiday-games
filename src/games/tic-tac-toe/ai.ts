import { LINES, emptyCells, nextTurn, outcome, play, type Board, type Mark } from './engine';

export type Level = 'easy' | 'hard';

/** Hard's preference among equally scored moves: centre, corners, edges. */
const TIE_ORDER = [4, 0, 2, 6, 8, 1, 3, 5, 7] as const;

/**
 * Picks the cell `side` plays next. Throws unless the game is ongoing and it
 * is `side`'s turn. Only easy consumes `rng`; hard is deterministic.
 */
export function chooseMove(board: Board, side: Mark, level: Level, rng: () => number): number {
  if (outcome(board).kind !== 'ongoing') throw new Error('Game is already over');
  if (nextTurn(board) !== side) throw new Error(`It is not ${side}'s turn`);
  return level === 'hard' ? hardMove(board, side) : easyMove(board, side, rng);
}

function hardMove(board: Board, side: Mark): number {
  // The full search from an empty board is slow on phones and always picks the centre
  // (every opening draws, and the tie order puts the centre first).
  if (board.every((c) => c === null)) return 4;
  let best = -Infinity;
  let bestMove = -1;
  for (const i of orderedEmpties(board)) {
    const score = minimax(play(board, i), side, 1);
    if (score > best) {
      best = score;
      bestMove = i;
    }
  }
  return bestMove;
}

/** Score of `board` from `side`'s point of view; `depth` is the number of moves played so far. */
function minimax(board: Board, side: Mark, depth: number): number {
  const result = outcome(board);
  if (result.kind === 'win') return result.mark === side ? 10 - depth : depth - 10;
  if (result.kind === 'draw') return 0;
  const maximizing = nextTurn(board) === side;
  let best = maximizing ? -Infinity : Infinity;
  for (const i of orderedEmpties(board)) {
    const score = minimax(play(board, i), side, depth + 1);
    best = maximizing ? Math.max(best, score) : Math.min(best, score);
  }
  return best;
}

function orderedEmpties(board: Board): number[] {
  return TIE_ORDER.filter((i) => board[i] === null);
}

function easyMove(board: Board, side: Mark, rng: () => number): number {
  const opponent: Mark = side === 'X' ? 'O' : 'X';
  const win = completingCell(board, side);
  if (win !== null) return win;
  const block = completingCell(board, opponent);
  if (block !== null && rng() < 0.5) return block;
  const empties = emptyCells(board);
  return empties[Math.floor(rng() * empties.length)] as number;
}

/** First empty cell that would complete a line of `mark`, or null. */
function completingCell(board: Board, mark: Mark): number | null {
  for (const line of LINES) {
    const marks = line.filter((i) => board[i] === mark).length;
    const empty = line.find((i) => board[i] === null);
    if (marks === 2 && empty !== undefined) return empty;
  }
  return null;
}
