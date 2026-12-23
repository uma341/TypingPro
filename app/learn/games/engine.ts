import type { SoundName } from "./audio";
import { ellipse, font, polygon } from "./art";

/** Visible area in game units. The height is fixed; the width follows the screen. */
export type View = { w: number; h: number };
export const VIEW_HEIGHT = 480;
export type Point = { x: number; y: number };

export type Difficulty = "easy" | "medium" | "hard";
export type Mode = "levels" | "endless" | "daily" | "abc" | "free" | "blitz";

export type RoundOptions = {
  mode: Mode;
  difficulty: Difficulty;
  /** 0-based level; only used by the "levels" mode. */
  level: number;
  /** Bought upgrades by id. */
  upgrades: Record<string, number>;
  /** Seeded for daily challenges, so everyone gets the same round. */
  random: () => number;
};

/** Letters per second a player needs to keep up with at the start of each difficulty. */
const PACE: Record<Difficulty, number> = { easy: 0.75, medium: 1.7, hard: 2.9 };

type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number; gravity: number };
export type RingEffect = { x: number; y: number; color: string; t: number; maxScale: number; flat?: boolean };
type Popup = { x: number; y: number; text: string; life: number };

const CONFETTI = ["#fbbf24", "#f472b6", "#38bdf8", "#4ade80", "#c084fc", "#fb7185"];

/** One round of an arcade game. Knows nothing about React or the DOM. */
export abstract class GameEngine {
  view: View;
  readonly options: RoundOptions;
  score = 0;
  lives = 3;
  maxLives = 5;
  hits = 0;
  misses = 0;
  combo = 0;
  bestCombo = 0;
  livesLost = 0;
  /** Coins earned this round. */
  coins = 0;
  /** Seconds played (pauses and the end animation excluded). */
  time = 0;
  /** Anything else worth counting for achievements, e.g. bosses beaten. */
  counters: Record<string, number> = {};
  outcome: "won" | "lost" | null = null;
  onSound: (sound: SoundName) => void = () => {};

  /** Runs all the time, for scenery and idle animation. */
  clock = 0;
  protected hurt = 0;
  /** Subtle camera shake intensity (0–1) for impacts, blasts, splashes and stumbles. */
  shake = 0;
  /** Brief timer (>0) right after a wrong key, used to shake the active word label. */
  wrongFlash = 0;
  /** RGB triple used for the brief damage flash; games can override (e.g. non-red themes). */
  protected hurtColor = "225, 29, 72";
  protected confettiColors: readonly string[] = CONFETTI;
  private endIn = 0;
  particles: Particle[] = [];
  rings: RingEffect[] = [];
  private popups: Popup[] = [];
  private banner = { text: "", life: 0 };

  constructor(view: View, options: RoundOptions) {
    this.view = view;
    this.options = options;
  }

  /** Short text for the bar above the board, e.g. "Sector 2". */
  abstract get status(): string;
  /** 0–1 towards the end of the level, or null when the mode has no end. */
  abstract get progress(): number | null;
  /** What is left to type right now; read out to screen readers. */
  abstract get prompt(): string;
  protected abstract key(char: string): void;
  protected abstract step(dt: number): void;
  protected abstract paint(ctx: CanvasRenderingContext2D): void;

  /** Label of the special key (Enter), for games that have one. */
  get specialLabel(): string | null {
    return null;
  }
  special() {}

  /** Full active word and typed character count for the 3D glass keyboard & live HUD. */
  get activeWord(): { word: string; typed: number } | null {
    const p = this.prompt;
    return p ? { word: p, typed: 0 } : null;
  }

  /** Other valid starting keys currently on screen (when no single word is locked). */
  get candidateKeys(): string[] {
    return [];
  }

  /** Optional countdown timer in seconds (e.g. 60s Blitz mode). */
  get countdown(): number | null {
    return null;
  }

  /** Optional extra shortcut hints shown in the toolbar. */
  get extraShortcuts(): { keys: string[]; label: string }[] {
    return [];
  }

  /** Optional Backspace handler (e.g. switch locked target in Type Toss). */
  backspace() {}

  /** Optional Up/Down arrow handler (e.g. switch lanes in Tommy Q). */
  move(_delta: -1 | 1) {
    void _delta;
  }

  /** True once the end animation is over and the results can be shown. */
  get finished() {
    return this.outcome !== null && this.endIn <= 0;
  }

  get accuracy() {
    const total = this.hits + this.misses;
    return total === 0 ? 100 : Math.round((this.hits / total) * 100);
  }

  /** Five correct letters count as one word. */
  get wpm() {
    return this.time < 3 ? 0 : Math.round(this.hits / 5 / (this.time / 60));
  }

  press(char: string) {
    if (!this.outcome) this.key(char);
  }

  update(dt: number) {
    this.animate(dt);
    if (this.outcome) {
      this.endIn -= dt;
      return;
    }
    this.time += dt;
    this.step(dt);
  }

  /** Moves the scenery without playing: used on cards and menus. */
  idle(dt: number) {
    this.animate(dt);
  }

  /** Ends a round that has no finish line of its own. */
  stop() {
    this.outcome ??= "won";
    this.endIn = 0;
  }

