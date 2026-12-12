import { normalizeClue, sameStem } from '../core/normalize';
import type { PlacedWord, Puzzle } from '../core/types';

export interface QualityLimits {
  minDensity: number;
  minTargetShare: number;
  maxBlocks: number;
  maxTwo: number;
}

/** True when the word has a same-length synonym, i.e. only crossings can tell it apart. */
export type AmbiguityCheck = (w: PlacedWord) => boolean;

/**
 * Checks every grid invariant from SPEC.md, section 4.4. Returns human-readable violations
 * (empty array = valid). `limits` adds the quality thresholds (density, target share…).
 */
export function validatePuzzle(p: Puzzle, limits?: QualityLimits, ambiguous?: AmbiguityCheck): string[] {
  const errs: string[] = [];
  const { rows, cols, cells, words } = p;
  const at = (r: number, c: number) => cells[r * cols + c];
  const isL = (r: number, c: number) => r >= 0 && c >= 0 && r < rows && c < cols && at(r, c).kind === 'letter';

  // Borders
  if (at(0, 0).kind !== 'block') errs.push('corner is not a block');
  for (let c = 0; c < cols; c++) if (isL(0, c)) errs.push(`letter in top row at ${c}`);
  for (let r = 0; r < rows; r++) if (isL(r, 0)) errs.push(`letter in left column at ${r}`);

  // Every run of >= 2 letters is exactly one word with the clue right before it.
  const wordAt = new Map<string, PlacedWord>();
  for (const w of words) wordAt.set(`${w.dir}:${w.row}:${w.col}`, w);
  let runs = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      for (const dir of ['right', 'down'] as const) {
        const dr = dir === 'down' ? 1 : 0;
        const dc = dir === 'right' ? 1 : 0;
        if (!isL(r, c) || isL(r - dr, c - dc)) continue;
        let len = 0;
        let text = '';
        while (isL(r + dr * len, c + dc * len)) {
          const cell = at(r + dr * len, c + dc * len);
          if (cell.kind === 'letter') text += cell.answer;
          len++;
        }
        if (len < 2) continue;
        runs++;
        const w = wordAt.get(`${dir}:${r}:${c}`);
        if (!w) errs.push(`run ${dir} at ${r},${c} has no word`);
        else {
          if (w.answer !== text || w.length !== len) errs.push(`word ${w.answer} does not match grid (${text})`);
          if (w.clueRow !== r - dr || w.clueCol !== c - dc) errs.push(`clue of ${w.answer} is not right before it`);
          const clueCell = at(w.clueRow, w.clueCol);
          if (clueCell.kind !== 'clue' || clueCell[dir] !== w.id) errs.push(`clue cell of ${w.answer} does not point to it`);
        }
      }
    }
  }
  if (runs !== words.length) errs.push(`runs (${runs}) != words (${words.length})`);

  // Clue cells carry >= 1 clue; blocks carry none.
  let blocks = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = at(r, c);
      if (cell.kind === 'clue' && cell.right === undefined && cell.down === undefined) errs.push(`empty clue cell ${r},${c}`);
      if (cell.kind === 'block') blocks++;
    }
  }

  // Letters: no isolated letter; crossing counts per word.
  const crossings = new Array<number>(words.length).fill(0);
  const fullyCrossed = new Array<boolean>(words.length).fill(true);
  const parent = words.map((_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = at(r, c);
      if (cell.kind !== 'letter') continue;
      const { right, down } = cell.words;
      if (right === undefined && down === undefined) errs.push(`isolated letter at ${r},${c}`);
      if (right !== undefined && down !== undefined) {
        crossings[right]++;
        crossings[down]++;
        parent[find(right)] = find(down);
      } else {
        if (right !== undefined) fullyCrossed[right] = false;
        if (down !== undefined) fullyCrossed[down] = false;
      }
    }
  }
  for (const w of words) {
    const need = w.length >= 5 ? Math.ceil(w.length / 3) : 1;
    if (crossings[w.id] < need) errs.push(`${w.answer} has ${crossings[w.id]} crossings, needs ${need}`);
    if (w.length === 2 && !fullyCrossed[w.id]) errs.push(`two-letter ${w.answer} not fully crossed`);
    if (ambiguous?.(w) && !fullyCrossed[w.id]) errs.push(`ambiguous ${w.answer} not fully crossed`);
  }
  if (words.length && new Set(words.map((w) => find(w.id))).size !== 1) errs.push('word graph is not connected');

  // Uniqueness of answers (incl. derived forms) and of normalized clues.
  for (let a = 0; a < words.length; a++) {
    for (let b = a + 1; b < words.length; b++) {
      if (sameStem(words[a].answer, words[b].answer)) errs.push(`repeated/derived answers ${words[a].answer} ${words[b].answer}`);
    }
  }
  const clues = new Set<string>();
  for (const w of words) {
    const n = normalizeClue(w.clue);
    if (clues.has(n)) errs.push(`duplicate clue "${w.clue}"`);
    clues.add(n);
  }

  if (limits) {
    const s = p.stats;
    if (s.density < limits.minDensity) errs.push(`density ${s.density.toFixed(2)} < ${limits.minDensity}`);
    if (s.targetShare < limits.minTargetShare) errs.push(`target share ${s.targetShare.toFixed(2)} < ${limits.minTargetShare}`);
    if (blocks > limits.maxBlocks) errs.push(`blocks ${blocks} > ${limits.maxBlocks}`);
    if (s.twoLetter > limits.maxTwo) errs.push(`two-letter words ${s.twoLetter} > ${limits.maxTwo}`);
  }
  return errs;
}
