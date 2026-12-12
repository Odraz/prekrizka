import type { Rng } from '../core/rng';
import { sameStem } from '../core/normalize';
import { DEAD, ROOT, Trie } from './trie';

/** A distinct answer string known to the solver. */
export interface WordInfo {
  text: string;
  /** Belongs to the target level (counts toward the target share). */
  target: boolean;
  /** Above the target level (bonus filler). */
  bonus: boolean;
  /** Two-letter word from the curated list. */
  two: boolean;
  /** Has a same-length synonym: every letter must be crossed. */
  ambiguous: boolean;
}

export interface SolverParams {
  rows: number;
  cols: number;
  /** Max non-letter cells inside the play area (rows/cols >= 1). */
  maxClueCells: number;
  /** Max cells inside the play area that end up with no clue. */
  maxBlocks: number;
  /** Max border cells (top row / left column, corner excluded) that end up with no clue. */
  maxBorderBlocks: number;
  /** Max letters that belong to only one word. */
  maxSingles: number;
  maxTwo: number;
  maxNonTarget: number;
  maxBonus: number;
  /** Search nodes before giving up on this attempt. */
  nodeLimit: number;
  /** Probability of trying a clue cell before letters where closing a word is possible. */
  clueBias: number;
  /** Longest allowed word. */
  maxRun: number;
  /** Complete rows a row may hand to the next row before the search backs out of it (bounded backtracking). */
  rowTries: number;
  /** Budgets (singles, blocks) are paced over the rows: after k rows only max * k / (rows + 1) + slack may be used. */
  pacingSlack: number;
  /** Rows must keep at least this share of clue cells (paced, with the same slack) so runs stay short. */
  minClueRatio: number;
}

/** Grid code: -1 = clue/block, 0..25 = letter. */
export type Grid = Int8Array;

export interface SolveOutcome {
  grid: Grid | null;
  nodes: number;
  aborted: boolean;
  /** Deepest cell index reached (diagnostics). */
  maxDepth: number;
}

const NONLETTER = -1;
const UNSET = -2;

/**
 * Builds the layout and the fill at the same time: a depth-first search over the play-area cells, starting
 * at the bottom-right corner and going right-to-left, bottom-to-top. That order handles the hardest part
 * first (words must end exactly at the right and bottom edges) and makes block detection exact: when a cell
 * becomes a clue cell, the cells after it (where its words would go) are already known.
 *
 * Runs are therefore built from their last letter backwards, over a trie of reversed words (`trie` must be
 * built from reversed strings; word ids refer to `words`).
 *
 * Each cell becomes either a letter (allowed only while the horizontal and vertical runs stay reversed
 * prefixes of words that still fit) or a clue cell (allowed only when the runs it closes are complete,
 * unused words or single crossed letters). Local invariants are enforced while searching; `accept` gets
 * every complete grid for the global ones (connectivity, clue choice) and may reject it.
 */
