"use client";

import { useSyncExternalStore } from "react";

/** Music and sound effects, all generated with the Web Audio API: there are no audio files. */

export type TrackName = "jungle" | "space" | "penguin" | "balloons" | "climb" | "carnival" | "zombie";
export type SoundName =
  | "type"
  | "miss"
  | "jump"
  | "shoot"
  | "explode"
  | "snowball"
  | "pop"
  | "toss"
  | "bonk"
  | "zombie"
  | "chirp"
  | "monkey"
  | "owl"
  | "bat"
  | "rustle"
  | "flyby"
  | "collect"
  | "power"
  | "boss"
  | "hurt"
  | "win"
  | "lose"
  | "start";

// ---------- Settings ----------

export type AudioSettings = { music: boolean; sound: boolean; volume: number };

const SETTINGS_KEY = "typingpro-arcade-audio";
const DEFAULTS: AudioSettings = { music: true, sound: true, volume: 0.6 };
const listeners = new Set<() => void>();
let settings: AudioSettings | null = null;

function readSettings(): AudioSettings {
  if (settings) return settings;
  try {
    settings = { ...DEFAULTS, ...JSON.parse(window.localStorage.getItem(SETTINGS_KEY) ?? "{}") };
  } catch {
    settings = DEFAULTS;
  }
  return settings!;
}

export function updateAudioSettings(change: Partial<AudioSettings>) {
  settings = { ...readSettings(), ...change };
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  applyVolumes();
  listeners.forEach((listener) => listener());
}

export function useAudioSettings() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    readSettings,
    () => DEFAULTS,
  );
}

// ---------- Output ----------

type Output = { context: AudioContext; music: GainNode; sound: GainNode; noise: AudioBuffer };
let output: Output | null = null;

/** Created on first use, which is always a click or key press, as browsers require. */
function getOutput(): Output | null {
  if (!output) {
    try {
      const context = new AudioContext();
      const music = context.createGain();
      const sound = context.createGain();
      music.connect(context.destination);
      sound.connect(context.destination);
      const noise = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      output = { context, music, sound, noise };
      applyVolumes();
    } catch {
      return null; // Sound is optional.
    }
  }
  if (output.context.state === "suspended") void output.context.resume();
  return output;
}

function applyVolumes() {
  if (!output) return;
  const { music, sound, volume } = readSettings();
  output.music.gain.value = music ? volume * 0.55 : 0;
  output.sound.gain.value = sound ? volume : 0;
}

type Note = {
  at: number;
  from: number;
  /** Pitch to slide to; same as `from` when left out. */
  to?: number;
  length: number;
  volume: number;
  wave?: OscillatorType;
};

function playNote({ context }: Output, target: AudioNode, note: Note) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = note.wave ?? "triangle";
  oscillator.frequency.setValueAtTime(note.from, note.at);
  if (note.to) oscillator.frequency.exponentialRampToValueAtTime(note.to, note.at + note.length);
  gain.gain.setValueAtTime(0.0001, note.at);
  gain.gain.exponentialRampToValueAtTime(note.volume, note.at + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, note.at + note.length);
  oscillator.connect(gain).connect(target);
  oscillator.start(note.at);
  oscillator.stop(note.at + note.length + 0.02);
}

/** A burst of filtered noise: drums, explosions, pops and splashes. */
function playNoise(
  { context, noise }: Output,
  target: AudioNode,
  at: number,
  length: number,
  volume: number,
  frequency: number,
  type: BiquadFilterType = "lowpass",
) {
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = noise;
  filter.type = type;
  filter.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter).connect(gain).connect(target);
  source.start(at);
  source.stop(at + length);
}

// ---------- Sound effects ----------

