import { cloud, coin, drawLabel, ellipse, fillSky, flag, glow, heart, polygon, roundBox, star } from "./art";
import { clamp, GameEngine, mix, type RoundOptions, type View } from "./engine";
import { learningKeys, words } from "./words";

export type ClimbWorld = {
  name: string;
  sky: string[];
  top: string;
  rock: string;
  cliff: string;
  water: string;
  accent: string;
  light: string;
  cloud: string;
  falls?: boolean;
  balloons?: boolean;
  peaks?: boolean;
  night?: boolean;
  aurora?: boolean;
};

export const climbWorlds: ClimbWorld[] = [
  {
    name: "Sunny Meadow",
    sky: ["#0ea5e9", "#7dd3fc", "#e0f2fe"],
    top: "#65a30d",
    rock: "#78716c",
    cliff: "#57534e",
    water: "#0284c7",
    accent: "#fde047",
    light: "#fff9c4",
    cloud: "#ffffff",
    falls: true,
  },
  {
    name: "Canyon Falls",
    sky: ["#ea580c", "#fb923c", "#fde68a"],
    top: "#d97706",
    rock: "#9a3412",
    cliff: "#7c2d12",
    water: "#0ea5e9",
    accent: "#38bdf8",
    light: "#fff1c1",
    cloud: "#fff7ed",
    falls: true,
    balloons: true,
  },
  {
    name: "Emerald Peaks",
    sky: ["#0284c7", "#38bdf8", "#a7f3d0"],
    top: "#10b981",
    rock: "#334155",
    cliff: "#0f766e",
    water: "#0891b2",
    accent: "#fbbf24",
    light: "#ffffff",
    cloud: "#f0fdfa",
    peaks: true,
    falls: true,
  },
  {
    name: "Twilight Clouds",
    sky: ["#1e1b4b", "#4c1d95", "#7c3aed"],
    top: "#a78bfa",
    rock: "#4c1d95",
    cliff: "#312e81",
    water: "#4338ca",
    accent: "#fbbf24",
    light: "#fef08a",
    cloud: "#ddd6fe",
    night: true,
  },
  {
    name: "Starlight Summit",
    sky: ["#020617", "#0f172a", "#312e81"],
    top: "#38bdf8",
    rock: "#1e293b",
    cliff: "#0f172a",
    water: "#1d4ed8",
    accent: "#d9ff67",
    light: "#f8fafc",
    cloud: "#bae6fd",
    night: true,
    aurora: true,
  },
];

export const CLIMB_LEVELS = climbWorlds.length * 3;

const STEP_Y = 98;
const HOP_SECONDS = 0.4;
const FALL_SECONDS = 0.85;
const MAX_SLIPS = 3;

export type LedgeItem = "coin" | "star" | "gem" | "heart" | null;
export type Ledge = {
  x: number;
  y: number;
  text: string;
  item: LedgeItem;
  spring: boolean;
  seed: number;
};

export type SparkOrb = {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number;
  color: string;
};

/** Vertical platform climber inspired by Typing.com Keyboard Jump with waterfalls, mountains & clouds. */
export class KeyboardJump extends GameEngine {
  ledges: Ledge[] = [];
  sparks: SparkOrb[] = [];
  index = 0;
  typed = 0;
  /** Little eager hop pulse on every correct letter typed. */
  keyPulse = 0;
  /** Landing squash pulse right when Kibo touches down. */
  landPulse = 0;
  private slips = 0;
  private hop = 1;
  private falling = 0;
  cameraY = 0;
  patience = 1;
  patienceMax = 1;
  /** Altitude of the rising water / mist beneath the climber. */
  waterAlt = -180;

  constructor(view: View, options: RoundOptions) {
    super(view, options);
    this.lives = 5;
    this.maxLives = 6;
    this.ledges.push({ x: 0, y: 0, text: "", item: null, spring: false, seed: 0 });
    this.grow();
    this.resetPatience();
    this.cameraY = this.cameraTarget;
    this.waterAlt = -175;
    this.announce(this.rising ? `${this.world.name}: rising water!` : this.world.name);
  }

