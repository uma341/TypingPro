"use client";

import { useSyncExternalStore } from "react";

/** Everything here is stored in this browser only. */

// ---------- Tiny localStorage store ----------

export function createStore<T>(storageKey: string, fallback: T) {
  const listeners = new Set<() => void>();
  let cachedRaw: string | null = null;
  let cachedValue: T = fallback;

  function read(): T {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === cachedRaw) return cachedValue;
    cachedRaw = raw;
    try {
      cachedValue = raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      cachedValue = fallback;
    }
    return cachedValue;
  }

  function write(value: T) {
    window.localStorage.setItem(storageKey, JSON.stringify(value));
    listeners.forEach((listener) => listener());
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    window.addEventListener("storage", listener);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  }

  function useValue(): T {
    return useSyncExternalStore(subscribe, read, () => fallback);
  }

  return { read, write, useValue };
}

// ---------- Session history ----------

export type HistoryEntry = {
  /** When the session finished (ms since epoch). */
  at: number;
  /** What was typed, e.g. "lesson:keys-f-j". */
  key: string;
  wpm: number;
  accuracy: number;
  /** How long the session took. */
  seconds: number;
};

const MAX_HISTORY = 2000;
const EMPTY_HISTORY: HistoryEntry[] = [];
const historyStore = createStore<HistoryEntry[]>("typingpro-history", EMPTY_HISTORY);

export const readHistory = historyStore.read;
export const useHistory = historyStore.useValue;

export function addHistory(entry: HistoryEntry) {
  historyStore.write([...historyStore.read(), entry].slice(-MAX_HISTORY));
}

// ---------- Per-key accuracy ----------

/** For each key (lowercase character): how often it was typed right and wrong. */
export type KeyStats = Record<string, { hits: number; misses: number }>;

const EMPTY_KEYS: KeyStats = {};
const keyStore = createStore<KeyStats>("typingpro-keys", EMPTY_KEYS);

export const useKeyStats = keyStore.useValue;

export function addKeyStats(session: KeyStats) {
  const next: KeyStats = { ...keyStore.read() };
  for (const [key, counts] of Object.entries(session)) {
    const total = next[key] ?? { hits: 0, misses: 0 };
    next[key] = { hits: total.hits + counts.hits, misses: total.misses + counts.misses };
  }
  keyStore.write(next);
}

// ---------- Profile ----------

export type Profile = {
  name: string;
  avatar: string;
  /** Minutes of practice the person aims for each day. */
  dailyGoal: number;
};

export const DEFAULT_PROFILE: Profile = { name: "", avatar: "🦊", dailyGoal: 10 };
const profileStore = createStore<Profile>("typingpro-profile", DEFAULT_PROFILE);

export const useProfile = profileStore.useValue;

export function saveProfile(patch: Partial<Profile>) {
  profileStore.write({ ...DEFAULT_PROFILE, ...profileStore.read(), ...patch });
}

// ---------- Days ----------

/** Local calendar day as "YYYY-MM-DD". */
export function dayKey(time: number | Date) {
  const date = new Date(time);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export type DayTotal = { day: string; date: Date; sessions: number; seconds: number };

/** One entry per day for the last `count` days, oldest first, including empty days. */
export function dailyTotals(history: HistoryEntry[], count: number, today = new Date()) {
  const byDay = new Map<string, { sessions: number; seconds: number }>();
  for (const entry of history) {
    const key = dayKey(entry.at);
    const total = byDay.get(key) ?? { sessions: 0, seconds: 0 };
    total.sessions += 1;
    total.seconds += entry.seconds;
    byDay.set(key, total);
  }
  const days: DayTotal[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const key = dayKey(date);
    days.push({ day: key, date, ...(byDay.get(key) ?? { sessions: 0, seconds: 0 }) });
  }
  return days;
}

/**
 * Days in a row with at least one session. Today not practising yet doesn't
 * break the streak: it still counts up to yesterday.
 */
export function currentStreak(history: HistoryEntry[], today = new Date()) {
  const days = new Set(history.map((entry) => dayKey(entry.at)));
  let cursor = days.has(dayKey(today)) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** The longest run of consecutive practice days ever. */
export function longestStreak(history: HistoryEntry[]) {
  const days = [...new Set(history.map((entry) => dayKey(entry.at)))].sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of days) {
    const expected = previous ? dayKey(addDays(new Date(...splitDay(previous)), 1)) : null;
    run = expected === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

function splitDay(day: string): [number, number, number] {
  const [y, m, d] = day.split("-").map(Number);
  return [y, m - 1, d];
}

export function formatMinutes(seconds: number) {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
