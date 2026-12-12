/**
 * Quality checks for the word lists (SPEC 6.4).  npm run check:data
 * Errors make the script exit with code 1; warnings are listed for manual review.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import nspell from 'nspell';
import { baseClue, normalizeClue } from '../src/core/normalize';
import { type Entry, LEVELS, levelIndex } from '../src/core/types';
import { loadAll } from './data-node';

const POS = new Set(['noun', 'verb', 'adj', 'adv', 'prep', 'pron', 'conj', 'num', 'det', 'interj']);
const SENSITIVE = ['KILL', 'GUN', 'DRUG', 'SEX', 'NAKED', 'DIE', 'DEAD', 'BOMB', 'HATE', 'STUPID', 'IDIOT', 'DRUNK'];

const require = createRequire(import.meta.url);
const dictDir = dirname(require.resolve('dictionary-en-gb'));
const spell = nspell(readFileSync(join(dictDir, 'index.aff')), readFileSync(join(dictDir, 'index.dic')));

const { entries, two } = loadAll();
const errors: string[] = [];
const warnings: string[] = [];
const tag = (e: Entry) => `${e.level} ${e.en} "${e.cs}"`;

const lev = (a: string, b: string): number => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};

const all = [...entries, ...two];
for (const e of all) {
  const isTwo = two.includes(e);
  if (!(isTwo ? /^[A-Z]{2}$/ : /^[A-Z]{3,12}$/).test(e.en)) errors.push(`bad answer: ${tag(e)}`);
  if (!LEVELS.includes(e.level)) errors.push(`bad level: ${tag(e)}`);
  if (!POS.has(e.pos)) errors.push(`bad pos: ${tag(e)}`);
  if (!e.cs.trim()) errors.push(`empty clue: ${tag(e)}`);
  if (e.cs.length > (isTwo ? 32 : 28)) errors.push(`clue too long (${e.cs.length}): ${tag(e)}`);
  if (!Array.isArray(e.syn) || e.syn.some((s) => !/^[A-Z]+$/.test(s))) errors.push(`bad syn: ${tag(e)}`);
  const lower = e.en.toLowerCase();
  if (!isTwo && !spell.correct(lower) && !spell.correct(lower[0].toUpperCase() + lower.slice(1))) errors.push(`not in en_GB dictionary: ${tag(e)}`);
  const plain = normalizeClue(e.cs);
  if (!e.cognate && plain.split(' ').includes(lower)) errors.push(`clue contains the answer: ${tag(e)}`);
  if (!e.cognate && e.en.length >= 4 && plain.split(' ').some((w) => w.length >= 4 && lev(w, lower) <= 1)) warnings.push(`looks like a cognate (not flagged): ${tag(e)}`);
  if (SENSITIVE.includes(e.en)) warnings.push(`sensitive word: ${tag(e)}`);
}

// Duplicates: same (en, cs); same answer on several levels; clue collisions after normalization.
const byKey = new Map<string, Entry>();
const byAnswer = new Map<string, Entry[]>();
const byClue = new Map<string, Entry[]>();
const byBase = new Map<string, Entry[]>();
for (const e of all) {
  const key = `${e.en}|${e.cs}`;
  if (byKey.has(key)) errors.push(`duplicate entry: ${tag(e)}`);
  byKey.set(key, e);
  byAnswer.set(e.en, [...(byAnswer.get(e.en) ?? []), e]);
  const n = normalizeClue(e.cs);
  byClue.set(n, [...(byClue.get(n) ?? []), e]);
  const b = baseClue(e.cs);
  byBase.set(b, [...(byBase.get(b) ?? []), e]);
}
for (const [b, list] of byBase) {
  if (new Set(list.map((e) => e.en)).size > 1 && new Set(list.map((e) => normalizeClue(e.cs))).size > 1)
    warnings.push(`same clue word, told apart only by the parenthesis "${b}": ${list.map(tag).join(' | ')}`);
}
for (const [en, list] of byAnswer) {
  const levels = new Set(list.map((e) => e.level));
  if (levels.size > 1) warnings.push(`${en} on several levels: ${list.map((e) => `${e.level} "${e.cs}"`).join(', ')}`);
}
for (const [n, list] of byClue) {
  const answers = new Set(list.map((e) => e.en));
  if (answers.size < 2) continue;
  // Only a problem when the answers are not already declared as synonyms of each other.
  const declared = list.every((a) => list.every((b) => a.en === b.en || a.syn.includes(b.en) || b.syn.includes(a.en)));
  (declared ? warnings : errors).push(`clue collision "${n}": ${list.map(tag).join(' | ')}`);
}

// Length histogram and quotas (SPEC 6.3).
console.log('Délky slov podle úrovně:');
for (const level of LEVELS) {
  const list = entries.filter((e) => e.level === level);
  if (!list.length) continue;
  const hist = new Map<number, number>();
  for (const e of list) hist.set(e.en.length, (hist.get(e.en.length) ?? 0) + 1);
  const short = list.filter((e) => e.en.length <= 5).length / list.length;
  const long = list.filter((e) => e.en.length >= 8).length / list.length;
  const cells = [...hist].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k}:${v}`);
  console.log(`  ${level} (${list.length}): ${cells.join(' ')}  | 3–5: ${Math.round(short * 100)} %  8+: ${Math.round(long * 100)} %`);
  if (short < 0.25) errors.push(`${level}: only ${Math.round(short * 100)} % of words have 3–5 letters (min 25 %)`);
  if (long < 0.1) warnings.push(`${level}: only ${Math.round(long * 100)} % of words have 8+ letters`);
}
void levelIndex;

for (const w of warnings) console.log(`warn  ${w}`);
for (const e of errors) console.log(`ERROR ${e}`);
console.log(`\n${all.length} entries, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