  private get endless() {
    return this.options.mode !== "levels";
  }

  get goal() {
    return this.endless ? Infinity : 16 + this.options.level;
  }

  private get stage() {
    return this.endless ? Math.floor(this.index / 8) : this.options.level;
  }

  get world() {
    const idx = this.endless ? Math.floor(this.index / 14) : Math.floor(this.options.level / 3);
    return climbWorlds[idx % climbWorlds.length];
  }

  get rising() {
    return this.endless ? Math.floor(this.index / 12) % 2 === 1 : this.options.level % 3 === 2;
  }

  private get pace() {
    return this.paceAt(this.stage, 0.028);
  }

  get altitude() {
    return this.index * 5;
  }

  get status() {
    const hazard = this.rising ? " · 🌊 Rising water" : "";
    return `${this.world.name} · ${this.altitude}m${hazard}`;
  }

  get progress() {
    return this.endless ? null : clamp(this.index / this.goal, 0, 1);
  }

  get prompt() {
    return this.next?.text.slice(this.typed) ?? "";
  }

  get activeWord() {
    return this.next ? { word: this.next.text, typed: this.typed } : null;
  }

  private get next(): Ledge | undefined {
    return this.ledges[this.index + 1];
  }

  private wordFor(spring: boolean) {
    const { difficulty } = this.options;
    const prev = this.ledges.at(-1)?.text;
    const keys = learningKeys[Math.min(Math.floor(this.stage / 5), 2)].split("");
    if (difficulty === "easy") {
      if (spring) return this.pick(words.easy.filter((w) => w !== prev));
      return this.chance(0.4)
        ? this.pick(keys.filter((k) => k !== prev))
        : this.pick(words.easy.filter((w) => w !== prev));
    }
    if (difficulty === "medium") {
      return this.pick((spring ? words.hard : words.medium).filter((w) => w !== prev));
    }
    return this.pick((spring ? words.hard : this.chance(0.6) ? words.hard : words.medium).filter((w) => w !== prev));
  }

  private grow() {
    while (this.ledges.length < this.index + 8 && this.ledges.length <= this.goal) {
      const i = this.ledges.length;
      const prev = this.ledges[i - 1];
      const maxSpread = Math.min(this.view.w * 0.27, 175);
      const dir = i % 2 === 1 ? 1 : -1;
      const x = clamp(dir * (58 + this.options.random() * Math.max(maxSpread - 58, 35)), -maxSpread, maxSpread);
      const spring = i > 2 && i < this.goal && this.chance(0.18);
      const roll = this.options.random();
      const item: LedgeItem =
        i === this.goal || spring
          ? null
          : roll < 0.28
            ? "coin"
            : roll < 0.44
              ? "star"
              : roll < 0.54
                ? "gem"
                : roll < 0.59
                  ? "heart"
                  : null;
      this.ledges.push({
        x: Math.abs(x - prev.x) < 42 ? -prev.x * 0.72 : x,
        y: i * STEP_Y,
        text: this.wordFor(spring),
        item,
        spring,
        seed: i * 1.37 + this.options.random(),
      });
    }
  }

  private resetPatience() {
    const thinking = 2.8 / (this.endless ? 1 + this.stage * 0.05 : 1);
    this.patienceMax = thinking + (this.next?.text.length ?? 1) / this.pace;
    this.patience = this.patienceMax;
  }

  protected key(char: string) {
    if (this.falling > 0) return;
    const target = this.next;
    if (!target) return;
    if (target.text[this.typed] !== char) {
      this.wrong();
      this.slips += 1;
      const at = this.ledges[this.index];
      this.burst(this.screenX(at.x), this.screenY(at.y) - 20, "#fb7185", 8, 120);
      if (this.slips >= MAX_SLIPS) {
        this.popup("Slipped!", this.screenX(at.x), this.screenY(at.y) - 55);
        this.stumble();
      }
      return;
    }
    this.correct();
    this.slips = 0;
    this.typed += 1;
    this.keyPulse = 1;
    const at = this.ledges[this.index];
    this.sparks.push({
      fromX: at.x,
      fromY: at.y + 22,
      toX: target.x,
      toY: target.y + 12,
      t: 0,
      color: this.combo >= 25 ? "#38bdf8" : this.combo >= 10 ? "#fde047" : "#d9ff67",
    });
    if (this.typed < target.text.length) {
      this.onSound("type");
      return;
    }
    this.leap(target);
  }

