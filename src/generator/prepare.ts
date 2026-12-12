import { type Entry, type Level, levelIndex } from '../core/types';
import type { WordInfo } from './solver';
import { Trie } from './trie';

export interface PreparedDict {
  level: Level;
  maxLen: number;
  /** Trie of the reversed answers (the solver builds words from their last letter). */
  trie: Trie;
  words: WordInfo[];
  idOf: Map<string, number>;
  /** Entries per word id, best clue candidates first. */
  entries: Entry[][];
}

/** How many levels above the target may be used as (bonus) filler. */
export const BONUS_LEVELS = 2;

/**
 * Builds the solver dictionary for a target level: every entry at or below the level (lower levels act as
 * filler), entries up to BONUS_LEVELS above it (bonus filler), plus the curated two-letter words.
 * Preference weights: target level > lower levels > higher levels.
 */
export function prepareDict(all: readonly Entry[], twoLetter: readonly Entry[], level: Level, maxLen: number): PreparedDict {
  const li = levelIndex(level);
  const byWord = new Map<string, Entry[]>();
  const add = (e: Entry) => {
    if (e.en.length > maxLen) return;
    const list = byWord.get(e.en);
    if (list) list.push(e);
    else byWord.set(e.en, [e]);
  };
  for (const e of all) if (levelIndex(e.level) <= li + BONUS_LEVELS && e.en.length >= 3) add(e);
  for (const e of twoLetter) if (levelIndex(e.level) <= li) add(e);

  const words: WordInfo[] = [];
  const weights: number[] = [];
  const entries: Entry[][] = [];
  for (const [text, list] of [...byWord.entries()].sort(([a], [b]) => (a < b ? -1 : 1))) {
    // Prefer the target level, then lower levels (nearest first), then higher ones; non-cognates first.
    const rank = (e: Entry) => {
      const d = levelIndex(e.level) - li;
      return d === 0 ? 0 : d < 0 ? -d : 10 + d;
    };
    list.sort((a, b) => rank(a) - rank(b) || Number(!!a.cognate) - Number(!!b.cognate));
    const target = list[0].level === level;
    const bonus = levelIndex(list[0].level) > li;
    const two = text.length === 2;
    let w = target ? 4 : bonus ? 0.6 : 1;
    if (list.every((e) => e.cognate)) w *= 0.3;
    if (two) w *= 0.5;
    const ambiguous = list.some((e) => e.syn.some((x) => x.length === text.length && x !== text));
    words.push({ text, target, bonus, two, ambiguous });
    weights.push(w);
    entries.push(list);
  }
  const reversed = words.map((w) => [...w.text].reverse().join(''));
  const idOf = new Map(words.map((w, i) => [w.text, i]));
  return { level, maxLen, trie: new Trie(reversed, weights), words, idOf, entries };
}
