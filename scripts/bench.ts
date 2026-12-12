/**
 * Measures the generator: success rate, time, tier and quality per level × size.
 *   npm run bench -- --runs 20 --levels A1,A2 --sizes small,medium,large
 * Writes bench-out/report.md and bench-out/samples.html (one rendered grid per combination).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Level, type Puzzle, SIZES, type SizeKey } from '../src/core/types';
import { ambiguityMap, generatePuzzle, prepareFor, TIERS, type Tuning } from '../src/generator';
import { DATA_VERSION } from '../src/data/version';
import { loadAll } from './data-node';

const args = new Map<string, string>();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i].replace(/^--/, ''), process.argv[i + 1]);
const runs = Number(args.get('runs') ?? 20);
const { entries, levels: available, two } = loadAll();
const levels = (args.get('levels')?.split(',') as Level[] | undefined) ?? available;
const sizes = (args.get('sizes')?.split(',') as SizeKey[] | undefined) ?? (Object.keys(SIZES) as SizeKey[]);
const tune: Partial<Tuning> = args.has('tune') ? JSON.parse(args.get('tune')!) : {};
const out = args.get('out') ?? 'bench-out';

const amb = process.env.NOAMB ? new Map<string, boolean>() : ambiguityMap(entries);
const rows: string[] = [];
const samples: { title: string; p: Puzzle }[] = [];
const pct = (x: number) => `${Math.round(x * 100)} %`;
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const quant = (xs: number[], q: number) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0;
};

rows.push('| Úroveň | Velikost | Úspěch | Čas medián | Čas p90 | Tier 0/1/2/3/4 | Slov | Hustota | Cílová úr. | Bloky | 2písm. | Legendy |');
rows.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const level of levels) {
  for (const size of sizes) {
    const dict = prepareFor(entries, two, level, size);
    const ok: Puzzle[] = [];
    const times: number[] = [];
    const tiers = TIERS.map(() => 0);
    for (let i = 0; i < runs; i++) {
      const res = generatePuzzle(dict, amb, { level, size, seed: 1000 + i, dataVersion: DATA_VERSION, tune });
      times.push(res.millis);
      if (res.puzzle) {
        ok.push(res.puzzle);
        tiers[res.tier]++;
      }
    }
    const st = ok.map((p) => p.stats);
    const dim = SIZES[size].dim;
    const interior = (dim - 1) * (dim - 1);
    rows.push(
      `| ${level} | ${size} | ${ok.length}/${runs} | ${quant(times, 0.5)} ms | ${quant(times, 0.9)} ms | ${tiers.join('/')} | ${avg(
        st.map((s) => s.words),
      ).toFixed(1)} | ${pct(avg(st.map((s) => s.density)))} | ${pct(avg(st.map((s) => s.targetShare)))} | ${avg(
        st.map((s) => s.blocks),
      ).toFixed(1)} | ${avg(st.map((s) => s.twoLetter)).toFixed(1)} | ${pct(avg(st.map((s) => (s.clueCells + s.blocks - 2 * dim + 1) / interior)))} |`,
    );
    console.log(rows[rows.length - 1]);
    if (ok[0]) samples.push({ title: `${level} · ${SIZES[size].label} (${dim}×${dim})`, p: ok[0] });
  }
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'report.md'), `# Bench (${runs} běhů na kombinaci)\n\n${rows.join('\n')}\n`);
writeFileSync(join(out, 'samples.html'), renderSamples(samples));
console.log(`\nWritten ${join(out, 'report.md')} and ${join(out, 'samples.html')}`);

function renderSamples(list: { title: string; p: Puzzle }[]): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const grids = list
    .map(({ title, p }) => {
      const cells = p.cells
        .map((cell) => {
          if (cell.kind === 'letter') return `<div class="c l">${cell.answer}</div>`;
          if (cell.kind === 'block') return `<div class="c b"></div>`;
          const parts: string[] = [];
          if (cell.right !== undefined) parts.push(`<span>${esc(p.words[cell.right].clue)} →</span>`);
          if (cell.down !== undefined) parts.push(`<span>${esc(p.words[cell.down].clue)} ↓</span>`);
          return `<div class="c q${parts.length === 2 ? ' two' : ''}">${parts.join('')}</div>`;
        })
        .join('');
      const s = p.stats;
      return `<section><h2>${title}</h2><p>${s.words} slov · hustota ${pct(s.density)} · cílová úroveň ${pct(s.targetShare)} · bloky ${s.blocks} · 2písm. ${s.twoLetter}</p>
<div class="g" style="grid-template-columns:repeat(${p.cols},64px)">${cells}</div></section>`;
    })
    .join('\n');
  return `<!doctype html><meta charset="utf-8"><title>Překřížka – ukázky</title>
<style>body{font:14px system-ui;margin:24px}.g{display:grid;gap:1px;background:#222;border:2px solid #222;width:max-content}
.c{width:64px;height:64px;background:#fff;display:flex;align-items:center;justify-content:center}
.l{font:600 22px Georgia}.b{background:#555}.q{background:#e8e8e8;flex-direction:column;font-size:9px;line-height:1.1;text-align:center;padding:2px;overflow:hidden}
.q.two span:first-child{border-bottom:1px solid #999;padding-bottom:2px;margin-bottom:2px}</style>${grids}`;
}