  private leap(target: Ledge) {
    const sx = this.screenX(target.x);
    const sy = this.screenY(target.y);
    const from = this.ledges[this.index];
    // Takeoff dust ring
    this.ring(this.screenX(from.x), this.screenY(from.y), "#ffffff", 1.7, true);
    this.burst(this.screenX(from.x), this.screenY(from.y), "#ffffff", 12, 90);

    this.typed = 0;
    this.index += 1;
    this.hop = 0;
    this.onSound(target.spring ? "power" : "jump");
    this.count("climbs");
    this.award(12 * target.text.length, sx, sy - 46);
    if (target.spring) {
      this.count("springs");
      this.award(45, sx, sy - 78);
      this.popup("SUPER SPRING!", sx, sy - 106);
      this.ring(sx, sy, "#fde047", 2.8, true);
      this.burst(sx, sy, "#fde047", 24, 160);
      this.bump(0.3);
    }
    this.collect(target, sx, sy);
    if (this.index >= this.goal) {
      this.win();
      return;
    }
    this.grow();
    this.resetPatience();
    if (this.endless) {
      if (this.index % 14 === 0) this.announce(this.world.name);
      else if (this.index % 12 === 0) {
        this.waterAlt = this.ledges[this.index].y - 230;
        this.announce(this.rising ? "Water is rising!" : "High & dry!");
      }
    }
  }

  private collect(ledge: Ledge, sx: number, sy: number) {
    const { item } = ledge;
    ledge.item = null;
    if (!item) return;
    if (item === "heart") {
      this.gainLife(sx, sy - 35);
      this.ring(sx, sy - 20, "#f43f5e", 2.1, false);
      return;
    }
    this.onSound("collect");
    if (item === "coin") {
      this.coins += 1;
      this.burst(sx, sy - 30, "#fcd34d", 14, 120);
      this.ring(sx, sy - 20, "#fcd34d", 1.6, false);
    } else if (item === "star") {
      this.award(50, sx, sy - 58);
      this.burst(sx, sy - 30, "#fde047", 18, 140);
      this.ring(sx, sy - 20, "#fde047", 2.1, false);
    } else if (item === "gem") {
      this.count("gems");
      this.award(75, sx, sy - 58);
      this.coins += 2;
      this.burst(sx, sy - 30, "#38bdf8", 22, 150);
      this.ring(sx, sy - 20, "#38bdf8", 2.3, false);
    }
  }

  private stumble() {
    const at = this.ledges[this.index];
    const sx = this.screenX(at.x);
    const sy = this.screenY(at.y);
    this.burst(sx, sy + 60, "#bae6fd", 26, 220);
    this.ring(sx, sy + 70, "#e0f2fe", 2.8, true);
    this.loseLife();
    this.falling = FALL_SECONDS;
    this.typed = 0;
    this.slips = 0;
    this.waterAlt = Math.min(this.waterAlt, at.y - 210);
    this.resetPatience();
  }

  private get cameraTarget() {
    return this.ledges[this.index].y + 88;
  }

  screenX(offsetX: number) {
    return this.view.w / 2 + offsetX;
  }

  screenY(altY: number) {
    return this.view.h * 0.78 - (altY - this.cameraY);
  }

  get wobble() {
    if (this.rising || this.hits === 0) return 0;
    const urgency = clamp(1 - this.patience / this.patienceMax, 0, 1);
    return urgency > 0.55 ? (urgency - 0.55) * 14 : 0;
  }

