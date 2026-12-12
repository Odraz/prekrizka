import { type Entry, LEVELS, type Level, levelIndex } from '../core/types';
import { BONUS_LEVELS } from '../generator/prepare';

// Each level is its own chunk; only the levels a puzzle needs are fetched.
const files = import.meta.glob<Entry[]>(['./a1.json', './a2.json', './b1.json', './b2.json', './c1.json', './c2.json'], { import: 'default' });
const twoFile = import.meta.glob<Entry[]>('./two.json', { import: 'default' });

/** Entries a puzzle of the given level can use: all lower levels, the level itself and the bonus levels above. */
export async function loadForLevel(level: Level): Promise<{ entries: Entry[]; two: Entry[] }> {
  const max = levelIndex(level) + BONUS_LEVELS;
  const wanted = LEVELS.filter((l) => levelIndex(l) <= max);
  const lists = await Promise.all(wanted.map((l) => files[`./${l.toLowerCase()}.json`]?.() ?? Promise.resolve([] as Entry[])));
  const two = await twoFile['./two.json']();
  return { entries: lists.flat(), two };
}
