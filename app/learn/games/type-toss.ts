import { drawLabel, ellipse, fillSky, polygon, roundBox, star } from "./art";
import { clamp, GameEngine, mix, type Difficulty, type RoundOptions, type View } from "./engine";
import { words } from "./words";

export type CarnivalBooth = {
  name: string;
  sky: string[];
  awning: [string, string, string];
  rail: string;
  trim: string;
  wall: string;
  water: string;
  lights: string[];
};

/** Vivid, ultra-colorful carnival booth themes with ZERO red. */
export const booths: CarnivalBooth[] = [
  {
    name: "Turquoise Boardwalk",
    sky: ["#0284c7", "#38bdf8", "#cffafe"],
    awning: ["#06b6d4", "#fde047", "#8b5cf6"],
    rail: "#0d9488",
    trim: "#fbbf24",
    wall: "#155e75",
    water: "#06b6d4",
    lights: ["#fde047", "#67e8f9", "#c084fc", "#4ade80"],
  },
  {
    name: "Violet Starlight Fair",
    sky: ["#1e1b4b", "#5b21b6", "#a78bfa"],
    awning: ["#7c3aed", "#22d3ee", "#fbbf24"],
    rail: "#4f46e5",
    trim: "#fde047",
    wall: "#3b0764",
    water: "#38bdf8",
    lights: ["#c084fc", "#38bdf8", "#fde047", "#34d399"],
  },
  {
    name: "Emerald Garden Fest",
    sky: ["#059669", "#34d399", "#ecfccb"],
    awning: ["#10b981", "#fbbf24", "#06b6d4"],
    rail: "#047857",
    trim: "#a3e635",
    wall: "#065f46",
    water: "#14b8a6",
    lights: ["#fde047", "#34d399", "#38bdf8", "#a855f7"],
  },
  {
    name: "Golden Sunburst Midway",
    sky: ["#1d4ed8", "#38bdf8", "#fef08a"],
    awning: ["#f59e0b", "#3b82f6", "#a855f7"],
    rail: "#d97706",
    trim: "#38bdf8",
    wall: "#1e3a8a",
    water: "#0ea5e9",
    lights: ["#fef08a", "#22d3ee", "#a855f7", "#84cc16"],
  },
  {
    name: "Prism Neon Carnival",
    sky: ["#0f172a", "#1e1b4b", "#164e63"],
    awning: ["#06b6d4", "#d946ef", "#a3e635"],
    rail: "#0891b2",
    trim: "#d9ff67",
    wall: "#0f172a",
    water: "#22d3ee",
    lights: ["#22d3ee", "#d946ef", "#a3e635", "#fbbf24"],
  },
];

export const TOSS_LEVELS = booths.length * 3;
const BLITZ_SECONDS = 60;

/** 100% red-free, dazzling colorful palette for targets, beach balls, and confetti. */
export const TOSS_COLORS = ["#06b6d4", "#a855f7", "#fbbf24", "#10b981", "#38bdf8", "#84cc16", "#6366f1", "#d946ef"] as const;
const TRACK_Y = [164, 248, 332] as const;
const TRAVEL_SECONDS: Record<Difficulty, number> = { easy: 14, medium: 12, hard: 10.5 };

export type TargetKind = "duck" | "panda" | "jester" | "star" | "prize";

export type TossTarget = {
  kind: TargetKind;
  word: string;
  typed: number;
  lane: 0 | 1 | 2;
  dir: 1 | -1;
  x: number;
  y: number;
  speed: number;
  color: string;
  accent: string;
  /** 0 upright; 0..1 as it flips backward and splashes into the dunk water! */
  dunk: number;
  /** Brief wobble pulse when hit by each beach ball letter. */
  wobble: number;
  seed: number;
};

export type TossBall = {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number;
  color: string;
  stripe: string;
};

/** Colorful carnival dunk-tank ball toss inspired by Typing.com Type Toss — zero red! */
export class TypeToss extends GameEngine {
  targets: TossTarget[] = [];
  balls: TossBall[] = [];
  target: TossTarget | null = null;
  launcherX: number;
  launcherRecoil = 0;
  private stage: number;
  private spawnIn = 0.5;
  private cleared = 0;
  private toSpawn = 0;
  private tokens = 1;

