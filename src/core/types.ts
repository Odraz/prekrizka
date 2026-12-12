export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Level = (typeof LEVELS)[number];

export const levelIndex = (l: Level): number => LEVELS.indexOf(l);

export type Pos = 'noun' | 'verb' | 'adj' | 'adv' | 'prep' | 'pron' | 'conj' | 'num' | 'det' | 'interj';

/** One dictionary entry: an English answer with a Czech clue. */
export interface Entry {
  en: string;
  cs: string;
  level: Level;
  pos: Pos;
  syn: string[];
  cognate?: boolean;
}

export type SizeKey = 'small' | 'medium' | 'large';

export const SIZES: Record<SizeKey, { label: string; dim: number }> = {
  small: { label: 'Malá', dim: 7 },
  medium: { label: 'Střední', dim: 10 },
  large: { label: 'Velká', dim: 13 },
};

export type Dir = 'right' | 'down';

export interface PlacedWord {
  id: number;
  dir: Dir;
  /** First letter position. */
  row: number;
  col: number;
  length: number;
  answer: string;
  clue: string;
  level: Level;
  pos: Pos;
  /** Position of the clue cell (immediately before the first letter). */
  clueRow: number;
  clueCol: number;
}

export type Cell =
  | { kind: 'letter'; answer: string; words: { right?: number; down?: number } }
  | { kind: 'clue'; right?: number; down?: number }
  | { kind: 'block' };

export interface PuzzleStats {
  words: number;
  letters: number;
  /** Fraction of letter cells that belong to two words. */
  density: number;
  /** Fraction of words whose level equals the target level. */
  targetShare: number;
  /** Fraction of words above the target level (bonus words). */
  bonusShare: number;
  blocks: number;
  clueCells: number;
  twoLetter: number;
}

export interface Puzzle {
  rows: number;
  cols: number;
  level: Level;
  size: SizeKey;
  seed: number;
  generatorVersion: number;
  dataVersion: number;
  cells: Cell[];
  words: PlacedWord[];
  stats: PuzzleStats;
}

export const cellAt = (p: { cols: number; cells: Cell[] }, r: number, c: number): Cell => p.cells[r * p.cols + c];
