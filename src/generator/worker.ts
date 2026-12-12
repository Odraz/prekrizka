/// <reference lib="webworker" />
import type { Level, SizeKey } from '../core/types';
import { loadForLevel } from '../data/load';
import { DATA_VERSION } from '../data/version';
import { ambiguityMap, generatePuzzle, prepareFor, type GenerateResult } from './index';

export interface GenerateRequest {
  level: Level;
  size: SizeKey;
  seed: number;
}

export type GenerateResponse = { ok: true; result: GenerateResult } | { ok: false; error: string };

self.onmessage = async (ev: MessageEvent<GenerateRequest>) => {
  try {
    const { level, size, seed } = ev.data;
    const { entries, two } = await loadForLevel(level);
    const dict = prepareFor(entries, two, level, size);
    const result = generatePuzzle(dict, ambiguityMap(entries), { level, size, seed, dataVersion: DATA_VERSION });
    (self as DedicatedWorkerGlobalScope).postMessage({ ok: true, result } satisfies GenerateResponse);
  } catch (e) {
    (self as DedicatedWorkerGlobalScope).postMessage({ ok: false, error: String(e) } satisfies GenerateResponse);
  }
};