const effects: Record<SoundName, (out: Output, now: number, combo: number) => void> = {
  // Crisp glass-mechanical keystroke click + subtle harmonic chime rising with combo.
  type: (out, at, combo) => {
    playNoise(out, out.sound, at, 0.022, 0.14, 3400, "bandpass");
    playNote(out, out.sound, { at, from: 540 + Math.min(combo, 24) * 20, to: 620 + Math.min(combo, 24) * 22, length: 0.055, volume: 0.11, wave: "triangle" });
  },
  miss: (out, at) => {
    playNote(out, out.sound, { at, from: 175, to: 98, length: 0.16, volume: 0.11, wave: "sawtooth" });
    playNoise(out, out.sound, at, 0.06, 0.09, 520, "lowpass");
  },
  jump: (out, at, combo) => {
    const lift = Math.min(combo, 18) * 14;
    playNote(out, out.sound, { at, from: 240 + lift, to: 780 + lift, length: 0.21, volume: 0.2, wave: "triangle" });
    playNote(out, out.sound, { at: at + 0.04, from: 380 + lift, to: 960 + lift, length: 0.14, volume: 0.09, wave: "sine" });
  },
  shoot: (out, at, combo) => {
    const boost = Math.min(combo, 16) * 25;
    playNote(out, out.sound, { at, from: 1450 + boost, to: 210, length: 0.13, volume: 0.1, wave: "sawtooth" });
    playNote(out, out.sound, { at, from: 920 + boost, to: 320, length: 0.09, volume: 0.08, wave: "square" });
  },
  explode: (out, at) => {
    playNoise(out, out.sound, at, 0.48, 0.42, 850);
    playNoise(out, out.sound, at + 0.04, 0.28, 0.24, 2400, "bandpass");
    playNote(out, out.sound, { at, from: 170, to: 34, length: 0.38, volume: 0.34, wave: "sine" });
  },
  snowball: (out, at) => {
    playNoise(out, out.sound, at, 0.18, 0.2, 2400, "bandpass");
    playNote(out, out.sound, { at, from: 620, to: 260, length: 0.16, volume: 0.1, wave: "sine" });
    playNoise(out, out.sound, at + 0.18, 0.16, 0.32, 1300);
  },
  pop: (out, at, combo) => {
    const lift = Math.min(combo, 22) * 24;
    playNoise(out, out.sound, at, 0.045, 0.38, 2100, "highpass");
    playNote(out, out.sound, { at, from: 460 + lift, to: 1020 + lift, length: 0.11, volume: 0.22, wave: "sine" });
  },
  toss: (out, at, combo) => {
    const lift = Math.min(combo, 16) * 18;
    playNote(out, out.sound, { at, from: 340 + lift, to: 720 + lift, length: 0.13, volume: 0.17, wave: "triangle" });
    playNoise(out, out.sound, at + 0.07, 0.08, 0.18, 2200, "bandpass");
  },
  bonk: (out, at, combo) => {
    playNote(out, out.sound, { at, from: 560 + Math.min(combo, 15) * 16, to: 180, length: 0.15, volume: 0.2, wave: "square" });
    playNoise(out, out.sound, at + 0.03, 0.1, 0.25, 1350);
  },
  zombie: (out, at) => {
    playNote(out, out.sound, { at, from: 148, to: 84, length: 0.36, volume: 0.18, wave: "sawtooth" });
    playNote(out, out.sound, { at: at + 0.06, from: 112, to: 68, length: 0.32, volume: 0.14, wave: "triangle" });
  },
  // Gentle living-world wildlife & environmental sounds (soft so they never overpower typing).
  chirp: (out, at) => {
    playNote(out, out.sound, { at, from: 1850, to: 2680, length: 0.075, volume: 0.055, wave: "sine" });
    playNote(out, out.sound, { at: at + 0.09, from: 2150, to: 2920, length: 0.085, volume: 0.05, wave: "sine" });
  },
  monkey: (out, at) => {
    playNote(out, out.sound, { at, from: 560, to: 860, length: 0.09, volume: 0.06, wave: "triangle" });
    playNote(out, out.sound, { at: at + 0.11, from: 680, to: 1020, length: 0.11, volume: 0.055, wave: "triangle" });
  },
  owl: (out, at) => {
    playNote(out, out.sound, { at, from: 430, to: 370, length: 0.18, volume: 0.06, wave: "sine" });
    playNote(out, out.sound, { at: at + 0.24, from: 390, to: 330, length: 0.28, volume: 0.055, wave: "sine" });
  },
  bat: (out, at) => {
    playNote(out, out.sound, { at, from: 2900, to: 1700, length: 0.06, volume: 0.045, wave: "triangle" });
    playNote(out, out.sound, { at: at + 0.07, from: 3200, to: 2000, length: 0.06, volume: 0.04, wave: "triangle" });
  },
  rustle: (out, at) => {
    playNoise(out, out.sound, at, 0.24, 0.055, 1600, "bandpass");
  },
  flyby: (out, at) => {
    playNote(out, out.sound, { at, from: 260, to: 140, length: 0.34, volume: 0.05, wave: "sine" });
    playNoise(out, out.sound, at, 0.28, 0.04, 1200, "bandpass");
  },
  collect: (out, at) => {
    playNote(out, out.sound, { at, from: 988, length: 0.08, volume: 0.13, wave: "triangle" });
    playNote(out, out.sound, { at: at + 0.07, from: 1319, length: 0.2, volume: 0.14, wave: "sine" });
  },
  power: (out, at) =>
    [523, 659, 784, 1047, 1319].forEach((from, i) =>
      playNote(out, out.sound, { at: at + i * 0.055, from, length: 0.18, volume: 0.15, wave: i % 2 ? "sine" : "triangle" }),
    ),
  boss: (out, at) => {
    [116, 110, 98, 87].forEach((from, i) =>
      playNote(out, out.sound, { at: at + i * 0.22, from, length: 0.3, volume: 0.21, wave: "sawtooth" }),
    );
    playNoise(out, out.sound, at, 0.35, 0.14, 480, "lowpass");
  },
  hurt: (out, at) => {
    playNote(out, out.sound, { at, from: 320, to: 82, length: 0.32, volume: 0.18, wave: "square" });
    playNoise(out, out.sound, at, 0.26, 0.22, 680);
  },
  win: (out, at) => {
    [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((from, i) =>
      playNote(out, out.sound, { at: at + i * 0.11, from, length: 0.32, volume: 0.2, wave: "triangle" }),
    );
    [262, 330, 392, 523].forEach((from) =>
      playNote(out, out.sound, { at: at + 0.72, from, length: 0.65, volume: 0.1, wave: "sine" }),
    );
  },
  lose: (out, at) =>
    [440, 392, 349, 294, 220].forEach((from, i) =>
      playNote(out, out.sound, { at: at + i * 0.16, from, length: 0.35, volume: 0.2, wave: "triangle" }),
    ),
  start: (out, at) =>
    [440, 554, 659, 880].forEach((from, i) =>
      playNote(out, out.sound, { at: at + i * 0.075, from, length: 0.18, volume: 0.17, wave: "triangle" }),
    ),
};

export function playSound(name: SoundName, combo = 0) {
  if (!readSettings().sound) return;
  const out = getOutput();
  if (out) effects[name](out, out.context.currentTime, combo);
}

// ---------- Music ----------

type Track = {
  /** Beats per minute. Each character of a pattern is half a beat. */
  bpm: number;
  /** MIDI number of scale step 0. */
  root: number;
  scale: number[];
  /** Scale steps as single characters (0–9, a–f), "-" for a rest. */
  lead: string;
  /** One bass step per beat. */
  bass: string;
  /** k = kick, s = snare, h = hi-hat, t = wood block. */
  drums: string;
  leadWave: OscillatorType;
  bassWave: OscillatorType;
  leadLength: number;
};

const tracks: Record<TrackName, Track> = {
  // Bouncy and wooden, like a marimba over hand drums.
  jungle: {
    bpm: 112,
    root: 57,
    scale: [0, 3, 5, 7, 10],
    lead: "5-75-3-24-5-3---5-78-7-5a-87-5--3-53-2-02-3-5---2-35-7-53-2-0---",
    bass: "00330044003322000044002233445500",
    drums: "k-tkt-s-k-tkt-st",
    leadWave: "triangle",
    bassWave: "triangle",
    leadLength: 0.2,
  },
  // Driving arpeggios in a minor key.
  space: {
    bpm: 132,
    root: 50,
    scale: [0, 2, 3, 5, 7, 8, 10],
    lead: "7b9b7b9b5797579768a868a84686468679b979b97b9b7b9b46b946b957a957ac",
    bass: "00005555333344440000555566664444",
    drums: "khshkhshkhshkkss",
    leadWave: "square",
    bassWave: "sawtooth",
    leadLength: 0.13,
  },
  // A light waltz-like skip with bell sounds.
  penguin: {
    bpm: 104,
    root: 60,
    scale: [0, 2, 4, 5, 7, 9, 11],
    lead: "4-2-4-7-9---7-4-5-3-5-7-4-------4-2-4-7-9-b-9-7-8-6-4-6-7-------",
    bass: "00443344005533440044335511440000",
    drums: "k-h-s-h-k-hhs-h-",
    leadWave: "sine",
    bassWave: "triangle",
    leadLength: 0.45,
  },
  // Cheerful and simple, like a music box.
  balloons: {
    bpm: 120,
    root: 65,
    scale: [0, 2, 4, 7, 9],
    lead: "0-2-4-2-5-4-2---1-3-5-3-6-5-3---2-4-7-5-4-2-5---3-5-4-2-1-2-0---",
    bass: "00220022113311330022445533110000",
    drums: "k---h---k-h-h---",
    leadWave: "triangle",
    bassWave: "sine",
    leadLength: 0.32,
  },
  // Soaring upbeat sky-climb synth melody.
  climb: {
    bpm: 126,
    root: 62,
    scale: [0, 2, 4, 7, 9],
    lead: "0-245-4-7-542-0-2-457-9-7-542---5-79a-9-7-542-4-5-754-2-0-245---",
    bass: "00003333444422220000333355550000",
    drums: "k-h-s-h-k-h-s-hh",
    leadWave: "triangle",
    bassWave: "triangle",
    leadLength: 0.18,
  },
  // Jaunty colorful carnival carousel bounce.
  carnival: {
    bpm: 130,
    root: 60,
    scale: [0, 2, 4, 5, 7, 9, 11],
    lead: "4-7-9-7-5-4-2-4-7-9-b-9-7-5-4---0-2-4-7-5-4-2-0-2-4-5-7-4-2-0---",
    bass: "00440044335533550044225533440000",
    drums: "k-ts-hk-ts-hk-tt",
    leadWave: "triangle",
    bassWave: "sine",
    leadLength: 0.22,
  },
  // Groovy spooky backyard arcade bass & synth.
  zombie: {
    bpm: 124,
    root: 52,
    scale: [0, 2, 3, 5, 7, 8, 10],
    lead: "0-0-3-5-7-5-3-2-0-0-3-5-8-7-5---3-3-5-7-a-8-7-5-4-4-7-5-3-2-0---",
    bass: "00000033555544330000333366664400",
    drums: "k-hhs-h-k-k-s-hh",
    leadWave: "square",
    bassWave: "sawtooth",
    leadLength: 0.16,
  },
};

function pitch(track: Track, step: number, octave = 0) {
  const { scale, root } = track;
  const note = root + scale[step % scale.length] + 12 * (Math.floor(step / scale.length) + octave);
  return 440 * 2 ** ((note - 69) / 12);
}

let playing: { track: Track; step: number; nextAt: number; timer: number } | null = null;

function playStep(out: Output, track: Track, step: number, at: number, length: number) {
  const lead = track.lead[step % track.lead.length];
  if (lead !== "-") {
    const from = pitch(track, parseInt(lead, 16));
    const volume = track.leadWave === "square" ? 0.07 : 0.2;
    playNote(out, out.music, { at, from, length: track.leadLength, volume, wave: track.leadWave });
    // A quiet echo gives the melody some space.
    playNote(out, out.music, { at: at + length * 1.5, from, length: track.leadLength, volume: volume * 0.25, wave: "sine" });
  }
  if (step % 2 === 0) {
    const bass = parseInt(track.bass[(step / 2) % track.bass.length], 16);
    const volume = track.bassWave === "sawtooth" ? 0.11 : 0.28;
    playNote(out, out.music, { at, from: pitch(track, bass, -2), length: length * 1.7, volume, wave: track.bassWave });
    // Warm atmospheric chord shimmer every measure for richer background music.
    if (step % 8 === 0) {
      playNote(out, out.music, { at, from: pitch(track, bass, -1), length: length * 6.5, volume: 0.055, wave: "sine" });
      playNote(out, out.music, { at, from: pitch(track, bass + 2, -1), length: length * 6.5, volume: 0.045, wave: "sine" });
    }
  }
  const drum = track.drums[step % track.drums.length];
  if (drum === "k") playNote(out, out.music, { at, from: 130, to: 45, length: 0.16, volume: 0.45, wave: "sine" });
  if (drum === "s") playNoise(out, out.music, at, 0.12, 0.16, 1500, "highpass");
  if (drum === "h") playNoise(out, out.music, at, 0.04, 0.08, 6000, "highpass");
  if (drum === "t") playNote(out, out.music, { at, from: 820, to: 620, length: 0.06, volume: 0.15, wave: "sine" });
}

/** Loops a track until stopMusic is called. Muting only turns the volume down. */
export function startMusic(name: TrackName) {
  stopMusic();
  const out = getOutput();
  if (!out) return;
  const track = tracks[name];
  const length = 60 / track.bpm / 2;
  const current = { track, step: 0, nextAt: out.context.currentTime + 0.1, timer: 0 };
  // Notes are queued a little ahead of time so busy frames do not make the beat stumble.
  current.timer = window.setInterval(() => {
    const now = out.context.currentTime;
    if (current.nextAt < now - 0.5) current.nextAt = now + 0.05;
    while (current.nextAt < now + 0.25) {
      playStep(out, track, current.step, current.nextAt, length);
      current.step += 1;
      current.nextAt += length;
    }
  }, 60);
  playing = current;
}

export function stopMusic() {
  if (playing) window.clearInterval(playing.timer);
  playing = null;
}
