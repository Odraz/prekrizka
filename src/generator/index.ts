import { deriveSeed, mulberry32 } from '../core/rng';
import { type Entry, type Level, levelIndex, type Puzzle, SIZES, type SizeKey } from '../core/types';
import { buildPuzzle } from './build';
import { prepareDict, type PreparedDict } from './prepare';
import { solve, type SolverParams } from './solver';
import { validatePuzzle, type QualityLimits } from './validate';

export { GENERATOR_VERSION } from './build';

/**
 * Quality tiers, tried in order; later tiers relax the requirements (SPEC 7.3).
 * density = share of letters in two words; innerBlocks / borderBlocks = share of cells allowed to stay
 * without a clue (inside the play area / on the top row and left column).
 */
export const TIERS = [
  { minDensity: 0.8, minTargetShare: 0.55, innerBlocks: 0.08, borderBlocks: 0.45 },
  { minDensity: 0.75, minTargetShare: 0.5, innerBlocks: 0.1, borderBlocks: 0.55 },
  { minDensity: 0.7, minTargetShare: 0.45, innerBlocks: 0.13, borderBlocks: 0.65 },
  { minDensity: 0.65, minTargetShare: 0.4, innerBlocks: 0.16, borderBlocks: 0.8 },
  { minDensity: 0.65, minTargetShare: 0.3, innerBlocks: 0.16, borderBlocks: 0.8 },
  { minDensity: 0.62, minTargetShare: 0.25, innerBlocks: 0.18, borderBlocks: 0.85 },
  { minDensity: 0.6, minTargetShare: 0.2, innerBlocks: 0.2, borderBlocks: 0.9 },
] as const;

export interface GenerateOptions {
  level: Level;
  size: SizeKey;
  seed: number;
  dataVersion: number;
  /** Search nodes per tier (the deterministic budget; ~0.5–1 M nodes per second). */
  tierNodes?: number;
  /** Stop after this many accepted puzzles in a tier and return the best one. */
  bestOf?: number;
  /** Wall-clock safety stop for the UI (does not affect determinism unless hit). */
  maxMillis?: number;
  /** First tier to try (the bench uses it to measure lower tiers). */
  startTier?: number;
  tune?: Partial<Tuning>;
}

export interface Tuning {
  /** Search nodes per attempt before restarting with a new seed. */
  attemptNodes: number;
  rowTries: number;
  pacingSlack: number;
  minClueRatio: number;
  maxClueRatio: number;
  clueBias: number;
  /** Expected share of letter cells (for turning density into a budget of single letters). */
  letterShare: number;
  /** Expected words per play-area cell (for the target-share and two-letter budgets). */
  wordsPerCell: number;
  twoShare: number;
  /** Max share of words above the target level. */
  bonusShare: number;
  /** Multiplier for the tiers' minimum target-level share (bench experiments). */
  targetShareScale: number;
}

const DEFAULT_TUNING: Tuning = {
  attemptNodes: 60_000,
  rowTries: 4,
  pacingSlack: 2,
  minClueRatio: 0.22,
  maxClueRatio: 0.42,
  clueBias: 0.5,
  letterShare: 0.7,
  wordsPerCell: 0.42,
  twoShare: 0.1,
  bonusShare: 0.25,
  targetShareScale: 1,
};

export interface GenerateResult {
  puzzle: Puzzle | null;
  tier: number;
  attempts: number;
  nodes: number;
  millis: number;
}

