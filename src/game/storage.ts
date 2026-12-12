import type { Level, Puzzle, SizeKey } from '../core/types';
import type { Progress } from './logic';

const PREFIX = 'prekrizka.v1.';
const KEY_CURRENT = `${PREFIX}current`;
const KEY_STATS = `${PREFIX}stats`;
const KEY_PREFS = `${PREFIX}prefs`;
export const SCHEMA_VERSION = 1;

export interface SavedGame {
  schemaVersion: number;
  gameId: string;
  savedAt: number;
  puzzle: Puzzle;
  progress: Progress;
}

export interface Stats {
  /** Per "level:size": completed games and best time (ms) without reveals. */
  byKey: Record<string, { completed: number; bestMs?: number }>;
  /** Games already counted (so a game never counts twice). */
  counted: string[];
}

export interface Prefs {
  autoCheck: boolean;
}

let memoryOnly = false;
const memory = new Map<string, string>();

function read(key: string): string | null {
  if (!memoryOnly) {
    try {
      return localStorage.getItem(key);
    } catch {
      memoryOnly = true;
    }
  }
  return memory.get(key) ?? null;
}

function write(key: string, value: string): boolean {
  memory.set(key, value);
  if (memoryOnly) return false;
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    memoryOnly = true;
    return false;
  }
}

/** True when saving fails (private mode, full storage…) and the game only lives in memory. */
export const isMemoryOnly = (): boolean => memoryOnly;

function parse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** Upgrades older saved data; returns null when it cannot be read. */
function migrate(data: SavedGame | null): SavedGame | null {
  if (!data || typeof data !== 'object' || !data.puzzle || !data.progress) return null;
  if (data.schemaVersion === SCHEMA_VERSION) return data;
  return null; // no older schemas exist yet
}

export function loadGame(): SavedGame | null {
  return migrate(parse<SavedGame>(read(KEY_CURRENT)));
}

export function saveGame(game: SavedGame): boolean {
  return write(KEY_CURRENT, JSON.stringify({ ...game, savedAt: Date.now() }));
}

/** The id of the game currently in storage (another tab may have replaced it). */
export function storedGameId(): string | null {
  return loadGame()?.gameId ?? null;
}

export function loadStats(): Stats {
  const s = parse<Stats>(read(KEY_STATS));
  return s && s.byKey && Array.isArray(s.counted) ? s : { byKey: {}, counted: [] };
}

export function recordCompletion(gameId: string, level: Level, size: SizeKey, ms: number, withReveals: boolean): void {
  const stats = loadStats();
  if (stats.counted.includes(gameId)) return;
  const key = `${level}:${size}`;
  const entry = stats.byKey[key] ?? { completed: 0 };
  entry.completed++;
  if (!withReveals && (entry.bestMs === undefined || ms < entry.bestMs)) entry.bestMs = ms;
  stats.byKey[key] = entry;
  stats.counted = [...stats.counted, gameId].slice(-200);
  write(KEY_STATS, JSON.stringify(stats));
}

export function loadPrefs(): Prefs {
  return { autoCheck: false, ...parse<Partial<Prefs>>(read(KEY_PREFS)) };
}

export function savePrefs(p: Prefs): void {
  write(KEY_PREFS, JSON.stringify(p));
}

/** Calls back when another tab changes the saved game. */
export function onExternalChange(cb: () => void): void {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY_CURRENT) cb();
  });
}

export function requestPersistence(): void {
  navigator.storage?.persist?.().catch(() => {});
}

export function newGameId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