  constructor(view: View, options: RoundOptions) {
    super(view, options);
    // 100% red-free: violet hit flash & colorful carnival confetti
    this.hurtColor = "139, 92, 246";
    this.confettiColors = TOSS_COLORS;
    this.lives = 4;
    this.maxLives = 5;
    this.launcherX = view.w / 2;
    this.stage = options.mode === "levels" ? options.level : 0;
    this.beginStage();
    this.spawnTarget(0, view.w * 0.24);
    this.spawnTarget(1, view.w * 0.74);
    this.spawnTarget(2, view.w * 0.42);
  }

  private get blitz() {
    return this.options.mode === "blitz";
  }

  private get endless() {
    return this.options.mode !== "levels";
  }

  get booth() {
    return booths[Math.floor(this.stage / 3) % booths.length];
  }

  private get quota() {
    return Math.min(12 + this.stage * 2, 32);
  }

  private get pace() {
    return this.paceAt(this.stage, 0.03);
  }

  get status() {
    if (this.blitz) {
      const left = Math.max(Math.ceil(BLITZ_SECONDS - this.time), 0);
      return `${this.booth.name} · ⏱️ ${left}s · 🎪 ${this.tokens} Super`;
    }
    return `${this.booth.name} · 🎪 ${this.tokens} Super Toss`;
  }

  get progress() {
    if (this.blitz) return clamp(this.time / BLITZ_SECONDS, 0, 1);
    return this.endless ? null : clamp(this.cleared / this.quota, 0, 1);
  }

  get prompt() {
    const active = this.target ?? this.mostUrgent();
    return active ? active.word.slice(active.typed) : "";
  }

  get activeWord() {
    const active = this.target ?? this.mostUrgent();
    return active ? { word: active.word, typed: active.typed } : null;
  }

  get candidateKeys() {
    if (this.target) return [];
    return [...new Set(this.targets.filter((t) => t.dunk === 0).map((t) => t.word[t.typed]).filter(Boolean))];
  }

  get countdown() {
    return this.blitz ? Math.max(Math.ceil(BLITZ_SECONDS - this.time), 0) : null;
  }

  get specialLabel() {
    return "Super toss";
  }

  private beginStage() {
    this.toSpawn = this.quota;
    this.cleared = 0;
    this.spawnIn = 0.6;
    this.announce(this.blitz ? "60-Second Carnival Blitz!" : this.booth.name);
  }

  private remaining(item: TossTarget) {
    return item.dir === 1 ? (this.view.w + 40 - item.x) / (this.view.w + 80) : (item.x + 40) / (this.view.w + 80);
  }

  private mostUrgent(char?: string) {
    return this.targets
      .filter(
        (item) =>
          item.dunk === 0 &&
          item.x > -20 &&
          item.x < this.view.w + 20 &&
          (char === undefined || item.word[item.typed] === char),
      )
      .sort((a, b) => this.remaining(a) - this.remaining(b))[0];
  }

  backspace() {
    if (this.outcome || !this.target) return;
    this.target.typed = 0;
    this.target = null;
    this.onSound("type");
  }

  protected key(char: string) {
    if (this.target && this.target.dunk > 0) this.target = null;
    if (!this.target) this.target = this.mostUrgent(char) ?? null;
    const active = this.target;
    if (!active || active.word[active.typed] !== char) {
      this.wrong();
      return;
    }
    active.typed += 1;
    active.wobble = 1;
    this.launcherRecoil = 1;
    this.correct();
    this.onSound("toss");
    this.balls.push({
      fromX: this.launcherX,
      fromY: this.view.h - 32,
      toX: active.x,
      toY: active.y,
      t: 0,
      color: active.color,
      stripe: active.accent,
    });
    this.burst(active.x, active.y - 10, active.color, 6, 120);
    if (active.typed >= active.word.length) this.dunkTarget(active);
  }

