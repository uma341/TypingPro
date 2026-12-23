"use client";

import { useSyncExternalStore } from "react";
import type { ArcadeGameKind } from "../data";
import type { Difficulty, GameEngine, Mode } from "./engine";

/** What the arcade remembers for one game. Best scores also go to the site's own progress. */
export type GameSave = {
  /** Stars by "difficulty:level". */
  stars: Record<string, number>;
  /** Best score by "mode:difficulty". */
  best: Record<string, number>;
  bestWpm: number;
  coins: number;
  upgrades: Record<string, number>;
  /** Lifetime counts for achievements. */
  totals: Record<string, number>;
  daily: { day: string; score: number };
  difficulty: Difficulty;
};

export type Achievement = {
  id: string;
  icon: string;
  title: string;
  description: string;
  /** Name of the lifetime count in GameSave.totals, and how much of it is needed. */
  total: string;
  target: number;
};

type ArcadeSave = Partial<Record<ArcadeGameKind, GameSave>>;

const STORAGE_KEY = "typingpro-arcade";
const EMPTY: GameSave = {
  stars: {},
  best: {},
  bestWpm: 0,
  coins: 0,
  upgrades: {},
  totals: {},
  daily: { day: "", score: 0 },
  difficulty: "easy",
};

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached: ArcadeSave = {};

function read(): ArcadeSave {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      const parsed = (raw ? JSON.parse(raw) : {}) as ArcadeSave;
      // Fill in anything an older save does not have yet.
      for (const kind of Object.keys(parsed) as ArcadeGameKind[]) parsed[kind] = { ...EMPTY, ...parsed[kind] };
      cached = parsed;
    } catch {
      cached = {};
    }
  }
  return cached;
}

const readGame = (kind: ArcadeGameKind) => read()[kind] ?? EMPTY;

function write(kind: ArcadeGameKind, save: GameSave) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...read(), [kind]: save }));
  listeners.forEach((listener) => listener());
}

export function useGameSave(kind: ArcadeGameKind) {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
    () => readGame(kind),
    () => EMPTY,
  );
}

export const starKey = (difficulty: Difficulty, level: number) => `${difficulty}:${level}`;

export function isLevelOpen(save: GameSave, difficulty: Difficulty, level: number, unlocked = false) {
  return unlocked || level === 0 || (save.stars[starKey(difficulty, level - 1)] ?? 0) > 0;
}

export function today() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export function saveDifficulty(kind: ArcadeGameKind, difficulty: Difficulty) {
  write(kind, { ...readGame(kind), difficulty });
}

/** Spends coins on the next step of an upgrade. */
export function buyUpgrade(kind: ArcadeGameKind, id: string, cost: number) {
  const save = readGame(kind);
  if (save.coins < cost) return;
  write(kind, {
    ...save,
    coins: save.coins - cost,
    upgrades: { ...save.upgrades, [id]: (save.upgrades[id] ?? 0) + 1 },
  });
}

export type RoundResult = {
  won: boolean;
  mode: Mode;
  difficulty: Difficulty;
  level: number;
  score: number;
  wpm: number;
  accuracy: number;
  hits: number;
  misses: number;
  bestCombo: number;
  seconds: number;
  coins: number;
  /** 1–3 for a finished level, otherwise 0. */
  stars: number;
  isBest: boolean;
  earned: Achievement[];
};

/** One star for finishing, one for 88%+ accuracy, one for also losing at most one life. */
function starsFor(engine: GameEngine) {
  if (engine.outcome !== "won" || engine.options.mode !== "levels") return 0;
  if (engine.accuracy < 88) return 1;
  return engine.livesLost <= 1 && engine.accuracy >= 94 ? 3 : 2;
}

/** Saves a finished round and says what was new about it. */
export function recordRound(kind: ArcadeGameKind, engine: GameEngine, achievements: Achievement[]): RoundResult {
  const before = readGame(kind);
  const { mode, difficulty, level } = engine.options;
  const stars = starsFor(engine);
  const bestKey = `${mode}:${difficulty}`;
  const levelKey = starKey(difficulty, level);

  const totals = { ...before.totals };
  for (const [name, amount] of Object.entries(engine.counters)) totals[name] = (totals[name] ?? 0) + amount;
  totals.rounds = (totals.rounds ?? 0) + 1;
  totals.letters = (totals.letters ?? 0) + engine.hits;
  if (stars > 0) totals.levels = Math.max(totals.levels ?? 0, level + 1);
  if (stars === 3) totals.perfect = (totals.perfect ?? 0) + 1;
  totals.combo = Math.max(totals.combo ?? 0, engine.bestCombo);
  // Very short rounds say nothing about typing speed.
  const wpm = engine.time >= 15 ? engine.wpm : 0;
  totals.wpm = Math.max(totals.wpm ?? 0, wpm);

  const day = today();
  const dailyBefore = before.daily.day === day ? before.daily.score : 0;
  write(kind, {
    ...before,
    totals,
    coins: before.coins + engine.coins,
    bestWpm: Math.max(before.bestWpm, wpm),
    best: { ...before.best, [bestKey]: Math.max(before.best[bestKey] ?? 0, engine.score) },
    stars: stars > 0 ? { ...before.stars, [levelKey]: Math.max(before.stars[levelKey] ?? 0, stars) } : before.stars,
    daily: mode === "daily" ? { day, score: Math.max(dailyBefore, engine.score) } : before.daily,
  });

  return {
    won: engine.outcome === "won",
    mode,
    difficulty,
    level,
    score: engine.score,
    wpm: engine.wpm,
    accuracy: engine.accuracy,
    hits: engine.hits,
    misses: engine.misses,
    bestCombo: engine.bestCombo,
    seconds: Math.round(engine.time),
    coins: engine.coins,
    stars,
    isBest: engine.score > 0 && engine.score > (before.best[bestKey] ?? 0),
    earned: achievements.filter(
      (item) => (before.totals[item.total] ?? 0) < item.target && (totals[item.total] ?? 0) >= item.target,
    ),
  };
}
