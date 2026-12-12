import { describe, expect, it } from 'vitest';
import {
  LINES,
  emptyBoard,
  emptyCells,
  nextTurn,
  outcome,
  play,
  type Board,
  type Cell,
  type Mark,
} from '../../src/games/tic-tac-toe/engine';

function boardWith(cells: number[], mark: Mark): Board {
  const board: Cell[] = Array<Cell>(9).fill(null);
  for (const i of cells) board[i] = mark;
  return board;
}

describe('tic-tac-toe engine', () => {
  it('emptyBoard is 9 null cells', () => {
    expect(emptyBoard()).toEqual(Array(9).fill(null));
  });

  it('has 8 LINES', () => {
    expect(LINES).toHaveLength(8);
  });

  describe('each of the 8 LINES wins for X and for O', () => {
    for (const mark of ['X', 'O'] as const) {
      for (const line of LINES) {
        it(`${mark} wins on [${line.join(',')}]`, () => {
          expect(outcome(boardWith(line, mark))).toEqual({ kind: 'win', mark, line });
        });
      }
    }
  });

  it('full board with no line is a draw', () => {
    const board: Board = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'];
    expect(outcome(board)).toEqual({ kind: 'draw' });
  });

  it('empty and partial boards without a line are ongoing', () => {
    expect(outcome(emptyBoard())).toEqual({ kind: 'ongoing' });
    expect(outcome(['X', 'O', null, null, null, null, null, null, null])).toEqual({
      kind: 'ongoing',
    });
  });

  describe('nextTurn', () => {
    it('is X on an empty board', () => {
      expect(nextTurn(emptyBoard())).toBe('X');
    });

    it('is O after one X', () => {
      expect(nextTurn(boardWith([4], 'X'))).toBe('O');
    });
  });

  it("play places nextTurn's mark and returns a new board", () => {
    const start = emptyBoard();
    const afterX = play(start, 4);
    expect(afterX).not.toBe(start);
    expect(start).toEqual(Array(9).fill(null));
    expect(afterX[4]).toBe('X');
    expect(emptyCells(afterX)).toHaveLength(8);

    const afterO = play(afterX, 0);
    expect(afterO[0]).toBe('O');
    expect(afterX[0]).toBeNull();
  });

  describe('play throws', () => {
    it('on an occupied cell', () => {
      expect(() => play(play(emptyBoard(), 4), 4)).toThrow();
    });

    it.each([-1, 9])('on out-of-range index %i', (i) => {
      expect(() => play(emptyBoard(), i)).toThrow();
    });

    it('on a non-integer index', () => {
      expect(() => play(emptyBoard(), 1.5)).toThrow();
      expect(() => play(emptyBoard(), Number.NaN)).toThrow();
    });

    it('on a won board', () => {
      // X: 0,1,2 (win), O: 3,4
      const won: Board = ['X', 'X', 'X', 'O', 'O', null, null, null, null];
      expect(() => play(won, 8)).toThrow();
    });
  });

  it('emptyCells returns ascending indices', () => {
    const board: Board = [null, 'X', null, 'O', null, null, 'X', null, null];
    expect(emptyCells(board)).toEqual([0, 2, 4, 5, 7, 8]);
    expect(emptyCells(emptyBoard())).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
