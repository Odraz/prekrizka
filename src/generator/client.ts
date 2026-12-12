import type { Level, Puzzle, SizeKey } from '../core/types';
import type { GenerateResponse } from './worker';

export interface PendingGeneration {
  promise: Promise<Puzzle | null>;
  cancel: () => void;
}

/** Runs the generator in a Web Worker so the page stays responsive; `cancel` terminates it. */
export function generateInWorker(level: Level, size: SizeKey, seed: number): PendingGeneration {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  let settle: (p: Puzzle | null) => void = () => {};
  let fail: (e: Error) => void = () => {};
  const promise = new Promise<Puzzle | null>((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });
  worker.onmessage = (ev: MessageEvent<GenerateResponse>) => {
    worker.terminate();
    if (ev.data.ok) settle(ev.data.result.puzzle);
    else fail(new Error(ev.data.error));
  };
  worker.onerror = (ev) => {
    worker.terminate();
    fail(new Error(ev.message));
  };
  worker.postMessage({ level, size, seed });
  return {
    promise,
    cancel: () => {
      worker.terminate();
      settle(null);
    },
  };
}
