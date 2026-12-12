import { normalizeClue } from '../core/normalize';
import { type Cell, type Entry, type Level, levelIndex, type PlacedWord, type Puzzle, type SizeKey } from '../core/types';
import type { Grid } from './solver';

export const GENERATOR_VERSION = 1;

export interface BuildContext {
  level: Level;
  size: SizeKey;
  seed: number;
  dataVersion: number;
  /** Entries for an answer, best clue candidates first. */
  lookup: (answer: string) => Entry[] | undefined;
}

/** Turns a solved letter grid into a puzzle: finds the words, picks clues, marks clue cells and blocks. */
export function buildPuzzle(grid: Grid, rows: number, cols: number, ctx: BuildContext): Puzzle | null {
  const isL = (r: number, c: number) => r >= 0 && c >= 0 && r < rows && c < cols && grid[r * cols + c] >= 0;
  const ch = (r: number, c: number) => String.fromCharCode(65 + grid[r * cols + c]);

  const cells: Cell[] = [];
  for (let i = 0; i < rows * cols; i++) {
    cells.push(grid[i] >= 0 ? { kind: 'letter', answer: String.fromCharCode(65 + grid[i]), words: {} } : { kind: 'block' });
  }

  const words: PlacedWord[] = [];
  const usedClues = new Set<string>();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (isL(r, c)) continue;
      for (const dir of ['right', 'down'] as const) {
        const dr = dir === 'down' ? 1 : 0;
        const dc = dir === 'right' ? 1 : 0;
        let len = 0;
        let answer = '';
        while (isL(r + dr * (len + 1), c + dc * (len + 1))) {
          answer += ch(r + dr * (len + 1), c + dc * (len + 1));
          len++;
        }
        if (len < 2) continue;
        const candidates = ctx.lookup(answer);
        const entry = candidates?.find((e) => !usedClues.has(normalizeClue(e.cs)));
        if (!entry) return null;
        usedClues.add(normalizeClue(entry.cs));
        const id = words.length;
        words.push({
          id,
          dir,
          row: r + dr,
          col: c + dc,
          length: len,
          answer,
          clue: entry.cs,
          level: entry.level,
          pos: entry.pos,
          clueRow: r,
          clueCol: c,
        });
        const clueCell = cells[r * cols + c];
        if (clueCell.kind === 'block') cells[r * cols + c] = { kind: 'clue', [dir]: id };
        else if (clueCell.kind === 'clue') clueCell[dir] = id;
        for (let k = 1; k <= len; k++) {
          const cell = cells[(r + dr * k) * cols + c + dc * k];
          if (cell.kind === 'letter') cell.words[dir] = id;
        }
      }
    }
  }

  let letters = 0;
  let crossed = 0;
  let blocks = 0;
  let clueCells = 0;
  for (const cell of cells) {
    if (cell.kind === 'letter') {
      letters++;
      if (cell.words.right !== undefined && cell.words.down !== undefined) crossed++;
    } else if (cell.kind === 'block') blocks++;
    else clueCells++;
  }
  const target = words.filter((w) => w.level === ctx.level).length;

  return {
    rows,
    cols,
    level: ctx.level,
    size: ctx.size,
    seed: ctx.seed,
    generatorVersion: GENERATOR_VERSION,
    dataVersion: ctx.dataVersion,
    cells,
    words,
    stats: {
      words: words.length,
      letters,
      density: letters ? crossed / letters : 0,
      targetShare: words.length ? target / words.length : 0,
      bonusShare: words.length ? words.filter((w) => levelIndex(w.level) > levelIndex(ctx.level)).length / words.length : 0,
      blocks,
      clueCells,
      twoLetter: words.filter((w) => w.length === 2).length,
    },
  };
}
