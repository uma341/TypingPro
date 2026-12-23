import { cloud, coin, drawLabel, ellipse, fillSky, fish, flag, glow, heart, polygon, roundBox } from "./art";
import { clamp, GameEngine, noise, type RoundOptions, type View } from "./engine";
import { ALPHABET, words } from "./words";

export type Area = { name: string; sky: string[]; hills: string; ice: string; sun: string; aurora?: boolean; trees?: boolean; storm?: boolean };

export const areas: Area[] = [
  { name: "Snowy Shore", sky: ["#38bdf8", "#e0f2fe"], hills: "#93c5fd", ice: "#bae6fd", sun: "#fef9c3" },
  { name: "Pine Valley", sky: ["#67e8f9", "#f0fdfa"], hills: "#7fb7c9", ice: "#c7eef5", sun: "#ffffff", trees: true },
  { name: "Sunset Glacier", sky: ["#fb7185", "#fed7aa"], hills: "#d8a0d8", ice: "#fbcfe8", sun: "#fff7ae" },
  { name: "Aurora Night", sky: ["#0f172a", "#0f766e"], hills: "#334155", ice: "#7dd3fc", sun: "#e2e8f0", aurora: true },
  { name: "Blizzard Pass", sky: ["#64748b", "#cbd5e1"], hills: "#94a3b8", ice: "#dbeafe", sun: "#f1f5f9", storm: true, trees: true },
  { name: "Crystal Cave", sky: ["#312e81", "#a78bfa"], hills: "#6d5bd0", ice: "#c4b5fd", sun: "#f5d0fe" },
  { name: "South Pole", sky: ["#1e3a8a", "#f0abfc"], hills: "#8b9be8", ice: "#e0e7ff", sun: "#ffffff", aurora: true },
];
export const PENGUIN_LEVELS = areas.length * 3;

const SPACING = 320;
const JUMP_SECONDS = 0.7;
const FISH_PER_HEART = 5;

export type Obstacle = {
  kind: "crack" | "seal" | "icicle" | "iceball";
  word: string;
  typed: number;
  x: number;
  state: "waiting" | "cleared" | "hit";
};
export type Treat = { kind: "fish" | "coin" | "heart" | "flag"; key: string; x: number };
type Snowball = { x: number; y: number; target: Obstacle };
type Boss = { hp: number; max: number; x: number; flash: number };

/** Pip runs across the ice; typing a word clears the obstacle carrying it. */
export class PenguinTrek extends GameEngine {
  obstacles: Obstacle[] = [];
  treats: Treat[] = [];
  snowballs: Snowball[] = [];
  boss: Boss | null = null;
  distance = 0;
  private fishCaught = 0;
  /** 1 at take-off, 0 on the ground. */
  jump = 0;
  throwing = 0;
  private stage: number;
  /** Obstacles still to come before the flag or boss, and how many are behind us. */
  private toSpawn = 0;
  private cleared = 0;
  finishX: number | null = null;

  constructor(view: View, options: RoundOptions) {
    super(view, options);
    this.stage = options.mode === "levels" ? options.level : 0;
    this.beginStage();
    this.addObstacle(Math.max(view.w * 0.8, 340));
  }

  private get endless() {
    return this.options.mode !== "levels";
  }

  get area() {
    return areas[Math.floor(this.stage / 3) % areas.length];
  }

  /** The third stage of every area ends with a boss. */
  private get hasBoss() {
    return this.stage % 3 === 2;
  }

  private get quota() {
    return Math.min(9 + Math.floor(this.stage / 2), 20);
  }

  private get bossHp() {
    return 4 + Math.floor(Math.min(this.stage, 20) / 6);
  }

  private get speed() {
    const { difficulty } = this.options;
    const letters = { easy: 3, medium: 5, hard: 8 }[difficulty];
    const pace = this.paceAt(this.stage, this.endless ? 0.05 : 0.022);
    // Narrow screens show less of the road, so Pip runs slower there.
    return (SPACING / (letters / pace + 0.5)) * clamp(this.view.w / 800, 0.6, 1);
  }

  get status() {
    return `${this.area.name} · 🐟 ${this.fishCaught % FISH_PER_HEART}/${FISH_PER_HEART}`;
  }

  get progress() {
    if (this.endless) return null;
    const bossTotal = this.hasBoss ? this.bossHp : 0;
    const bossDone = this.boss ? this.boss.max - this.boss.hp : 0;
    return clamp((this.cleared + bossDone) / (this.quota + bossTotal), 0, 1);
  }

