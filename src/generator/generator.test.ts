import { describe, expect, it } from 'vitest';
import a1 from '../data/a1.json';
import two from '../data/two.json';
import { normalizeClue, sameStem } from '../core/normalize';
import type { Entry } from '../core/types';
import { ambiguityMap, generatePuzzle, prepareFor } from './index';
import { Trie } from './trie';
import { validatePuzzle } from './validate';

const entries = a1 as Entry[];
const twoLetter = two as Entry[];

describe('helpers', () => {
  it('detects derived forms', () => {
    expect(sameStem('PLAY', 'PLAYER')).toBe(true);
    expect(sameStem('CAT', 'CATS')).toBe(true);
    expect(sameStem('CAT', 'CATTLE')).toBe(false);
  });
  it('normalizes clues but keeps the disambiguation', () => {
    expect(normalizeClue('Zámek (na dveřích)')).toBe('zamek na dverich');
  });
  it('trie knows how far the nearest word is', () => {
    const t = new Trie(['CAT', 'CATTLE', 'DOG'], [1, 1, 1]);
    const c = t.child(0, 2);
    const ca = t.child(c, 0);
    expect(t.minRemain[ca]).toBe(1);
    expect(t.isWord(t.child(ca, 19))).toBe(true);
  });
});

describe('generator', () => {
  const dict = prepareFor(entries, twoLetter, 'A1', 'small');
  const amb = ambiguityMap(entries);
  for (const seed of [1, 2, 3]) {
    it(`builds a valid small A1 grid (seed ${seed})`, () => {
      const res = generatePuzzle(dict, amb, { level: 'A1', size: 'small', seed, dataVersion: 1, startTier: 2 });
      expect(res.puzzle).not.toBeNull();
      expect(validatePuzzle(res.puzzle!)).toEqual([]);
    }, 30_000);
  }
  it('is deterministic for a seed', () => {
    const a = generatePuzzle(dict, amb, { level: 'A1', size: 'small', seed: 7, dataVersion: 1, startTier: 3, maxMillis: 1e9 });
    const b = generatePuzzle(dict, amb, { level: 'A1', size: 'small', seed: 7, dataVersion: 1, startTier: 3, maxMillis: 1e9 });
    expect(a.puzzle?.words.map((w) => w.answer)).toEqual(b.puzzle?.words.map((w) => w.answer));
  }, 60_000);
});