  update(dt: number) {
    super.update(dt);
    const wasHopping = this.hop < 1;
    this.hop = Math.min(this.hop + dt / HOP_SECONDS, 1);
    if (wasHopping && this.hop >= 1) {
      const at = this.ledges[this.index];
      const sx = this.screenX(at.x);
      const sy = this.screenY(at.y);
      this.landPulse = 1;
      this.bump(0.14);
      this.ring(sx, sy, this.world.accent, 2.0, true);
      this.burst(sx, sy, this.world.accent, 14, 150);
    }
    this.keyPulse = Math.max(this.keyPulse - dt * 6, 0);
    this.landPulse = Math.max(this.landPulse - dt * 4.5, 0);
    this.cameraY = mix(this.cameraY, this.cameraTarget, 1 - Math.exp(-dt * 5.8));
    for (const s of this.sparks) s.t += dt * 4.2;
    this.sparks = this.sparks.filter((s) => s.t < 1);
    // Combo trail sparkles while leaping
    if (this.hop < 1 && this.combo >= 8) {
      const { x, y } = this.pose;
      this.particles.push({
        x: this.screenX(x),
        y: this.screenY(y),
        vx: (Math.random() - 0.5) * 40,
        vy: 30 + Math.random() * 40,
        gravity: 50,
        life: 0.32,
        color: this.combo >= 25 ? "#38bdf8" : "#fde047",
        size: 3.5,
      });
    }
  }

  protected step(dt: number) {
    if (this.falling > 0) {
      this.falling -= dt;
      return;
    }
    if (this.hits === 0) return;
    const at = this.ledges[this.index];
    if (this.rising) {
      this.waterAlt = Math.max(this.waterAlt + this.pace * 24 * dt, at.y - 265);
      if (this.waterAlt >= at.y - 10) this.stumble();
    } else {
      this.patience -= dt;
      if (this.patience <= 0) this.stumble();
    }
  }

  idle(dt: number) {
    super.idle(dt);
    this.cameraY = 92 + Math.sin(this.clock * 0.5) * 28;
  }

  get pose() {
    const at = this.ledges[this.index];
    const from = this.ledges[Math.max(this.index - 1, 0)];
    const scared = this.falling > 0;
    const hopping = this.hop < 1;
    const dance = this.outcome === "won" && !hopping ? Math.abs(Math.sin(this.clock * 8)) * 22 : 0;
    const shake = this.wobble > 0 ? Math.sin(this.clock * 38) * this.wobble * 0.5 : 0;
    const eagerBounce = Math.sin(this.keyPulse * Math.PI) * 14;
    const x = mix(from.x, at.x, this.hop) + shake;
    const arc = Math.sin(this.hop * Math.PI) * (at.spring ? 112 : 70);
    let y = mix(from.y, at.y, this.hop) + arc + dance + eagerBounce;
    if (scared) {
      const t = 1 - this.falling / FALL_SECONDS;
      y -= t < 0.5 ? t * 2 * 130 : (1 - t) * 2 * 130;
    }
    const facing = at.x >= from.x ? 1 : -1;
    return { x, y, scared, hopping, hop: this.hop, dance, facing, spring: at.spring };
  }

  // ---------- 2D Canvas fallback ----------