  get prompt() {
    const { active } = this;
    if (active && active.x < this.view.w + 40) return active.word.slice(active.typed);
    return this.treats.find((treat) => treat.x < this.view.w)?.key ?? "";
  }

  get activeWord() {
    const { active } = this;
    if (active && active.x < this.view.w + 40) return { word: active.word, typed: active.typed };
    const treat = this.treats.find((item) => item.x < this.view.w);
    return treat ? { word: treat.key, typed: 0 } : null;
  }

  get candidateKeys() {
    return [...new Set(this.treats.filter((t) => t.x < this.view.w).map((t) => t.key))];
  }

  get pipX() {
    return Math.min(this.view.w * 0.2, 160);
  }

  get groundY() {
    return this.view.h - 104;
  }

  /** The obstacle being typed: always the closest one still in the way. */
  get active() {
    return this.obstacles.find((obstacle) => obstacle.state === "waiting");
  }

  private beginStage() {
    this.toSpawn = this.quota;
    this.cleared = 0;
    this.boss = null;
    this.announce(this.hasBoss ? `${this.area.name}: boss ahead` : this.area.name);
  }

  private addObstacle(x: number, kind?: Obstacle["kind"]) {
    const last = this.obstacles.at(-1);
    const word = this.pick(words[this.options.difficulty].filter((item) => item !== last?.word));
    this.obstacles.push({ kind: kind ?? this.pick(["crack", "seal", "icicle"] as const), word, typed: 0, x, state: "waiting" });
    if (kind) return;
    this.toSpawn -= 1;
    // Something to collect in the gap before it, on a key that none of the words use.
    if (!last || this.chance(0.4)) return;
    const used = this.obstacles.filter((item) => item.state === "waiting").map((item) => item.word).join("");
    const free = ALPHABET.filter((key) => !used.includes(key) && this.treats.every((treat) => treat.key !== key));
    if (free.length === 0) return;
    const roll = this.options.random();
    this.treats.push({
      kind: roll < 0.5 ? "fish" : roll < 0.8 ? "coin" : roll < 0.95 ? "flag" : "heart",
      key: this.pick(free),
      x: x - SPACING / 2,
    });
  }

  protected key(char: string) {
    const obstacle = this.active;
    if (obstacle && obstacle.x < this.view.w + 40 && obstacle.word[obstacle.typed] === char) {
      obstacle.typed += 1;
      this.correct();
      this.onSound("type");
      if (obstacle.typed === obstacle.word.length) this.clear(obstacle);
      return;
    }
    const treat = this.treats.find((item) => item.key === char && item.x < this.view.w);
    if (treat) this.collect(treat);
    else this.wrong();
  }

  private collect(treat: Treat) {
    const y = this.groundY - 96;
    this.correct();
    this.treats = this.treats.filter((other) => other !== treat);
    this.burst(treat.x, y, "#fde047", 12);
    if (treat.kind === "heart") {
      this.gainLife(treat.x, y);
      return;
    }
    this.onSound("collect");
    if (treat.kind === "coin") {
      this.coins += 1;
      this.award(10, treat.x, y);
    } else if (treat.kind === "flag") {
      this.count("flags");
      this.award(50, treat.x, y);
    } else {
      this.count("fish");
      this.fishCaught += 1;
      this.award(20, treat.x, y);
      if (this.fishCaught % FISH_PER_HEART === 0) this.gainLife(this.pipX, y - 30);
    }
  }

  private clear(obstacle: Obstacle) {
    obstacle.state = "cleared";
    this.award(obstacle.word.length * 10, obstacle.x, this.groundY - 70);
    this.count("obstacles");
    if (obstacle.kind !== "iceball") this.cleared += 1;
    // Cracks are jumped over when they arrive; everything else gets a snowball now.
    if (obstacle.kind === "crack") return;
    this.throwing = 0.3;
    this.onSound("snowball");
    this.snowballs.push({ x: this.pipX + 20, y: this.groundY - 40, target: obstacle });
  }

