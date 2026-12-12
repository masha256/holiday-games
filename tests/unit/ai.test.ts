import { describe, expect, it } from 'vitest';
import { chooseMove } from '../../src/games/tic-tac-toe/ai';
import {
  emptyBoard,
  emptyCells,
  nextTurn,
  outcome,
  play,
  type Board,
  type Cell,
  type Mark,
} from '../../src/games/tic-tac-toe/engine';

function boardOf(x: number[], o: number[]): Board {
  const board: Cell[] = Array<Cell>(9).fill(null);
  for (const i of x) board[i] = 'X';
  for (const i of o) board[i] = 'O';
  return board;
}

/** Returns the values in order; throws if called more times than provided. */
function sequence(values: number[]): () => number {
  let i = 0;
  return () => {
    const v = values[i++];
    if (v === undefined) throw new Error('rng called too many times');
    return v;
  };
}

/** mulberry32: small deterministic PRNG for reproducible random tests. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Explores every legal move sequence for the opponent, with hard answering
 * each of `hardSide`'s turns. Returns the number of terminal boards reached
 * and throws if the opponent ever wins.
 */
function exploreAgainstHard(board: Board, hardSide: Mark): number {
  const result = outcome(board);
  if (result.kind !== 'ongoing') {
    expect(result.kind === 'win' && result.mark !== hardSide).toBe(false);
    return 1;
  }
  if (nextTurn(board) === hardSide) {
    return exploreAgainstHard(play(board, chooseMove(board, hardSide, 'hard', Math.random)), hardSide);
  }
  let terminals = 0;
  for (const i of emptyCells(board)) terminals += exploreAgainstHard(play(board, i), hardSide);
  return terminals;
}

describe('tic-tac-toe AI', () => {
  describe('hard', () => {
    it('hard never loses as O', () => {
      expect(exploreAgainstHard(emptyBoard(), 'O')).toBeGreaterThan(0);
    });

    it('hard never loses as X', () => {
      expect(exploreAgainstHard(emptyBoard(), 'X')).toBeGreaterThan(0);
    });

    it('hard opens in the centre', () => {
      expect(chooseMove(emptyBoard(), 'X', 'hard', () => 0)).toBe(4);
    });

    it('hard answers an empty board with the centre, without a full search', () => {
      const t0 = performance.now();
      const move = chooseMove(emptyBoard(), 'X', 'hard', () => 0);
      const elapsed = performance.now() - t0;
      expect(move).toBe(4);
      expect(elapsed).toBeLessThan(20);
    });

    it('hard takes an immediate win over a block', () => {
      // O wins at 5 (3-4-5); X threatens 2 (0-1-2), which comes earlier in the tie order.
      const board = boardOf([0, 1, 8], [3, 4]);
      expect(chooseMove(board, 'O', 'hard', () => 0)).toBe(5);
    });

    it('hard is deterministic', () => {
      const boards = [emptyBoard(), boardOf([0], []), boardOf([4], [0]), boardOf([0, 8], [4])];
      for (const board of boards) {
        const side = nextTurn(board);
        const a = chooseMove(board, side, 'hard', () => 0);
        const b = chooseMove(board, side, 'hard', () => 0.99);
        const c = chooseMove(board, side, 'hard', seeded(7));
        expect(b).toBe(a);
        expect(c).toBe(a);
      }
    });
  });

  describe('easy', () => {
    it('easy takes an immediate win', () => {
      // O wins at 5; X also threatens 2.
      const board = boardOf([0, 1, 8], [3, 4]);
      expect(chooseMove(board, 'O', 'easy', () => 0.99)).toBe(5);
    });

    it('easy blocks when rng < 0.5', () => {
      // X threatens 0-1-2, O to move.
      const board = boardOf([0, 1], [4]);
      expect(chooseMove(board, 'O', 'easy', () => 0.49)).toBe(2);
    });

    it('easy does not force a block when rng >= 0.5', () => {
      const board = boardOf([0, 1], [4]);
      const empties = emptyCells(board);
      // The block roll uses the first rng call; the random pick uses the second.
      expect(chooseMove(board, 'O', 'easy', sequence([0.5, 0]))).toBe(empties[0]);
      // empties[0] is the block cell here, so also check a pick that isn't.
      expect(chooseMove(board, 'O', 'easy', sequence([0.5, 0.99]))).toBe(empties[empties.length - 1]);
    });

    it('easy returns an empty cell', () => {
      const rng = seeded(42);
      for (let draw = 0; draw < 200; draw++) {
        // Random ongoing position: play 0-7 random moves from empty.
        let board = emptyBoard();
        const moves = Math.floor(rng() * 8);
        for (let m = 0; m < moves && outcome(board).kind === 'ongoing'; m++) {
          const empties = emptyCells(board);
          board = play(board, empties[Math.floor(rng() * empties.length)] as number);
        }
        if (outcome(board).kind !== 'ongoing') continue;
        const move = chooseMove(board, nextTurn(board), 'easy', rng);
        expect(emptyCells(board)).toContain(move);
      }
    });
  });

  it("throws when it isn't side's turn or the game is over", () => {
    expect(() => chooseMove(emptyBoard(), 'O', 'hard', () => 0)).toThrow();
    expect(() => chooseMove(emptyBoard(), 'O', 'easy', () => 0)).toThrow();
    // X has won 0-1-2; it is O's turn by count but the game is over.
    const over = boardOf([0, 1, 2], [3, 4]);
    expect(() => chooseMove(over, 'O', 'hard', () => 0)).toThrow();
    expect(() => chooseMove(over, 'O', 'easy', () => 0)).toThrow();
  });
});