  protected paint(ctx: CanvasRenderingContext2D) {
    const { view, world } = this;
    fillSky(ctx, view.w, view.h, world.sky);
    glow(ctx, view.w * 0.8, 72, 30, world.light);

    for (let i = 0; i < 6; i++) {
      const cx = ((((i * 210 + this.clock * 12) % (view.w + 220)) + (view.w + 220)) % (view.w + 220)) - 110;
      const cy = ((i * 115 + this.cameraY * 0.25) % (view.h + 120)) - 40;
      cloud(ctx, cx, cy, 0.88, world.night ? "rgba(221, 214, 254, 0.25)" : "rgba(255, 255, 255, 0.7)");
    }

    this.ledges.forEach((ledge, i) => {
      const sy = this.screenY(ledge.y);
      if (sy < -70 || sy > view.h + 90) return;
      const sx = this.screenX(ledge.x) + (i === this.index ? Math.sin(this.clock * 36) * this.wobble * 0.45 : 0);
      this.paintLedge(ctx, sx, sy, ledge, i === this.goal);
    });

    for (const s of this.sparks) {
      const sx = this.screenX(mix(s.fromX, s.toX, s.t));
      const sy = this.screenY(mix(s.fromY, s.toY, s.t)) - Math.sin(s.t * Math.PI) * 24;
      ellipse(ctx, sx, sy, 6, 6, s.color);
    }

    this.paintKibo(ctx);

    const waterScreenY = this.screenY(this.waterAlt);
    if (waterScreenY < view.h + 40) {
      ctx.globalAlpha = 0.78;
      ctx.fillStyle = world.water;
      ctx.fillRect(0, waterScreenY, view.w, view.h - waterScreenY + 40);
      ctx.globalAlpha = 1;
    }

    this.ledges.forEach((ledge, i) => {
      if (i <= this.index) return;
      const sy = this.screenY(ledge.y);
      if (sy < -40 || sy > view.h + 40) return;
      const sx = this.screenX(ledge.x);
      const active = i === this.index + 1;
      drawLabel(ctx, view.w, ledge.text, active ? this.typed : 0, sx, sy - 34, {
        active,
        bg: ledge.spring && !active ? "#fef3c7" : undefined,
        border: ledge.spring ? "#f59e0b" : undefined,
        shake: active ? this.wrongFlash : 0,
        size: active ? 23 : 17,
      });
      if (active) this.pointer(ctx, sx, sy - 58);
    });
  }

  private paintLedge(ctx: CanvasRenderingContext2D, x: number, y: number, ledge: Ledge, isGoal: boolean) {
    const { world } = this;
    polygon(ctx, [[x - 52, y + 6], [x + 52, y + 6], [x + 28, y + 32], [x - 24, y + 28]], world.rock);
    roundBox(ctx, x - 58, y - 6, 116, 16, 8, world.top);
    if (ledge.spring) {
      roundBox(ctx, x - 18, y - 16, 36, 10, 4, "#fbbf24");
      roundBox(ctx, x - 12, y - 20, 24, 5, 2, "#fef08a");
    }
    if (ledge.item) {
      const bob = y - 24 + Math.sin(this.clock * 3.5 + ledge.seed) * 4;
      if (ledge.item === "coin") coin(ctx, x, bob, 11, this.clock);
      if (ledge.item === "star") star(ctx, x, bob, 14, "#fbbf24", Math.sin(this.clock * 2) * 0.25);
      if (ledge.item === "heart") heart(ctx, x, bob, 10);
      if (ledge.item === "gem") {
        polygon(ctx, [[x, bob - 13], [x + 11, bob], [x, bob + 13], [x - 11, bob]], "#38bdf8");
      }
    }
    if (isGoal) flag(ctx, x + 36, y - 6, 66, this.clock, "#fbbf24");
  }

  private paintKibo(ctx: CanvasRenderingContext2D) {
    const { x, y, hopping, scared, facing } = this.pose;
    const sx = this.screenX(x);
    const sy = this.screenY(y) - 6;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(facing, 1);
    if (hopping) ctx.rotate(Math.sin(this.hop * Math.PI) * 0.28);
    polygon(ctx, [[-8, -28], [-28, -22 + Math.sin(this.clock * 10) * 5], [-24, -14], [-8, -20]], "#f97316");
    roundBox(ctx, -12, -8, 9, 10, 3, "#1e293b");
    roundBox(ctx, 3, -8, 9, 10, 3, "#1e293b");
    roundBox(ctx, -13, -34, 26, 28, 10, "#2563eb");
    roundBox(ctx, -7, -28, 14, 14, 5, "#93c5fd");
    ellipse(ctx, 0, -46, 15, 14, "#ffffff");
    roundBox(ctx, -2, -52, 16, 11, 5, "#0ea5e9");
    ellipse(ctx, 8, -47, 2.4, scared ? 3.8 : 2.2, "#171717");
    ctx.restore();
  }
}