  protected step(dt: number) {
    const bossFight = this.boss !== null && this.boss.x < this.view.w;
    const move = this.speed * dt;
    this.distance += bossFight ? move * 0.35 : move;
    this.jump = Math.max(this.jump - dt / JUMP_SECONDS, 0);
    this.throwing = Math.max(this.throwing - dt, 0);
    for (const treat of this.treats) treat.x -= move;
    this.treats = this.treats.filter((treat) => treat.x > this.pipX - 10);

    for (const obstacle of this.obstacles) {
      obstacle.x -= move;
      const gap = obstacle.x - this.pipX;
      if (obstacle.state === "cleared" && obstacle.kind === "crack") {
        // Take off so the top of the jump is right above the crack.
        if (this.jump === 0 && gap > 0 && gap < (this.speed * JUMP_SECONDS) / 2) {
          this.jump = 1;
          this.onSound("jump");
        }
      } else if (obstacle.state === "waiting" && gap < 28) {
        obstacle.state = "hit";
        if (obstacle.kind !== "iceball") this.cleared += 1;
        this.burst(this.pipX, this.groundY - 20, "#ffffff", 24);
        this.loseLife();
        if (this.outcome) return;
      }
    }

    for (const ball of this.snowballs) ball.x += 760 * dt;
    for (const ball of this.snowballs.filter((item) => item.x >= item.target.x)) {
      this.burst(ball.target.x, this.groundY - 34, "#e0f2fe", 26, 160);
      this.obstacles = this.obstacles.filter((obstacle) => obstacle !== ball.target);
      this.snowballs = this.snowballs.filter((other) => other !== ball);
      if (ball.target.kind === "iceball") this.hitBoss();
      if (this.outcome) return;
    }
    this.obstacles = this.obstacles.filter((obstacle) => obstacle.x > -80);
    this.moveOn(dt, move);
  }

  /** Decides what comes next: another obstacle, the boss, or the finish flag. */
  private moveOn(dt: number, move: number) {
    const lastX = this.obstacles.at(-1)?.x ?? this.pipX;
    const nextX = Math.max(lastX + SPACING, this.view.w + 50);
    if (this.boss) {
      this.boss.x = Math.max(this.boss.x - move * 2, this.view.w - 84);
      this.boss.flash = Math.max(this.boss.flash - dt, 0);
      const waiting = this.obstacles.filter((obstacle) => obstacle.state === "waiting");
      const room = waiting.every((obstacle) => obstacle.x < this.boss!.x - SPACING);
      if (this.boss.x <= this.view.w - 84 && (waiting.length === 0 || room)) {
        this.addObstacle(this.boss.x - 40, "iceball");
      }
    } else if (this.finishX !== null) {
      this.finishX -= move;
      if (this.finishX <= this.pipX + 20) this.win();
    } else if (this.toSpawn > 0) {
      if (lastX < this.view.w) this.addObstacle(nextX);
    } else if (this.obstacles.every((obstacle) => obstacle.state !== "waiting")) {
      if (this.hasBoss) {
        this.boss = { hp: this.bossHp, max: this.bossHp, x: this.view.w + 140, flash: 0 };
        this.announce("Boss: Grumble the Yeti!");
        this.onSound("boss");
      } else this.finishStage();
    }
  }

  private hitBoss() {
    const { boss } = this;
    if (!boss) return;
    boss.hp -= 1;
    boss.flash = 0.25;
    this.burst(boss.x, this.groundY - 70, "#ffffff", 30, 160);
    if (boss.hp > 0) return;
    this.award(200, boss.x, this.groundY - 120);
    this.coins += 10;
    this.count("bosses");
    this.onSound("explode");
    this.burst(boss.x, this.groundY - 60, "#a5b4fc", 60, 160);
    this.obstacles = this.obstacles.filter((obstacle) => obstacle.kind !== "iceball");
    this.boss = null;
    this.finishStage();
  }

  private finishStage() {
    if (this.endless) {
      this.stage += 1;
      this.coins += 3;
      this.beginStage();
      this.onSound("power");
    } else this.finishX = this.pipX + Math.min(260, this.view.w * 0.6);
  }

  idle(dt: number) {
    super.idle(dt);
    this.obstacles = []; // Just a walk: nothing to type on the menu.
    this.distance += 70 * dt;
  }

  // ---------- Drawing (flat version, for browsers without 3D) ----------