export function generatePuzzle(dict: PreparedDict, ambiguousSyns: Map<string, boolean>, opts: GenerateOptions): GenerateResult {
  const t0 = Date.now();
  const dim = SIZES[opts.size].dim;
  const tune = { ...DEFAULT_TUNING, ...opts.tune };
  const interior = (dim - 1) * (dim - 1);
  const estWords = interior * tune.wordsPerCell;
  const estLetters = interior * tune.letterShare;
  const tierNodes = opts.tierNodes ?? 1_200_000;
  const bestOf = opts.bestOf ?? 2;
  const maxMillis = opts.maxMillis ?? 15_000;
  const maxTwo = Math.max(1, Math.round(tune.twoShare * estWords));

  let attempts = 0;
  let nodes = 0;
  // Measured: higher levels never reach the first tiers (their words are longer and rarer), so skip them.
  const defaultStart = Math.min(2, Math.floor(levelIndex(opts.level) / 2));
  for (let tier = opts.startTier ?? defaultStart; tier < TIERS.length; tier++) {
    const t = { ...TIERS[tier], minTargetShare: TIERS[tier].minTargetShare * tune.targetShareScale };
    const maxBlocks = Math.floor(t.innerBlocks * interior);
    const maxBorderBlocks = Math.floor(t.borderBlocks * 2 * (dim - 1));
    // +1 for the corner, which is always a block.
    const limits: QualityLimits = { minDensity: t.minDensity, minTargetShare: t.minTargetShare, maxBlocks: maxBlocks + maxBorderBlocks + 1, maxTwo };
    const params: SolverParams = {
      rows: dim,
      cols: dim,
      maxClueCells: Math.round(interior * tune.maxClueRatio),
      maxBlocks,
      maxBorderBlocks,
      maxSingles: Math.floor((1 - t.minDensity) * estLetters),
      maxTwo,
      maxNonTarget: Math.floor((1 - t.minTargetShare) * estWords),
      maxBonus: Math.floor(tune.bonusShare * estWords),
      nodeLimit: tune.attemptNodes,
      clueBias: tune.clueBias,
      maxRun: Math.min(dim - 1, 7),
      rowTries: tune.rowTries,
      pacingSlack: tune.pacingSlack,
      minClueRatio: tune.minClueRatio,
    };
    const found: Puzzle[] = [];
    let tierSpent = 0;
    // The last tier keeps trying (with new seeds) until the time limit instead of a node budget.
    const lastTier = tier === TIERS.length - 1;
    for (let a = 0; (lastTier || tierSpent < tierNodes) && found.length < bestOf; a++) {
      if (lastTier && found.length) break;
      if (Date.now() - t0 > maxMillis) break;
      const rng = mulberry32(deriveSeed(opts.seed, tier * 100_000 + a));
      attempts++;
      let accepted: Puzzle | null = null;
      const out = solve(dict.trie, dict.words, params, rng, (grid) => {
        const p = buildPuzzle(grid, dim, dim, {
          level: opts.level,
          size: opts.size,
          seed: opts.seed,
          dataVersion: opts.dataVersion,
          lookup: (w) => dict.entries[dict.idOf.get(w) ?? -1],
        });
        if (!p || validatePuzzle(p, limits, (w) => ambiguousSyns.get(w.answer) === true).length) return false;
        accepted = p;
        return true;
      });
      tierSpent += out.nodes;
      if (accepted) found.push(accepted);
    }
    nodes += tierSpent;
    if (found.length) {
      found.sort((a, b) => score(b) - score(a));
      return { puzzle: found[0], tier, attempts, nodes, millis: Date.now() - t0 };
    }
    if (Date.now() - t0 > maxMillis) break;
  }
  return { puzzle: null, tier: -1, attempts, nodes, millis: Date.now() - t0 };
}

export function score(p: Puzzle): number {
  const s = p.stats;
  return s.density * 2 + s.targetShare - (s.blocks / (p.rows * p.cols)) * 3 - s.twoLetter * 0.02;
}

/** Answers that have a same-length synonym somewhere in the pool (only crossings disambiguate them). */
export function ambiguityMap(entries: readonly Entry[]): Map<string, boolean> {
  const m = new Map<string, boolean>();
  for (const e of entries) if (e.syn.some((s) => s.length === e.en.length && s !== e.en)) m.set(e.en, true);
  return m;
}

export function prepareFor(all: readonly Entry[], two: readonly Entry[], level: Level, size: SizeKey): PreparedDict {
  return prepareDict(all, two, level, SIZES[size].dim - 1);
}