  private animate(dt: number) {
    this.clock += dt;
    this.hurt = Math.max(this.hurt - dt, 0);
    this.shake = Math.max(this.shake - dt * 3.2, 0);
    this.wrongFlash = Math.max(this.wrongFlash - dt * 4.5, 0);
    this.banner.life -= dt;
    for (const r of this.rings) r.t += dt * 2.6;
    this.rings = this.rings.filter((r) => r.t < 1);
    for (const p of this.particles) {
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const p of this.popups) {
      p.y -= 45 * dt;
      p.life -= dt;
    }
    this.popups = this.popups.filter((p) => p.life > 0);
  }

  draw(ctx: CanvasRenderingContext2D) {
    this.paint(ctx);
    for (const p of this.particles) {
      ctx.globalAlpha = Math.min(p.life * 2, 1);
      ellipse(ctx, p.x, p.y, p.size, p.size, p.color);
    }
    ctx.globalAlpha = 1;
    this.drawMessages(ctx);
  }

  /** Points, titles and the red flash; `project` says where a point of the game is on screen. */
  drawMessages(ctx: CanvasRenderingContext2D, project: (x: number, y: number) => Point = (x, y) => ({ x, y })) {
    for (const p of this.popups) {
      const at = project(p.x, p.y);
      this.outlined(ctx, p.text, at.x, at.y, 20, p.life * 2);
    }
    this.outlined(ctx, this.banner.text, this.view.w / 2, this.view.h * 0.26, 34, this.banner.life);
    ctx.globalAlpha = 1;
    if (this.hurt > 0 && !this.outcome) {
      ctx.fillStyle = `rgba(${this.hurtColor}, ${this.hurt * 0.55})`;
      ctx.fillRect(0, 0, this.view.w, this.view.h);
    }
  }

  private outlined(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, alpha: number) {
    if (alpha <= 0 || !text) return;
    ctx.globalAlpha = Math.min(alpha, 1);
    ctx.font = font(size, "display");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.lineWidth = size / 5;
    ctx.strokeStyle = "rgba(20, 20, 40, 0.65)";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, x, y);
  }

  // ---------- For the games ----------

  protected pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.options.random() * items.length)];
  }

  /**
   * Letters per second needed to keep up. Levels get a little faster each time;
   * rounds without a finish line speed up until nobody can follow.
   */
  protected paceAt(stage: number, rate: number) {
    const growth = this.options.mode === "levels" ? stage * rate : stage * rate * 2.5;
    return PACE[this.options.difficulty] * (1 + growth);
  }

  protected chance(probability: number) {
    return this.options.random() < probability;
  }

  protected count(name: string, amount = 1) {
    this.counters[name] = (this.counters[name] ?? 0) + amount;
  }

  protected correct() {
    this.hits += 1;
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
  }

  protected wrong() {
    this.misses += 1;
    this.combo = 0;
    this.wrongFlash = 1;
    this.bump(0.18);
    this.onSound("miss");
  }

  protected bump(amount: number) {
    this.shake = Math.min(Math.max(this.shake, amount), 1);
  }

  protected ring(x: number, y: number, color: string, maxScale = 2.2, flat = false) {
    this.rings.push({ x, y, color, t: 0, maxScale, flat });
  }

  /** Adds points, worth more during a combo, and shows them where they were earned. */
  protected award(points: number, x: number, y: number) {
    const total = Math.round(points * Math.min(1 + Math.floor(this.combo / 10) * 0.5, 3));
    this.score += total;
    this.popup(`+${total}`, x, y);
  }

  protected popup(text: string, x: number, y: number) {
    this.popups.push({ x, y, text, life: 0.9 });
  }

  protected announce(text: string) {
    this.banner = { text, life: 1.8 };
  }

  protected loseLife() {
    this.lives -= 1;
    this.livesLost += 1;
    this.combo = 0;
    this.hurt = 0.5;
    this.bump(0.55);
    this.onSound("hurt");
    if (this.lives <= 0) {
      this.outcome = "lost";
      this.endIn = 1;
      this.onSound("lose");
    }
  }

  protected gainLife(x: number, y: number) {
    this.lives = Math.min(this.lives + 1, this.maxLives);
    this.popup("+1 ♥", x, y);
    this.onSound("power");
  }

  protected win() {
    if (this.outcome) return;
    this.outcome = "won";
    this.endIn = 1.8;
    this.onSound("win");
    for (let i = 0; i < 90; i++) {
      this.particles.push({
        x: Math.random() * this.view.w,
        y: -10 - Math.random() * 160,
        vx: (Math.random() - 0.5) * 80,
        vy: 80 + Math.random() * 120,
        gravity: 90,
        life: 1.2 + Math.random(),
        color: this.confettiColors[i % this.confettiColors.length],
        size: 3 + Math.random() * 4,
      });
    }
  }

  protected burst(x: number, y: number, color: string, count = 14, gravity = 0) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 140;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity,
        life: 0.3 + Math.random() * 0.45,
        color,
        size: 1.5 + Math.random() * 3.5,
      });
    }
  }

  /** A small triangle pointing down at whatever should be typed next. */
  protected pointer(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const top = y + Math.sin(this.clock * 6) * 4;
    polygon(ctx, [[x - 9, top - 12], [x + 9, top - 12], [x, top]], "#d9ff67");
  }
}

// ---------- Helpers ----------

export const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

export const mix = (from: number, to: number, t: number) => from + (to - from) * t;

/** A repeatable 0–1 number for scenery, so it does not jump between frames. */
export function noise(n: number) {
  const value = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Random numbers that always come out the same for the same text. */
export function seededRandom(text: string) {
  let state = 2166136261;
  for (const char of text) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