export function solve(trie: Trie, words: readonly WordInfo[], p: SolverParams, rng: Rng, accept: (grid: Grid) => boolean): SolveOutcome {
  const R = p.rows;
  const C = p.cols;
  const W = C - 1;
  const N = (R - 1) * (C - 1);
  const g: Grid = new Int8Array(R * C).fill(UNSET);
  for (let c = 0; c < C; c++) g[c] = NONLETTER;
  for (let r = 0; r < R; r++) g[r * C] = NONLETTER;

  /** Vertical run below the current row in each column (built upwards). */
  const vNode = new Int32Array(C);
  const vLen = new Int32Array(C);
  /** Cells that must become letters (a crossing is needed through them). */
  const must = new Uint8Array(R * C);
  const mustTrail: number[] = [];
  const used = new Uint8Array(words.length);
  const usedList: number[] = [];
  let clueCells = 0;
  let blocks = 0;
  let borderBlocks = 0;
  let singles = 0;
  let two = 0;
  let nonTarget = 0;
  let bonus = 0;
  let nodes = 0;
  let aborted = false;
  let found: Grid | null = null;
  let maxDepth = 0;

  const isLetter = (r: number, c: number): boolean => r >= 1 && c >= 1 && r < R && c < C && g[r * C + c] >= 0;

  // ---------- word bookkeeping
  const canUse = (id: number): boolean => {
    if (id < 0 || used[id]) return false;
    const w = words[id];
    if (w.two && two >= p.maxTwo) return false;
    if (!w.target && nonTarget >= p.maxNonTarget) return false;
    if (w.bonus && bonus >= p.maxBonus) return false;
    for (const u of usedList) if (sameStem(words[u].text, w.text)) return false;
    return true;
  };
  const take = (id: number): void => {
    used[id] = 1;
    usedList.push(id);
    if (words[id].two) two++;
    if (!words[id].target) nonTarget++;
    if (words[id].bonus) bonus++;
  };
  const undoWords = (len: number): void => {
    while (usedList.length > len) {
      const id = usedList.pop()!;
      used[id] = 0;
      if (words[id].two) two--;
      if (!words[id].target) nonTarget--;
      if (words[id].bonus) bonus--;
    }
  };

  // ---------- required crossings
  const mark = (i: number): void => {
    must[i]++;
    mustTrail.push(i);
  };
  const undoMust = (len: number): void => {
    while (mustTrail.length > len) must[mustTrail.pop()!]--;
  };
  /** Letter (r, c) of the current row needs a vertical word through it (rows below are known). */
  const needV = (r: number, c: number): boolean => {
    if (isLetter(r + 1, c)) return true;
    if (r - 1 >= 1) {
      mark((r - 1) * C + c);
      return true;
    }
    return false;
  };
  /** Letter (r, c) needs a horizontal word through it (cells to its right are known). */
  const needH = (r: number, c: number): boolean => {
    if (isLetter(r, c + 1)) return true;
    if (c - 1 >= 1) {
      const left = g[r * C + c - 1];
      if (left >= 0) return true;
      if (left === NONLETTER) return false;
      mark(r * C + c - 1);
      return true;
    }
    return false;
  };
  const crossingsNeeded = (len: number): number => (len >= 5 ? Math.ceil(len / 3) : 1);

  /** Horizontal word in row r (the current row), cells c0..c0+len-1. */
  const closeH = (node: number, r: number, c0: number, len: number): boolean => {
    const id = trie.isWord(node) ? trie.wordId[node] : -1;
    if (!canUse(id)) return false;
    take(id);
    const w = words[id];
    if (w.two || w.ambiguous) {
      for (let k = 0; k < len; k++) if (!needV(r, c0 + k)) return false;
    } else if (r === 1) {
      let crossed = 0;
      for (let k = 0; k < len; k++) if (isLetter(r + 1, c0 + k)) crossed++;
      if (crossed < crossingsNeeded(len)) return false;
    }
    return true;
  };
  /** Vertical word in column c, cells r0..r0+len-1 (rows below r0 are complete). */
  const closeV = (node: number, r0: number, c: number, len: number): boolean => {
    const id = trie.isWord(node) ? trie.wordId[node] : -1;
    if (!canUse(id)) return false;
    take(id);
    const w = words[id];
    if (w.two || w.ambiguous) {
      for (let k = 0; k < len; k++) if (!needH(r0 + k, c)) return false;
      return true;
    }
    let crossedOrOpen = 0;
    for (let k = 0; k < len; k++) {
      const i = (r0 + k) * C + c;
      if (isLetter(r0 + k, c + 1) || (c - 1 >= 1 && g[i - 1] !== NONLETTER)) crossedOrOpen++;
    }
    return crossedOrOpen >= crossingsNeeded(len);
  };

  // ---------- pacing
  const rowsDone = (r: number): number => R - r;
  const paced = (max: number, r: number): number => Math.min(max, Math.floor((max * rowsDone(r)) / (R + 1)) + p.pacingSlack);
  const enoughClues = (r: number, c: number): boolean => c > 1 || clueCells >= p.minClueRatio * rowsDone(r) * W - p.pacingSlack;

  // ---------- row lookahead
  // Can the rest of row r (columns c..1, with the horizontal run `node` to the right) still be completed,
  // given the vertical runs below? Exact for the dictionary/edge rules, relaxed for the global counters, so
  // it never prunes a valid grid. Memoized per row "entry" (the rows below are fixed while in the row).
  const S = trie.size + 1;
  const memo = new Int8Array(R * C * S);
  const memoStamp = new Int32Array(R * C * S);
  const rowStamp = new Int32Array(R);
  const rowTried = new Int32Array(R + 1);
  let stampCounter = 0;
  const lenOf = (node: number): number => (node === ROOT ? 0 : node === DEAD ? 1 : trie.depth[node]);
  const vClosable = (r: number, c: number): boolean => {
    const vl = vLen[c];
    if (vl >= 2) return trie.isWord(vNode[c]);
    if (vl === 1) return isLetter(r + 1, c - 1) || isLetter(r + 1, c + 1);
    return true;
  };
  const feas = (r: number, c: number, node: number): boolean => {
    const len = lenOf(node);
    if (c === 0) return len < 2 || trie.isWord(node);
    const k = (r * C + c) * S + (node === DEAD ? S - 1 : node);
    if (memoStamp[k] === rowStamp[r]) return memo[k] === 1;
    let res = false;
    if (!must[r * C + c] && (len < 2 || trie.isWord(node)) && vClosable(r, c)) res = feas(r, c - 1, ROOT);
    const vl = vLen[c];
    if (!res && len < p.maxRun && vl < p.maxRun) {
      for (let l = 0; l < 26 && !res; l++) {
        const nh = len === 0 ? trie.child(ROOT, l) || DEAD : trie.child(node, l);
        if (!nh || (len + 1 >= 2 && trie.minRemain[nh] > c - 1)) continue;
        const nv = vl === 0 ? trie.child(ROOT, l) || DEAD : trie.child(vNode[c], l);
        if (!nv || (vl + 1 >= 2 && trie.minRemain[nv] > r - 1)) continue;
        res = feas(r, c - 1, nh);
      }
    }
    memoStamp[k] = rowStamp[r];
    memo[k] = res ? 1 : 0;
    return res;
  };

  // ---------- search
  const letterKeys = new Float64Array(N * 26);
  const letterH = new Int32Array(N * 26);
  const letterV = new Int32Array(N * 26);

  const rec = (idx: number, hNode: number, hLen: number): boolean => {
    if (aborted) return false;
    if (++nodes > p.nodeLimit) {
      aborted = true;
      return false;
    }
    if (idx > maxDepth) maxDepth = idx;
    if (idx === N) {
      const copy = g.slice();
      if (!accept(copy)) return false;
      found = copy;
      return true;
    }
    const r = R - 1 - ((idx / W) | 0);
    const c = C - 1 - (idx % W);
    const i = r * C + c;
    const vl = vLen[c];
    const base = idx * 26;
    if (c === C - 1) {
      rowStamp[r] = ++stampCounter;
      rowTried[r] = 0;
      if (r < R - 1 && ++rowTried[r + 1] > p.rowTries) return false;
    } else if (rowTried[r] > p.rowTries) return false;

    const order: number[] = [];
    if (hLen < p.maxRun && vl < p.maxRun) {
      for (let l = 0; l < 26; l++) {
        const nh = hLen === 0 ? trie.child(ROOT, l) || DEAD : trie.child(hNode, l);
        if (!nh) continue;
        if (hLen + 1 >= 2 && trie.minRemain[nh] > c - 1) continue;
        const nv = vl === 0 ? trie.child(ROOT, l) || DEAD : trie.child(vNode[c], l);
        if (!nv) continue;
        if (vl + 1 >= 2 && trie.minRemain[nv] > r - 1) continue;
        if (c > 1 && !feas(r, c - 1, nh)) continue;
        const wh = nh === DEAD ? 0.01 : trie.weight[nh];
        const wv = nv === DEAD ? 0.01 : trie.weight[nv];
        letterKeys[base + l] = Math.pow(rng(), 1 / (Math.sqrt(wh * wv) + 1e-9));
        letterH[base + l] = nh;
        letterV[base + l] = nv;
        order.push(l);
      }
      order.sort((a, b) => letterKeys[base + b] - letterKeys[base + a]);
    }

    if (!must[i] && (c === 1 || feas(r, c - 1, ROOT))) {
      const closesWord = hLen >= 2 || vl >= 2;
      const makesSingle = hLen === 1 || vl === 1;
      if (closesWord && !makesSingle && rng() < p.clueBias) order.unshift(NONLETTER);
      else order.push(NONLETTER);
    }

    for (const l of order) {
      const ok =
        l === NONLETTER
          ? tryClue(r, c, i, hNode, hLen, idx)
          : tryLetter(r, c, i, l, letterH[base + l], hLen + 1, letterV[base + l], vl + 1, idx);
      if (ok) return true;
      if (aborted) return false;
    }
    return false;
  };

  const tryLetter = (r: number, c: number, i: number, l: number, nh: number, nhLen: number, nv: number, nvLen: number, idx: number): boolean => {
    const snapW = usedList.length;
    const snapM = mustTrail.length;
    const snapS = singles;
    const snapB = borderBlocks;
    const oldVNode = vNode[c];
    const oldVLen = vLen[c];
    g[i] = l;
    vNode[c] = nv;
    vLen[c] = nvLen;

    let ok = true;
    if (c === 1) {
      // The run reaches the left border: (r, 0) carries its clue.
      if (nhLen >= 2) ok = closeH(nh, r, 1, nhLen);
      else {
        singles++;
        borderBlocks++;
        ok = needV(r, c);
      }
    }
    if (ok && r === 1) {
      // The run reaches the top border: (0, c) carries its clue.
      if (nvLen >= 2) ok = closeV(nv, 1, c, nvLen);
      else {
        singles++;
        borderBlocks++;
        ok = needH(r, c);
      }
    }
    if (ok && singles <= paced(p.maxSingles, r) && borderBlocks <= p.maxBorderBlocks && enoughClues(r, c)) {
      if (c === 1 ? rec(idx + 1, ROOT, 0) : rec(idx + 1, nh, nhLen)) return true;
    }
    borderBlocks = snapB;
    singles = snapS;
    undoMust(snapM);
    undoWords(snapW);
    vNode[c] = oldVNode;
    vLen[c] = oldVLen;
    g[i] = UNSET;
    return false;
  };

  const tryClue = (r: number, c: number, i: number, hNode: number, hLen: number, idx: number): boolean => {
    const snapW = usedList.length;
    const snapM = mustTrail.length;
    const snapS = singles;
    const snapB = borderBlocks;
    const snapBlocks = blocks;
    const oldVNode = vNode[c];
    const oldVLen = vLen[c];

    let ok = true;
    if (hLen >= 2) ok = closeH(hNode, r, c + 1, hLen);
    else if (hLen === 1) {
      singles++;
      ok = needV(r, c + 1);
    }
    if (ok && oldVLen >= 2) ok = closeV(oldVNode, r + 1, c, oldVLen);
    else if (ok && oldVLen === 1) {
      singles++;
      ok = needH(r + 1, c);
    }
    // Exact: the cells after this clue cell are already known.
    if (hLen < 2 && oldVLen < 2) blocks++;
    if (c === 1) borderBlocks++; // (r, 0) has no word to its right
    if (r === 1) borderBlocks++; // (0, c) has no word below
    g[i] = NONLETTER;
    vNode[c] = ROOT;
    vLen[c] = 0;
    clueCells++;
    if (
      ok &&
      clueCells <= p.maxClueCells &&
      singles <= paced(p.maxSingles, r) &&
      blocks <= paced(p.maxBlocks, r) &&
      borderBlocks <= p.maxBorderBlocks &&
      enoughClues(r, c) &&
      rec(idx + 1, ROOT, 0)
    )
      return true;
    clueCells--;
    blocks = snapBlocks;
    borderBlocks = snapB;
    singles = snapS;
    undoMust(snapM);
    undoWords(snapW);
    vNode[c] = oldVNode;
    vLen[c] = oldVLen;
    g[i] = UNSET;
    return false;
  };

  rec(0, ROOT, 0);
  return { grid: found, nodes, aborted, maxDepth };
}