  private dunkTarget(item: TossTarget) {
    if (this.target === item) this.target = null;
    item.dunk = 0.01;
    this.cleared += 1;
    this.count("dunks");
    this.onSound("pop");
    this.bump(0.22);

    // Big water splash + expanding water rings + colorful non-red confetti!
    this.ring(item.x, item.y + 30, "#67e8f9", 2.9, true);
    this.ring(item.x, item.y + 30, "#ffffff", 2.1, true);
    this.burst(item.x, item.y + 8, "#e0f2fe", 18, 280);
    this.burst(item.x, item.y - 10, item.color, 18, 170);
    this.burst(item.x, item.y - 10, item.accent, 14, 150);

    let pts = item.word.length * 14;
    if (item.kind === "star") {
      pts += 65;
      this.coins += 2;
      this.count("bonuses");
      this.popup("SPLASH BONUS!", item.x, item.y - 54);
      this.onSound("collect");
    } else if (item.kind === "prize") {
      pts += 85;
      this.coins += 2;
      this.count("bonuses");
      if (this.lives < this.maxLives) this.gainLife(item.x, item.y - 34);
      else this.tokens = Math.min(this.tokens + 1, 3);
      this.onSound("power");
    } else if (item.kind === "jester") {
      pts += 50;
      this.coins += 1;
      this.count("bonuses");
    } else if (this.cleared % 4 === 0) {
      this.coins += 1;
    }
    this.award(pts, item.x, item.y - 26);

    if (!this.endless && this.cleared >= this.quota) {
      this.win();
    } else if (this.endless && this.cleared % 15 === 0) {
      this.stage += 1;
      this.announce(this.booth.name);
    }
  }

  /** Enter: Prism Super Toss dunks every visible target with a shower of colorful beach balls! */
  special() {
    if (this.outcome || this.tokens <= 0) return;
    const live = this.targets.filter((item) => item.dunk === 0 && item.x > 0 && item.x < this.view.w);
    if (live.length === 0) return;
    this.tokens -= 1;
    this.count("supers");
    this.launcherRecoil = 1;
    this.bump(0.42);
    this.announce("Prism Splash!");
    this.onSound("power");
    for (const item of live) {
      this.balls.push({
        fromX: this.launcherX,
        fromY: this.view.h - 32,
        toX: item.x,
        toY: item.y,
        t: 0,
        color: item.color,
        stripe: "#fde047",
      });
      this.dunkTarget(item);
    }
  }

  private freeWords(pool: string[]) {
    const taken = new Set(this.targets.filter((t) => t.dunk === 0).map((t) => t.word[t.typed]));
    return pool.filter((w) => !taken.has(w[0]));
  }

  private spawnTarget(forcedLane?: 0 | 1 | 2, forcedX?: number) {
    const { difficulty, random } = this.options;
    const pool = this.freeWords(words[difficulty]);
    if (pool.length === 0) return;
    const lane = (forcedLane ?? Math.floor(random() * 3)) as 0 | 1 | 2;
    const dir: 1 | -1 = lane === 1 ? -1 : 1;
    const startX = forcedX ?? (dir === 1 ? -44 : this.view.w + 44);
    if (this.targets.some((t) => t.lane === lane && t.dunk === 0 && Math.abs(t.x - startX) < 115)) return;

    const roll = random();
    const kind: TargetKind =
      roll < 0.36 ? "duck" : roll < 0.66 ? "panda" : roll < 0.8 ? "jester" : roll < 0.91 ? "star" : "prize";
    const baseSpeed = (this.view.w / TRAVEL_SECONDS[difficulty]) * (1 + this.stage * (this.endless ? 0.045 : 0.025));
    const color = this.pick(TOSS_COLORS);
    const accent = this.pick(TOSS_COLORS.filter((c) => c !== color));
    const word = this.pick(pool);

    this.targets.push({
      kind,
      word,
      typed: 0,
      lane,
      dir,
      x: startX,
      y: TRACK_Y[lane],
      speed: baseSpeed * (kind === "jester" ? 1.18 : 0.9 + lane * 0.08),
      color,
      accent,
      dunk: 0,
      wobble: 0,
      seed: random() * 10,
    });
    if (!this.endless && this.toSpawn > 0) this.toSpawn -= 1;
  }

  update(dt: number) {
    super.update(dt);
    const aim = this.target ? this.target.x : this.view.w / 2;
    this.launcherX = mix(this.launcherX, aim, 1 - Math.exp(-dt * 10));
    this.launcherRecoil = Math.max(this.launcherRecoil - dt * 6.5, 0);
    for (const ball of this.balls) {
      ball.t += dt * 4.8;
      // Sparkle trail behind flying beach balls
      if (Math.random() < 0.6) {
        const bx = mix(ball.fromX, ball.toX, ball.t);
        const by = mix(ball.fromY, ball.toY, ball.t) - Math.sin(ball.t * Math.PI) * 90;
        this.particles.push({
          x: bx,
          y: by,
          vx: (Math.random() - 0.5) * 30,
          vy: (Math.random() - 0.5) * 30,
          gravity: 20,
          life: 0.24,
          color: ball.stripe,
          size: 3,
        });
      }
    }
    this.balls = this.balls.filter((ball) => ball.t < 1);
  }