  protected paint(ctx: CanvasRenderingContext2D) {
    const { view, groundY, active } = this;
    this.paintScenery(ctx);
    for (const obstacle of this.obstacles) this.paintObstacle(ctx, obstacle);
    if (this.boss) this.paintBoss(ctx, this.boss);
    if (this.finishX !== null) flag(ctx, this.finishX, groundY + 6, 120, this.clock, "#22c55e");
    this.paintPenguin(ctx, this.pipX, groundY - Math.sin(this.jump * Math.PI) * 84);
    for (const ball of this.snowballs) {
      ellipse(ctx, ball.x, ball.y, 10, 10, "#cbd5e1");
      ellipse(ctx, ball.x - 1, ball.y - 1, 8.5, 8.5, "#ffffff");
    }

    for (const treat of this.treats) {
      const y = groundY - 128 + Math.sin(this.clock * 3 + treat.x * 0.02) * 6;
      if (treat.kind === "fish") fish(ctx, treat.x, y + 40, 20);
      if (treat.kind === "coin") coin(ctx, treat.x, y + 40, 14, this.clock);
      if (treat.kind === "heart") heart(ctx, treat.x, y + 38, 13);
      if (treat.kind === "flag") flag(ctx, treat.x - 8, y + 62, 40, this.clock, "#f59e0b");
      drawLabel(ctx, view.w, treat.key, 0, treat.x, y, { size: 19 });
    }
    for (const obstacle of this.obstacles) {
      if (obstacle.state !== "waiting" || obstacle.x > view.w + 40) continue;
      drawLabel(ctx, view.w, obstacle.word, obstacle.typed, obstacle.x, groundY + 64, { active: obstacle === active, size: 23 });
      if (obstacle === active) this.pointer(ctx, obstacle.x, groundY - 84);
    }

    const flakes = this.area.storm ? 110 : 50;
    for (let i = 0; i < flakes; i++) {
      const wind = this.area.storm ? 150 : 18;
      const drift = noise(i) * view.w - this.distance * (0.2 + noise(i + 50) * 0.5) - this.clock * wind;
      const x = ((drift % view.w) + view.w) % view.w;
      const y = (noise(i + 200) * view.h + this.clock * (28 + noise(i + 90) * 40)) % view.h;
      const size = 1.2 + noise(i + 7) * 1.6;
      ellipse(ctx, x, y, size, size, "rgba(255, 255, 255, 0.9)");
    }
  }

  private paintScenery(ctx: CanvasRenderingContext2D) {
    const { view, groundY, area } = this;
    fillSky(ctx, view.w, view.h, area.sky);
    if (area.aurora) {
      for (let i = 0; i < 50; i++) ellipse(ctx, noise(i) * view.w, noise(i + 20) * 190, 1.2, 1.2, "#ffffff");
      ["#4ade80", "#22d3ee", "#c084fc"].forEach((color, band) => {
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, 60 + band * 34);
        for (let x = 0; x <= view.w + 20; x += 20) ctx.lineTo(x, 60 + band * 34 + Math.sin(x * 0.008 + this.clock * 0.6 + band) * 28);
        for (let x = view.w + 20; x >= 0; x -= 20) ctx.lineTo(x, 150 + band * 34 + Math.sin(x * 0.01 + this.clock * 0.4 + band) * 28);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    } else {
      for (let i = 0; i < 4; i++) {
        const span = view.w + 240;
        cloud(ctx, ((((i * 310 + this.clock * 6 - this.distance * 0.04) % span) + span) % span) - 120, 46 + noise(i) * 70, 0.85, "rgba(255, 255, 255, 0.65)");
      }
    }
    glow(ctx, view.w * 0.8, 82, 28, area.sun);
    this.paintHills(ctx, 0.1, 210, 0.5);
    this.paintHills(ctx, 0.25, 130, 1);
    if (area.trees) {
      for (let i = Math.floor((this.distance * 0.55) / 130) - 1; i * 130 - this.distance * 0.55 < view.w + 130; i++) {
        const x = i * 130 - this.distance * 0.55 + noise(i) * 60;
        const size = 0.7 + noise(i + 4) * 0.6;
        for (let layer = 0; layer < 3; layer++) {
          const y = groundY - layer * 24 * size;
          polygon(ctx, [[x - (34 - layer * 8) * size, y], [x, y - 44 * size], [x + (34 - layer * 8) * size, y]], "#2f6f63");
          polygon(ctx, [[x - (13 - layer * 3) * size, y - 27 * size], [x, y - 44 * size], [x + (13 - layer * 3) * size, y - 27 * size]], "#ffffff");
        }
      }
    }

    // Ice shelf with a blue edge and floating ice in front of it
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, groundY, view.w, 34);
    ctx.fillStyle = area.ice;
    ctx.fillRect(0, groundY + 28, view.w, view.h);
    for (let i = Math.floor(this.distance / 90) - 1; i * 90 - this.distance < view.w + 60; i++) {
      const x = i * 90 - this.distance;
      polygon(ctx, [[x, groundY + 28], [x + 46, groundY + 28], [x + 24, groundY + 42 + noise(i) * 12]], "#f8fafc");
      roundBox(ctx, x + noise(i + 3) * 40, groundY + 84 + noise(i + 8) * 8, 44, 5, 2, "rgba(255, 255, 255, 0.8)");
    }
  }

