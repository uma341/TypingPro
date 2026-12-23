"use client";

import { useSyncExternalStore } from "react";
import { gameKey, games, lessons, levels, type Game, type LevelId } from "./data";
import { addHistory } from "./stats";

export type ProgressEntry = { bestWpm: number; bestAccuracy: number };
export type Progress = Record<string, ProgressEntry>;
export type UnlockState = { levels: boolean; arcade: boolean };

const STORAGE_KEY = "zeminent-typing-progress";
const UNLOCK_KEY = "zeminent-typing-unlock";
const EMPTY: Progress = {};
const DEFAULT_UNLOCK: UnlockState = { levels: false, arcade: false };
const listeners = new Set<() => void>();
const unlockListeners = new Set<() => void>();

let cachedRaw: string | null = null;
let cachedValue: Progress = EMPTY;
let cachedUnlockRaw: string | null = null;
let cachedUnlock: UnlockState = DEFAULT_UNLOCK;

function readUnlock(): UnlockState {
  const raw = window.localStorage.getItem(UNLOCK_KEY);
  if (raw === cachedUnlockRaw) return cachedUnlock;
  cachedUnlockRaw = raw;
  try {
    const parsed = raw ? (JSON.parse(raw) as Partial<UnlockState>) : {};
    cachedUnlock = {
      levels: Boolean(parsed.levels),
      arcade: Boolean(parsed.arcade),
    };
  } catch {
    cachedUnlock = DEFAULT_UNLOCK;
  }
  return cachedUnlock;
}

function subscribeUnlock(listener: () => void) {
  unlockListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    unlockListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function writeUnlock(next: UnlockState) {
  window.localStorage.setItem(UNLOCK_KEY, JSON.stringify(next));
  unlockListeners.forEach((listener) => listener());
}

export function useUnlockState(): UnlockState {
  return useSyncExternalStore(subscribeUnlock, readUnlock, () => DEFAULT_UNLOCK);
}

export function toggleLevelsUnlock() {
  const current = readUnlock();
  writeUnlock({ ...current, levels: !current.levels });
}

export function toggleArcadeUnlock() {
  const current = readUnlock();
  writeUnlock({ ...current, arcade: !current.arcade });
}

function read(): Progress {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) return cachedValue;
  cachedRaw = raw;
  try {
    cachedValue = raw ? (JSON.parse(raw) as Progress) : EMPTY;
  } catch {
    cachedValue = EMPTY;
  }
  return cachedValue;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Read saved progress outside React (e.g. just before saving). */
export function readProgress(): Progress {
  return read();
}

/**
 * Save a result, keeping the best WPM / accuracy seen for this item.
 * Every result is also added to the dated history used by the profile page.
 */
export function saveResult(key: string, wpm: number, accuracy: number, seconds = 0) {
  addHistory({ at: Date.now(), key, wpm, accuracy, seconds });
  const current = read();
  const previous = current[key];
  const next: Progress = {
    ...current,
    [key]: {
      bestWpm: Math.max(previous?.bestWpm ?? 0, wpm),
      bestAccuracy: Math.max(previous?.bestAccuracy ?? 0, accuracy),
    },
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

const noopSubscribe = () => () => {};

/** False during the server render and hydration, true once running in the browser. */
export function useHydrated() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export function lessonKey(slug: string) {
  return `lesson:${slug}`;
}

/** The first lesson is always open; every other one opens when the one before it is done. */
export function isLessonUnlocked(slug: string, progress: Progress, unlocked = false) {
  if (unlocked) return true;
  const index = lessons.findIndex((lesson) => lesson.slug === slug);
  if (index <= 0) return true;
  // Anything already finished stays open, even if new lessons were added before it.
  if (progress[lessonKey(slug)]) return true;
  return Boolean(progress[lessonKey(lessons[index - 1].slug)]);
}

/** The starter game is always open; other games open once their lesson is done or Arcade is unlocked. */
export function isGameUnlocked(game: Game, progress: Progress, unlocked = false) {
  if (unlocked) return true;
  if (games[0]?.slug === game.slug) return true;
  if (progress[gameKey(game.slug)]) return true;
  return Boolean(progress[lessonKey(game.after)]);
}

/** The first lesson not completed yet, or undefined when everything is done. */
export function firstUnfinishedLesson(progress: Progress) {
  return lessons.find((lesson) => !progress[lessonKey(lesson.slug)]);
}

/**
 * Stars for a finished lesson: 1 for finishing, 2 for 90%+ accuracy,
 * 3 for 95%+ accuracy at the level's target speed. 0 when not finished.
 */
export function starsFor(entry: ProgressEntry | undefined, level: LevelId) {
  if (!entry) return 0;
  const target = levels.find((item) => item.id === level)?.targetWpm ?? 0;
  if (entry.bestAccuracy >= 95 && entry.bestWpm >= target) return 3;
  if (entry.bestAccuracy >= 90) return 2;
  return 1;
}

/** Game stars: 1 for playing, then 2 and 3 for reaching the game's target scores. */
export function gameStars(entry: ProgressEntry | undefined, starScores: [number, number]) {
  if (!entry) return 0;
  if (entry.bestWpm >= starScores[1]) return 3;
  if (entry.bestWpm >= starScores[0]) return 2;
  return 1;
}

/** Keys whose `bestWpm` really is a typing speed (lessons and speed tests). */
export function isSpeedKey(key: string) {
  return key.startsWith("lesson:") || key.startsWith("test:");
}