  protected step(dt: number) {
    if (this.blitz && this.time >= BLITZ_SECONDS) {
      this.win();
      return;
    }

    this.spawnIn -= dt;
    const liveCount = this.targets.filter((t) => t.dunk === 0).length;
    const maxOnBoard = Math.min(5 + Math.floor(this.stage / 3), 8);
    if (this.spawnIn <= 0 && liveCount < maxOnBoard && (this.endless || this.toSpawn > 0 || liveCount < 2)) {
      this.spawnTarget();
      const letters = { easy: 3.5, medium: 5.5, hard: 7.5 }[this.options.difficulty];
      this.spawnIn = clamp((letters / this.pace) * 0.68, 0.7, 2.5);
    }

    for (const item of [...this.targets]) {
      item.wobble = Math.max(item.wobble - dt * 5.5, 0);
      if (item.dunk > 0) {
        item.dunk += dt * 2.8;
        if (item.dunk >= 1) this.targets = this.targets.filter((t) => t !== item);
        continue;
      }
      item.x += item.dir * item.speed * dt;
      const escaped = item.dir === 1 ? item.x > this.view.w + 52 : item.x < -52;
      if (escaped) {
        this.targets = this.targets.filter((t) => t !== item);
        if (this.target === item) this.target = null;
        if (!this.blitz) this.loseLife();
      }
    }
  }

  idle(dt: number) {
    super.idle(dt);
    for (const item of this.targets) {
      item.x += item.dir * 38 * dt;
      if (item.dir === 1 && item.x > this.view.w + 48) item.x = -48;
      if (item.dir === -1 && item.x < -48) item.x = this.view.w + 48;
    }
  }

  // ---------- 2D Canvas fallback (100% red-free!) ----------

  protected paint(ctx: CanvasRenderingContext2D) {
    const { view, booth } = this;
    fillSky(ctx, view.w, view.h, booth.sky);

    // Scalloped 3-color striped carnival canopy (zero red!)
    const stripeW = 42;
    for (let x = -stripeW; x < view.w + stripeW; x += stripeW) {
      const idx = Math.abs(Math.floor((x + stripeW) / stripeW)) % booth.awning.length;
      ctx.fillStyle = booth.awning[idx];
      ctx.fillRect(x, 0, stripeW, 56);
      ellipse(ctx, x + stripeW / 2, 56, stripeW / 2, 16, booth.awning[idx]);
    }

    // Chasing marquee lights
    for (let x = 22; x < view.w; x += 44) {
      const col = booth.lights[Math.floor(x / 44) % booth.lights.length];
      ctx.globalAlpha = 0.65 + Math.sin(this.clock * 6 + x * 0.12) * 0.35;
      ellipse(ctx, x, 72, 7, 7, col);
    }
    ctx.globalAlpha = 1;

    // 3 Conveyor shelves + water splash strips + targets
    for (let lane = 0; lane < 3; lane++) {
      const y = TRACK_Y[lane];
      ctx.fillStyle = booth.water;
      ctx.globalAlpha = 0.45;
      ctx.fillRect(0, y + 10, view.w, 22);
      ctx.globalAlpha = 1;
      roundBox(ctx, 0, y + 18, view.w, 14, 4, booth.rail);
      roundBox(ctx, 0, y + 14, view.w, 6, 3, booth.trim);
      const laneTargets = this.targets.filter((t) => t.lane === lane);
      for (const item of laneTargets) this.paintTarget(ctx, item);
    }

    // Counter ledge & beach ball launcher
    roundBox(ctx, 0, view.h - 46, view.w, 46, 0, booth.wall);
    roundBox(ctx, 0, view.h - 50, view.w, 10, 4, booth.trim);
    const recoilY = this.launcherRecoil * 8;
    ellipse(ctx, this.launcherX, view.h - 24 + recoilY, 24, 24, "#06b6d4");
    ellipse(ctx, this.launcherX, view.h - 24 + recoilY, 14, 14, "#fde047");

    for (const ball of this.balls) {
      const bx = mix(ball.fromX, ball.toX, ball.t);
      const by = mix(ball.fromY, ball.toY, ball.t) - Math.sin(ball.t * Math.PI) * 90;
      const r = mix(18, 9, ball.t);
      ellipse(ctx, bx, by, r, r, ball.color);
      ellipse(ctx, bx, by, r * 0.45, r * 0.9, ball.stripe, ball.t * 8);
      ellipse(ctx, bx, by, r * 0.25, r * 0.25, "#ffffff");
    }

    const drawTargetLabel = (item: TossTarget) => {
      if (item.dunk > 0) return;
      const active = item === this.target;
      const special = item.kind === "star" || item.kind === "prize" || item.kind === "jester";
      drawLabel(ctx, view.w, item.word, item.typed, item.x, item.y + 34, {
        active,
        bg: !active && special ? "#ede9fe" : undefined,
        border: special ? "#8b5cf6" : active ? "#06b6d4" : undefined,
        shake: active ? this.wrongFlash : 0,
        size: active ? 22 : 18,
      });
    };
    for (const item of this.targets) if (item !== this.target) drawTargetLabel(item);
    if (this.target) drawTargetLabel(this.target);
  }