  /** One mountain range; slower ones look further away. */
  private paintHills(ctx: CanvasRenderingContext2D, speed: number, height: number, alpha: number) {
    const { view, groundY, area } = this;
    const offset = this.distance * speed;
    ctx.globalAlpha = alpha;
    for (let i = Math.floor(offset / 190) - 1; i * 190 - offset < view.w + 190; i++) {
      const x = i * 190 - offset;
      const size = height * (0.6 + noise(i + speed * 100) * 0.5);
      const peak = groundY - size;
      polygon(ctx, [[x - 140, groundY], [x, peak], [x + 140, groundY]], area.hills);
      polygon(ctx, [[x, peak], [x + 140, groundY], [x + 30, groundY]], "rgba(15, 23, 42, 0.08)");
      // The snow cap follows the slopes: 30% of the way down each side.
      polygon(
        ctx,
        [[x - 42, peak + size * 0.3], [x, peak], [x + 42, peak + size * 0.3], [x + 14, peak + size * 0.2], [x - 12, peak + size * 0.34]],
        "#ffffff",
      );
    }
    ctx.globalAlpha = 1;
  }

  private paintObstacle(ctx: CanvasRenderingContext2D, { kind, x }: Obstacle) {
    const y = this.groundY;
    if (kind === "crack") {
      ellipse(ctx, x, y + 14, 50, 13, "#0c4a6e");
      ellipse(ctx, x, y + 17, 42, 8, "#0ea5e9");
      ellipse(ctx, x + Math.sin(this.clock * 2) * 10, y + 16, 12, 3, "#7dd3fc");
    } else if (kind === "seal") {
      const bob = Math.sin(this.clock * 4) * 2;
      ellipse(ctx, x + 12, y - 12, 36, 17, "#64748b", 0.15);
      polygon(ctx, [[x + 42, y - 10], [x + 62, y - 26 + bob], [x + 58, y - 2]], "#64748b");
      ellipse(ctx, x - 14, y - 32 + bob, 17, 18, "#64748b");
      ellipse(ctx, x - 23, y - 27 + bob, 9, 7, "#cbd5e1");
      ellipse(ctx, x - 30, y - 30 + bob, 3, 2.5, "#171717");
      ellipse(ctx, x - 17, y - 37 + bob, 2.6, 2.8, "#171717");
    } else if (kind === "icicle") {
      polygon(ctx, [[x - 28, y + 4], [x - 14, y - 54], [x - 2, y + 4]], "#38bdf8");
      polygon(ctx, [[x - 12, y + 4], [x + 6, y - 78], [x + 22, y + 4]], "#7dd3fc");
      polygon(ctx, [[x - 4, y + 4], [x + 6, y - 78], [x + 6, y + 4]], "#e0f2fe");
      polygon(ctx, [[x + 12, y + 4], [x + 24, y - 42], [x + 36, y + 4]], "#0ea5e9");
    } else {
      const angle = this.clock * -5;
      ellipse(ctx, x, y - 24, 28, 28, "#93c5fd");
      ellipse(ctx, x - 3, y - 27, 23, 23, "#dbeafe");
      ellipse(ctx, x + Math.cos(angle) * 13, y - 24 + Math.sin(angle) * 13, 5, 5, "#93c5fd");
      ellipse(ctx, x - Math.cos(angle) * 11, y - 24 - Math.sin(angle) * 11, 4, 4, "#93c5fd");
    }
  }

