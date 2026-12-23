"use client";

import { createStore } from "../stats";

/* ------------------------------------------------------------------
   Speed test settings: font style + wrong-letter sound.
   Saved in this browser (localStorage), so they stay until changed.
------------------------------------------------------------------- */

/**
 * The fonts the user can pick. `stack` is the CSS font-family value.
 * Each one ends with a generic family, so a device that lacks the font
 * (for example Comic Sans on Android) still shows something sensible.
 * Roboto and Poppins are web fonts loaded in page.tsx with next/font.
 */
export const FONT_OPTIONS = [
  { id: "default", label: "Geist Mono (default)", stack: "var(--font-geist-mono), monospace" },
  { id: "arial", label: "Arial", stack: "Arial, Helvetica, sans-serif" },
  { id: "times", label: "Times New Roman", stack: '"Times New Roman", Times, serif' },
  { id: "courier", label: "Courier New", stack: '"Courier New", Courier, monospace' },
  { id: "georgia", label: "Georgia", stack: "Georgia, serif" },
  { id: "verdana", label: "Verdana", stack: "Verdana, Geneva, sans-serif" },
  {
    id: "comic",
    label: "Comic Sans MS",
    stack: '"Comic Sans MS", "Comic Sans", "Chalkboard SE", cursive',
  },
  { id: "roboto", label: "Roboto", stack: "var(--font-roboto), Roboto, sans-serif" },
  { id: "poppins", label: "Poppins", stack: "var(--font-poppins), Poppins, sans-serif" },
] as const;

export type FontId = (typeof FONT_OPTIONS)[number]["id"];

export type SpeedTestSettings = {
  fontId: FontId;
  errorSound: boolean;
};

const DEFAULT_SETTINGS: SpeedTestSettings = { fontId: "default", errorSound: true };

const store = createStore<SpeedTestSettings>("typingpro-speed-settings", DEFAULT_SETTINGS);

/** Read the saved settings. Re-renders the component when they change. */
export function useSpeedTestSettings(): SpeedTestSettings {
  return { ...DEFAULT_SETTINGS, ...store.useValue() };
}

/** Change one or more settings and save them. */
export function updateSpeedTestSettings(change: Partial<SpeedTestSettings>) {
  store.write({ ...DEFAULT_SETTINGS, ...store.read(), ...change });
}

/** The CSS font-family for a font id (falls back to the default font). */
export function fontStack(fontId: string) {
  return (FONT_OPTIONS.find((font) => font.id === fontId) ?? FONT_OPTIONS[0]).stack;
}

/* ------------------------------------------------------------------
   Wrong-letter sound: a short, low "bonk" made with the Web Audio API,
   so no sound file is needed.
------------------------------------------------------------------- */

let audio: AudioContext | null = null;

export function playErrorSound() {
  try {
    audio ??= new AudioContext();
    // Mobile browsers start audio "suspended" until the user interacts.
    if (audio.state === "suspended") void audio.resume();

    const start = audio.currentTime;
    const oscillator = audio.createOscillator();
    const volume = audio.createGain();

    oscillator.type = "square";
    oscillator.frequency.setValueAtTime(230, start);
    oscillator.frequency.exponentialRampToValueAtTime(130, start + 0.12);

    volume.gain.setValueAtTime(0.05, start);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);

    oscillator.connect(volume).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.15);
  } catch {
    // Sound is a nice extra; if the browser can't play it, typing still works.
  }
}

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