  private paintTarget(ctx: CanvasRenderingContext2D, item: TossTarget) {
    const bob = Math.sin(this.clock * 4 + item.seed) * 4;
    const splashDrop = item.dunk * 42;
    const flip = Math.max(1 - item.dunk * 1.15, 0.08);
    ctx.save();
    ctx.translate(item.x, item.y + bob + splashDrop);
    ctx.rotate(Math.sin(item.wobble * Math.PI * 3) * item.wobble * 0.22);
    ctx.scale(1, flip);

    if (item.kind === "duck") {
      ellipse(ctx, 0, -4, 24, 18, item.color);
      ellipse(ctx, item.dir * 14, -22, 13, 12, item.color);
      polygon(ctx, [[item.dir * 24, -24], [item.dir * 35, -20], [item.dir * 24, -16]], "#f59e0b");
      ellipse(ctx, item.dir * 18, -25, 2.6, 2.6, "#0f172a");
      ellipse(ctx, -4, -4, 12, 8, item.accent);
    } else if (item.kind === "panda") {
      ellipse(ctx, 0, -8, 20, 22, "#ffffff");
      ellipse(ctx, -14, -32, 7, 7, "#312e81");
      ellipse(ctx, 14, -32, 7, 7, "#312e81");
      ellipse(ctx, 0, -24, 16, 14, "#ffffff");
      ellipse(ctx, -6, -25, 4, 5, "#312e81");
      ellipse(ctx, 6, -25, 4, 5, "#312e81");
      polygon(ctx, [[-10, -8], [0, -4], [-10, 0]], item.color);
      polygon(ctx, [[10, -8], [0, -4], [10, 0]], item.color);
    } else if (item.kind === "jester") {
      ellipse(ctx, 0, -14, 18, 18, "#fef9c3");
      polygon(ctx, [[-16, -26], [-24, -44], [0, -30]], "#8b5cf6");
      polygon(ctx, [[16, -26], [24, -44], [0, -30]], "#06b6d4");
      ellipse(ctx, -24, -44, 5, 5, "#fde047");
      ellipse(ctx, 24, -44, 5, 5, "#fde047");
      ellipse(ctx, -6, -16, 2.5, 2.5, "#1e1b4b");
      ellipse(ctx, 6, -16, 2.5, 2.5, "#1e1b4b");
      ellipse(ctx, 0, -10, 4, 4, "#a855f7");
    } else if (item.kind === "star") {
      star(ctx, 0, -14, 24, "#fbbf24", this.clock * 1.4 + item.seed);
      star(ctx, 0, -14, 12, "#a855f7", -this.clock * 1.4);
    } else {
      roundBox(ctx, -20, -32, 40, 36, 7, item.color);
      ctx.fillStyle = item.accent;
      ctx.fillRect(-5, -32, 10, 36);
      ctx.fillRect(-20, -18, 40, 8);
      ellipse(ctx, -7, -36, 8, 5, "#fde047");
      ellipse(ctx, 7, -36, 8, 5, "#fde047");
    }
    ctx.restore();
  }
}