  private paintBoss(ctx: CanvasRenderingContext2D, boss: Boss) {
    const y = this.groundY + 6;
    const { x } = boss;
    const stomp = Math.abs(Math.sin(this.clock * 3)) * 6;
    const fur = boss.flash > 0 ? "#fecaca" : "#e0e7ff";
    ellipse(ctx, x - 28, y - 6, 24, 12, "#a5b4fc");
    ellipse(ctx, x + 28, y - 6, 24, 12, "#a5b4fc");
    ellipse(ctx, x - 58, y - 88 - stomp * 2, 18, 42, fur, 0.5);
    ellipse(ctx, x + 58, y - 72, 18, 42, fur, -0.4);
    ellipse(ctx, x, y - 66 - stomp, 56, 62, fur);
    ellipse(ctx, x, y - 52 - stomp, 34, 38, "#f8fafc");
    ellipse(ctx, x, y - 122 - stomp, 42, 36, fur);
    for (const side of [-1, 1]) {
      polygon(ctx, [[x + side * 24, y - 148 - stomp], [x + side * 46, y - 176 - stomp], [x + side * 38, y - 138 - stomp]], "#a8a29e");
    }
    ellipse(ctx, x - 4, y - 118 - stomp, 29, 24, "#a5b4fc");
    for (const side of [-1, 1]) {
      ellipse(ctx, x - 4 + side * 11, y - 124 - stomp, 7, 8, "#ffffff");
      ellipse(ctx, x - 7 + side * 11, y - 123 - stomp, 3, 4, "#171717");
      polygon(ctx, [[x - 4 + side * 2, y - 130 - stomp], [x - 4 + side * 20, y - 140 - stomp], [x - 4 + side * 19, y - 133 - stomp]], "#4338ca");
    }
    roundBox(ctx, x - 18, y - 110 - stomp, 28, 9, 4, "#1e1b4b");
    for (const tooth of [-13, 0]) polygon(ctx, [[x + tooth, y - 110 - stomp], [x + tooth + 8, y - 110 - stomp], [x + tooth + 4, y - 102 - stomp]], "#ffffff");

    const width = Math.min(220, this.view.w * 0.5);
    const left = this.view.w / 2 - width / 2;
    roundBox(ctx, left, 12, width, 12, 6, "rgba(0, 0, 0, 0.4)");
    roundBox(ctx, left, 12, Math.max(width * (boss.hp / boss.max), 12), 12, 6, "#f43f5e");
  }

  private paintPenguin(ctx: CanvasRenderingContext2D, x: number, y: number) {
    const jumping = this.jump > 0;
    const cheer = this.outcome === "won" ? Math.abs(Math.sin(this.clock * 8)) * 24 : 0;
    const stride = jumping ? 0 : Math.sin(this.distance * 0.1);
    ctx.globalAlpha = 0.18;
    ellipse(ctx, x, this.groundY + 4, 24, 5, "#0f172a");
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(x, y - cheer);
    ctx.scale(1.15, 1.15);
    ellipse(ctx, -7 + stride * 6, 0, 9, 4, "#f97316");
    ellipse(ctx, 7 - stride * 6, 0, 9, 4, "#f97316");
    ctx.translate(0, -26);
    ctx.rotate(stride * 0.07 + (jumping ? -0.12 : 0));
    ellipse(ctx, 0, 0, 20, 27, "#1e293b");
    ellipse(ctx, 5, 5, 13, 19, "#ffffff");
    ellipse(ctx, 2, -28, 16, 15, "#1e293b");
    ellipse(ctx, 8, -27, 9, 9, "#ffffff");
    const blink = clamp(Math.abs(Math.sin(this.clock * 0.8)) * 30, 0.5, 3.4);
    ellipse(ctx, 10, -29, 2.6, blink, "#171717");
    ellipse(ctx, 5, -22, 3, 2, "#fda4af");
    polygon(ctx, [[15, -27], [28, -23], [15, -20]], "#f97316");
    // The wing swings forward for a throw and flaps in the air.
    const wing = this.throwing > 0 ? -1.9 + this.throwing * 3 : jumping || cheer > 0 ? 1.2 + Math.sin(this.clock * 20) * 0.3 : 0.35 + stride * 0.25;
    ellipse(ctx, -12, 0, 6, 16, "#0f172a", wing);
    roundBox(ctx, -13, -18, 28, 7, 3, "#ef4444");
    polygon(ctx, [[-13, -18], [-32, -15 + stride * 4], [-29, -6 + stride * 4], [-13, -12]], "#dc2626");
    // Woolly hat
    ellipse(ctx, 2, -40, 14, 8, "#2563eb");
    roundBox(ctx, -13, -40, 30, 6, 3, "#93c5fd");
    ellipse(ctx, 2, -49, 4.5, 4.5, "#ffffff");
    ctx.restore();
  }
}
