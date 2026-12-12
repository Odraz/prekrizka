import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Entry, LEVELS, type Level } from '../src/core/types';

export const DATA_DIR = process.env.PREKRIZKA_DATA ?? join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');

export function loadLevel(level: Level): Entry[] | null {
  const file = join(DATA_DIR, `${level.toLowerCase()}.json`);
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Entry[]) : null;
}

export function loadAll(): { entries: Entry[]; levels: Level[]; two: Entry[] } {
  const entries: Entry[] = [];
  const levels: Level[] = [];
  for (const l of LEVELS) {
    const list = loadLevel(l);
    if (list) {
      entries.push(...list);
      levels.push(l);
    }
  }
  const twoFile = join(DATA_DIR, 'two.json');
  const two = existsSync(twoFile) ? (JSON.parse(readFileSync(twoFile, 'utf8')) as Entry[]) : [];
  return { entries, levels, two };
}
