import { describe, expect, it } from 'vitest';
import type { Cell, PlacedWord, Puzzle } from '../core/types';
import { checkCells, isSolved, newProgress, nextEmptyInWord, nextIncompleteWord, revealCells, step, WRONG, wordCells } from './logic';

/**
 *   # v v .
 *   > C A T
 *   > O . .     (column 1: COW down from (1,1))
 *   . W . .
 */
function tiny(): Puzzle {
  const rows = 4;
  const cols = 4;
  const cells: Cell[] = Array.from({ length: 16 }, () => ({ kind: 'block' }) as Cell);
  const words: PlacedWord[] = [
    { id: 0, dir: 'right', row: 1, col: 1, length: 3, answer: 'CAT', clue: 'kočka', level: 'A1', pos: 'noun', clueRow: 1, clueCol: 0 },
    { id: 1, dir: 'down', row: 1, col: 1, length: 3, answer: 'COW', clue: 'kráva', level: 'A1', pos: 'noun', clueRow: 0, clueCol: 1 },
  ];
  const put = (r: number, c: number, cell: Cell) => (cells[r * cols + c] = cell);
  put(1, 0, { kind: 'clue', right: 0 });
  put(0, 1, { kind: 'clue', down: 1 });
  put(1, 1, { kind: 'letter', answer: 'C', words: { right: 0, down: 1 } });
  put(1, 2, { kind: 'letter', answer: 'A', words: { right: 0 } });
  put(1, 3, { kind: 'letter', answer: 'T', words: { right: 0 } });
  put(2, 1, { kind: 'letter', answer: 'O', words: { down: 1 } });
  put(3, 1, { kind: 'letter', answer: 'W', words: { down: 1 } });
  const stats = { words: 2, letters: 5, density: 0.2, targetShare: 1, bonusShare: 0, blocks: 0, clueCells: 2, twoLetter: 0 };
  return { rows, cols, level: 'A1', size: 'small', seed: 1, generatorVersion: 1, dataVersion: 1, cells, words, stats };
}

describe('game logic', () => {
  it('lists word cells in order', () => {
    const p = tiny();
    expect(wordCells(p, p.words[1])).toEqual([5, 9, 13]);
  });

  it('moves over non-letter cells and stops at the edge', () => {
    const p = tiny();
    expect(step(p, 5, 0, 1)).toBe(6);
    expect(step(p, 5, 0, -1)).toBeNull();
    expect(step(p, 9, -1, 0)).toBe(5);
  });

  it('finds the next empty cell and the next incomplete word', () => {
    const p = tiny();
    const pr = newProgress(p);
    pr.letters[5] = 'C';
    expect(nextEmptyInWord(p, pr, p.words[0], 5)).toBe(6);
    pr.letters[6] = 'A';
    pr.letters[7] = 'T';
    expect(nextIncompleteWord(p, pr, p.words[0])?.id).toBe(1);
  });

  it('checks and reveals', () => {
    const p = tiny();
    const pr = newProgress(p);
    pr.letters[5] = 'K';
    expect(checkCells(p, pr, [5, 6])).toBe(1);
    expect(pr.flags[5] & WRONG).toBeTruthy();
    revealCells(p, pr, [5, 6, 7, 9, 13]);
    expect(isSolved(p, pr)).toBe(true);
    expect(pr.flags[5] & WRONG).toBe(0);
  });
});
