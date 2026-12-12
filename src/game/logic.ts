import type { Dir, PlacedWord, Puzzle } from '../core/types';

/** Per-cell flags. */
export const WRONG = 1;
export const REVEALED = 2;

export type GameStatus = 'playing' | 'solved' | 'solvedWithHelp';

export interface Progress {
  /** Typed letter per cell ('' = empty; non-letter cells stay ''). */
  letters: string[];
  flags: number[];
  checks: number;
  reveals: number;
  elapsedMs: number;
  status: GameStatus;
}

export interface Selection {
  cell: number;
  dir: Dir;
}

export function newProgress(p: Puzzle): Progress {
  return { letters: p.cells.map(() => ''), flags: p.cells.map(() => 0), checks: 0, reveals: 0, elapsedMs: 0, status: 'playing' };
}

export const isLetterCell = (p: Puzzle, i: number): boolean => p.cells[i]?.kind === 'letter';

export function wordCells(p: Puzzle, w: PlacedWord): number[] {
  const out: number[] = [];
  for (let k = 0; k < w.length; k++) {
    const r = w.row + (w.dir === 'down' ? k : 0);
    const c = w.col + (w.dir === 'right' ? k : 0);
    out.push(r * p.cols + c);
  }
  return out;
}

export function wordAt(p: Puzzle, cell: number, dir: Dir): PlacedWord | undefined {
  const c = p.cells[cell];
  if (c?.kind !== 'letter') return undefined;
  const id = c.words[dir];
  return id === undefined ? undefined : p.words[id];
}

/** The selection's word; falls back to the other direction when the cell has no word in `dir`. */
export function activeWord(p: Puzzle, sel: Selection): PlacedWord | undefined {
  return wordAt(p, sel.cell, sel.dir) ?? wordAt(p, sel.cell, sel.dir === 'right' ? 'down' : 'right');
}

export function normalizeSelection(p: Puzzle, sel: Selection): Selection {
  if (wordAt(p, sel.cell, sel.dir)) return sel;
  const other: Dir = sel.dir === 'right' ? 'down' : 'right';
  return wordAt(p, sel.cell, other) ? { cell: sel.cell, dir: other } : sel;
}

export function firstLetterCell(p: Puzzle): number {
  const first = orderedWords(p)[0];
  return first ? wordCells(p, first)[0] : p.cells.findIndex((c) => c.kind === 'letter');
}

/** Reading order: by position of the first letter, horizontal before vertical. */
export function orderedWords(p: Puzzle): PlacedWord[] {
  return [...p.words].sort((a, b) => a.row - b.row || a.col - b.col || (a.dir === b.dir ? 0 : a.dir === 'right' ? -1 : 1));
}

export const isWordFilled = (p: Puzzle, pr: Progress, w: PlacedWord): boolean => wordCells(p, w).every((i) => pr.letters[i] !== '');

export const isWordCorrect = (p: Puzzle, pr: Progress, w: PlacedWord): boolean =>
  wordCells(p, w).every((i) => {
    const c = p.cells[i];
    return c.kind === 'letter' && pr.letters[i] === c.answer;
  });

export function isFilled(p: Puzzle, pr: Progress): boolean {
  return p.cells.every((c, i) => c.kind !== 'letter' || pr.letters[i] !== '');
}

export function isSolved(p: Puzzle, pr: Progress): boolean {
  return p.cells.every((c, i) => c.kind !== 'letter' || pr.letters[i] === c.answer);
}

/** Marks wrong letters among `cells`; returns how many were wrong. */
export function checkCells(p: Puzzle, pr: Progress, cells: number[]): number {
  let wrong = 0;
  for (const i of cells) {
    const c = p.cells[i];
    if (c.kind !== 'letter' || pr.letters[i] === '') continue;
    if (pr.letters[i] !== c.answer) {
      pr.flags[i] |= WRONG;
      wrong++;
    }
  }
  return wrong;
}

export function revealCells(p: Puzzle, pr: Progress, cells: number[]): number {
  let n = 0;
  for (const i of cells) {
    const c = p.cells[i];
    if (c.kind !== 'letter' || pr.letters[i] === c.answer) continue;
    pr.letters[i] = c.answer;
    pr.flags[i] = (pr.flags[i] & ~WRONG) | REVEALED;
    n++;
  }
  return n;
}

export const allLetterCells = (p: Puzzle): number[] => p.cells.flatMap((c, i) => (c.kind === 'letter' ? [i] : []));

/** Next letter cell from `cell` in a grid direction, skipping clue cells and blocks; null at the edge. */
export function step(p: Puzzle, cell: number, dr: number, dc: number): number | null {
  let r = Math.floor(cell / p.cols) + dr;
  let c = (cell % p.cols) + dc;
  while (r >= 0 && c >= 0 && r < p.rows && c < p.cols) {
    const i = r * p.cols + c;
    if (isLetterCell(p, i)) return i;
    r += dr;
    c += dc;
  }
  return null;
}

/** After typing: the next empty cell of the word (wrapping inside the word), or null when the word is full. */
export function nextEmptyInWord(p: Puzzle, pr: Progress, w: PlacedWord, from: number): number | null {
  const cells = wordCells(p, w);
  const at = cells.indexOf(from);
  for (let k = 1; k <= cells.length; k++) {
    const i = cells[(at + k) % cells.length];
    if (pr.letters[i] === '') return i;
  }
  return null;
}

/** Next (or previous) word in reading order that is not completely filled; wraps around. */
export function nextIncompleteWord(p: Puzzle, pr: Progress, current: PlacedWord | undefined, backwards = false): PlacedWord | undefined {
  const list = orderedWords(p);
  if (!list.length) return undefined;
  const start = current ? list.findIndex((w) => w.id === current.id) : -1;
  for (let k = 1; k <= list.length; k++) {
    const idx = (start + (backwards ? -k : k) + list.length * 2) % list.length;
    if (!isWordFilled(p, pr, list[idx])) return list[idx];
  }
  return undefined;
}

export function firstEmptyCell(p: Puzzle, pr: Progress, w: PlacedWord): number {
  const cells = wordCells(p, w);
  return cells.find((i) => pr.letters[i] === '') ?? cells[0];
}
