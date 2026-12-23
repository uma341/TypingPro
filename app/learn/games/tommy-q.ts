import { drawLabel, ellipse, fillSky, font, glow, polygon, roundBox } from "./art";
import { clamp, GameEngine, mix, type Difficulty, type RoundOptions, type View } from "./engine";
import { words } from "./words";

export type Yard = {
  name: string;
  sky: string[];
  grassA: string;
  grassB: string;
  house: string;
  roof: string;
  fence: string;
  light: string;
  pumpkins?: boolean;
  night?: boolean;
  storm?: boolean;
};

export const yards: Yard[] = [
  {
    name: "Sunny Backyard",
    sky: ["#38bdf8", "#fef08a"],
    grassA: "#4ade80",
    grassB: "#22c55e",
    house: "#fef3c7",
    roof: "#b45309",
    fence: "#f8fafc",
    light: "#fde047",
  },
  {
    name: "Pumpkin Patch",
    sky: ["#7c2d12", "#f97316", "#fde68a"],
    grassA: "#65a30d",
    grassB: "#4d7c0f",
    house: "#fed7aa",
    roof: "#7c2d12",
    fence: "#fef3c7",
    light: "#fed7aa",
    pumpkins: true,
  },
  {
    name: "Misty Woods",
    sky: ["#0f172a", "#134e4a"],
    grassA: "#15803d",
    grassB: "#166534",
    house: "#cbd5e1",
    roof: "#334155",
    fence: "#e2e8f0",
    light: "#99f6e4",
    night: true,
  },
  {
    name: "Full Moon Lawn",
    sky: ["#020617", "#1e1b4b", "#312e81"],
    grassA: "#166534",
    grassB: "#14532d",
    house: "#94a3b8",
    roof: "#1e293b",
    fence: "#e2e8f0",
    light: "#fef9c3",
    night: true,
    pumpkins: true,
  },
  {
    name: "Stormy Siege",
    sky: ["#1e1b4b", "#581c87", "#7e22ce"],
    grassA: "#1e3a2f",
    grassB: "#14532d",
    house: "#a78bfa",
    roof: "#312e81",
    fence: "#f1f5f9",
    light: "#e9d5ff",
    night: true,
    storm: true,
  },
];

export const TOMMY_LEVELS = yards.length * 3;
export const LANE_Y = [152, 232, 312, 392] as const;

const FENCE_X = 128;
const TOMMY_X = 82;
const MAX_PITCHES = 5;
const TRAVEL_SECONDS: Record<Difficulty, number> = { easy: 16, medium: 13.5, hard: 11.5 };
const LONGER: Record<Difficulty, Difficulty> = { easy: "medium", medium: "hard", hard: "hard" };

export type ZombieKind = "walker" | "runner" | "cone" | "boss";
export type ZombiePower = "freeze" | "repair" | "pitch";

export type Zombie = {
  kind: ZombieKind;
  word: string;
  typed: number;
  lane: 0 | 1 | 2 | 3;
  x: number;
  y: number;
  speed: number;
  shirt: string;
  power: ZombiePower | null;
  /** Flinch recoil when struck by a baseball. */
  flinch: number;
  /** 0 alive; 0..1 ragdoll tumble flying backward when knocked out! */
  knocked: number;
  seed: number;
};

export type Pitch = {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  t: number;
  mega?: boolean;
};

const SHIRTS = ["#3b82f6", "#a855f7", "#f59e0b", "#14b8a6", "#6366f1"];
const POWER_ICON: Record<ZombiePower, string> = { freeze: "❄️", repair: "💖", pitch: "⚾" };

/** Defend your house & backyard fence as Tommy Q with muzzle blasts, knockback & baseball pitches! */
export class TommyQ extends GameEngine {
  zombies: Zombie[] = [];
  target: Zombie | null = null;
  pitches: Pitch[] = [];
  lane: 0 | 1 | 2 | 3 = 1;
  tommyY: number = LANE_Y[1];
  swing = 0;
  muzzleFlash = 0;
  freeze = 0;
  bossHits = 0;
  bossMax = 1;

  private stage: number;
  private toSpawn = 0;
  private cleared = 0;
  private spawnIn = 0.8;
  private boss: Zombie | null = null;
  private bossDone = false;
  private megaPitches: number;

  constructor(view: View, options: RoundOptions) {
    super(view, options);
    const { fence = 0, pitches = 0 } = options.upgrades;
    this.lives = 3 + fence;
    this.maxLives = 5 + fence;
    this.megaPitches = Math.min(1 + pitches, MAX_PITCHES);
    this.stage = options.mode === "levels" ? options.level : 0;
    this.beginStage();
    this.spawnZombie(1, view.w * 0.78);
    this.spawnZombie(2, view.w * 0.92);
  }

  private get endless() {
    return this.options.mode !== "levels";
  }

  get yard() {
    return yards[Math.floor(this.stage / 3) % yards.length];
  }

  private get hasBoss() {
    return this.stage % 3 === 2;
  }

  private get quota() {
    return Math.min(10 + this.stage * 2, 26);
  }

  private get pace() {
    return this.paceAt(this.stage, 0.03);
  }

  get status() {
    const chill = this.freeze > 0 ? ` · ❄️ ${Math.ceil(this.freeze)}s` : "";
    return `${this.yard.name} · ⚾ ${this.megaPitches} Mega${chill}`;
  }

  get progress() {
    if (this.endless) return null;
    const total = this.quota + (this.hasBoss ? this.bossMax : 0);
    return clamp((this.cleared + this.bossHits) / total, 0, 1);
  }

  get prompt() {
    const z = this.target ?? this.closest();
    return z ? z.word.slice(z.typed) : "";
  }

  get activeWord() {
    const z = this.target ?? this.closest();
    return z ? { word: z.word, typed: z.typed } : null;
  }

  get candidateKeys() {
    if (this.target) return [];
    return [...new Set(this.zombies.filter((z) => z.knocked === 0 && z.x < this.view.w + 25).map((z) => z.word[z.typed]).filter(Boolean))];
  }

  get specialLabel() {
    return "Mega pitch";
  }

  private beginStage() {
    this.toSpawn = this.quota;
    this.cleared = 0;
    this.boss = null;
    this.bossDone = !this.hasBoss;
    this.bossHits = 0;
    this.bossMax = 4 + Math.floor(Math.min(this.stage, 15) / 4);
    this.spawnIn = 0.8;
    this.announce(this.hasBoss ? `${this.yard.name}: Zombie King ahead!` : this.yard.name);
  }

  move(delta: -1 | 1) {
    if (this.outcome) return;
    this.lane = clamp(this.lane + delta, 0, 3) as 0 | 1 | 2 | 3;
  }

  private closest(char?: string) {
    const candidates = this.zombies.filter(
      (z) => z.knocked === 0 && z.x < this.view.w + 25 && (char === undefined || z.word[z.typed] === char),
    );
    return candidates.sort(
      (a, b) => Number(a.lane !== this.lane) - Number(b.lane !== this.lane) || a.x - b.x,
    )[0];
  }

  protected key(char: string) {
    if (this.target && this.target.knocked > 0) this.target = null;
    if (!this.target) this.target = this.closest(char) ?? null;
    const z = this.target;
    if (!z || z.word[z.typed] !== char) {
      this.wrong();
      return;
    }
    this.lane = z.lane;
    z.typed += 1;
    z.flinch = 1;
    // Physical knockback on every direct baseball strike!
    z.x = Math.min(z.x + (z.kind === "boss" ? 5 : 10), this.view.w - 24);
    this.swing = 1;
    this.muzzleFlash = 1;
    this.correct();
    this.onSound("toss");
    this.pitches.push({ fromX: TOMMY_X + 22, fromY: this.tommyY - 10, toX: z.x, toY: z.y - 16, t: 0 });
    this.burst(TOMMY_X + 34, this.tommyY - 12, "#fde047", 5, 40);
    this.burst(z.x, z.y - 14, "#bef264", 6, 110);
    if (z.typed >= z.word.length) this.knockout(z);
  }

  private knockout(z: Zombie) {
    if (this.target === z) this.target = null;
    this.award(z.word.length * 14 + (z.kind === "cone" ? 25 : 0), z.x, z.y - 38);
    this.onSound("bonk");
    this.bump(0.24);
    this.ring(z.x, z.y - 16, "#fde047", 2.4, false);
    if (z.kind === "boss") {
      this.hitBoss(z);
      return;
    }
    this.sendFlying(z);
    this.fastballNext();
    if (z.power === "freeze") {
      this.freeze = 7;
      this.popup("Chilled!", z.x, z.y - 24);
      this.ring(z.x, z.y - 16, "#38bdf8", 3.2, true);
      this.onSound("power");
    } else if (z.power === "repair") {
      this.gainLife(z.x, z.y - 24);
    } else if (z.power === "pitch") {
      this.megaPitches = Math.min(this.megaPitches + 1, MAX_PITCHES);
      this.popup("+1 Mega Pitch", z.x, z.y - 24);
      this.onSound("power");
    }
  }

  private fastballNext() {
    const power = this.options.upgrades.fastball ?? 0;
    const next = this.closest();
    if (!next || power === 0 || next.kind === "boss" || next.typed > 0) return;
    next.typed = Math.min(power, next.word.length - 1);
    next.flinch = 1;
    this.pitches.push({ fromX: TOMMY_X + 22, fromY: this.tommyY - 10, toX: next.x, toY: next.y - 16, t: 0 });
  }

  private hitBoss(boss: Zombie) {
    this.bossHits += 1;
    this.bump(0.45);
    this.ring(boss.x, boss.y - 20, "#f97316", 3.5, false);
    this.burst(boss.x, boss.y - 20, "#a3e635", 28, 160);
    this.burst(boss.x, boss.y - 20, "#fb923c", 18, 160);
    boss.x = Math.min(boss.x + 62, this.view.w - 70);
    if (this.bossHits < this.bossMax) {
      boss.word = this.pick(words[LONGER[this.options.difficulty]].filter((w) => w !== boss.word));
      boss.typed = 0;
      boss.lane = (boss.lane === 1 ? 2 : 1) as 0 | 1 | 2 | 3;
      boss.y = LANE_Y[boss.lane];
      return;
    }
    this.award(250, boss.x, boss.y - 36);
    this.coins += 12;
    this.count("bosses");
    this.onSound("explode");
    this.bump(0.7);
    for (let i = 0; i < 4; i++) {
      this.burst(boss.x + (i - 1.5) * 26, boss.y - 24, i % 2 ? "#fbbf24" : "#84cc16", 26, 170);
    }
    boss.knocked = 0.01;
    this.target = null;
    this.boss = null;
    this.bossDone = true;
  }

  /** Launches a defeated zombie tumbling backward in the air! */
  private sendFlying(z: Zombie) {
    z.knocked = 0.01;
    this.burst(z.x, z.y - 16, "#84cc16", 18, 150);
    this.burst(z.x, z.y - 16, z.shirt, 12, 150);
    this.burst(z.x, z.y - 16, "#fde047", 10, 120);
    if (this.target === z) this.target = null;
    this.count("zombies");
    this.cleared += 1;
    if (this.cleared % 3 === 0) this.coins += 1;
  }

  special() {
    if (this.outcome || this.megaPitches <= 0) return;
    const regular = this.zombies.filter((z) => z.knocked === 0 && z.kind !== "boss" && z.x < this.view.w);
    if (regular.length === 0 && !this.boss) return;
    this.megaPitches -= 1;
    this.count("megas");
    this.muzzleFlash = 1;
    this.swing = 1;
    this.bump(0.65);
    this.announce("MEGA PITCH!");
    this.onSound("explode");
    for (let l = 0; l < 4; l++) {
      this.pitches.push({
        fromX: TOMMY_X + 22,
        fromY: LANE_Y[l] - 10,
        toX: this.view.w - 20,
        toY: LANE_Y[l] - 10,
        t: 0,
        mega: true,
      });
    }
    for (const z of regular) {
      this.award(25, z.x, z.y - 30);
      this.sendFlying(z);
    }
    if (this.boss) this.hitBoss(this.boss);
  }

  private freeWords(pool: string[]) {
    const taken = new Set(this.zombies.filter((z) => z.knocked === 0).map((z) => z.word[z.typed]));
    return pool.filter((w) => !taken.has(w[0]));
  }

  private spawnZombie(forcedLane?: 0 | 1 | 2 | 3, forcedX?: number) {
    const { difficulty, random } = this.options;
    const roll = random();
    const kind: ZombieKind = roll < 0.56 ? "walker" : roll < 0.8 ? "runner" : "cone";
    const poolSource =
      kind === "runner" ? words.easy : kind === "cone" ? words[LONGER[difficulty]] : words[difficulty];
    const free = this.freeWords(poolSource);
    if (free.length === 0) return;

    const lane = (forcedLane ?? Math.floor(random() * 4)) as 0 | 1 | 2 | 3;
    const baseSpeed =
      ((this.view.w - FENCE_X) / TRAVEL_SECONDS[difficulty]) * (1 + this.stage * (this.endless ? 0.045 : 0.024));
    const speed = baseSpeed * (kind === "runner" ? 1.28 : kind === "cone" ? 0.78 : 0.95 + random() * 0.16);
    const pRoll = random();
    const power: ZombiePower | null = pRoll < 0.05 ? "freeze" : pRoll < 0.09 ? "repair" : pRoll < 0.13 ? "pitch" : null;

    this.zombies.push({
      kind,
      word: this.pick(free),
      typed: 0,
      lane,
      x: forcedX ?? this.view.w + 36,
      y: LANE_Y[lane],
      speed,
      shirt: this.pick(SHIRTS),
      power,
      flinch: 0,
      knocked: 0,
      seed: random() * 12,
    });
    if (!this.endless && this.toSpawn > 0) this.toSpawn -= 1;
  }

  private spawnBoss() {
    const free = this.freeWords(words[LONGER[this.options.difficulty]]);
    const word = this.pick(free.length ? free : words.hard);
    const boss: Zombie = {
      kind: "boss",
      word,
      typed: 0,
      lane: 1,
      x: this.view.w + 48,
      y: LANE_Y[1],
      speed: 22 + this.stage * 1.1,
      shirt: "#7c3aed",
      power: null,
      flinch: 0,
      knocked: 0,
      seed: 0,
    };
    this.boss = boss;
    this.zombies.push(boss);
    this.onSound("boss");
    this.bump(0.45);
    this.announce("ZOMBIE KING!");
  }

  update(dt: number) {
    super.update(dt);
    this.tommyY = mix(this.tommyY, LANE_Y[this.lane], 1 - Math.exp(-dt * 15));
    this.swing = Math.max(this.swing - dt * 5.5, 0);
    this.muzzleFlash = Math.max(this.muzzleFlash - dt * 11, 0);
    for (const p of this.pitches) {
      p.t += dt * (p.mega ? 3.4 : 7.0);
      if (Math.random() < 0.65) {
        this.particles.push({
          x: mix(p.fromX, p.toX, p.t),
          y: mix(p.fromY, p.toY, p.t),
          vx: -30,
          vy: (Math.random() - 0.5) * 20,
          gravity: 10,
          life: 0.2,
          color: p.mega ? "#fde047" : "#ffffff",
          size: p.mega ? 4.5 : 2.5,
        });
      }
    }
    this.pitches = this.pitches.filter((p) => p.t < 1);
  }

  protected step(dt: number) {
    this.freeze = Math.max(this.freeze - dt, 0);
    const slowFactor = this.freeze > 0 ? 0.35 : 1;

    const alive = this.zombies.filter((z) => z.knocked === 0);
    this.spawnIn -= dt;
    if (this.spawnIn <= 0) {
      if (this.endless || this.toSpawn > 0) {
        this.spawnZombie();
        const letters = { easy: 3.5, medium: 5.5, hard: 7.5 }[this.options.difficulty];
        this.spawnIn = clamp((letters / this.pace) * 0.9, 0.85, 3.0);
      } else if (!this.boss && !this.bossDone && alive.length === 0) {
        this.spawnBoss();
        this.spawnIn = 3.2;
      } else if (this.boss && alive.length < 3) {
        this.spawnZombie();
        this.spawnIn = 3.8;
      }
    }

    for (const z of [...this.zombies]) {
      z.flinch = Math.max(z.flinch - dt * 6, 0);
      if (z.knocked > 0) {
        z.knocked += dt * 2.1;
        z.x += 230 * dt;
        if (z.knocked >= 1) this.zombies = this.zombies.filter((other) => other !== z);
        continue;
      }
      z.x -= z.speed * slowFactor * dt;
      if (z.x <= FENCE_X + (z.kind === "boss" ? 20 : 0)) {
        // Fence splinter particles + shake + zombie attack growl!
        this.onSound("zombie");
        this.burst(FENCE_X, z.y - 12, this.yard.fence, 18, 220);
        this.ring(FENCE_X, z.y - 12, "#f43f5e", 2.2, false);
        if (z.kind === "boss") {
          z.x += 120;
          this.loseLife();
        } else {
          this.zombies = this.zombies.filter((other) => other !== z);
          if (this.target === z) this.target = null;
          this.loseLife();
        }
      }
    }

    if (this.endless && this.cleared > 0 && this.cleared % 16 === 0 && !this.boss) {
      this.stage += 1;
      this.announce(this.yard.name);
      this.cleared += 1;
    }

    if (!this.endless && this.toSpawn === 0 && this.bossDone && this.zombies.filter((z) => z.knocked === 0).length === 0) {
      this.win();
    }
  }

  idle(dt: number) {
    super.idle(dt);
    for (const z of this.zombies) {
      z.x -= 28 * dt;
      if (z.x < FENCE_X + 60) z.x = this.view.w + 30;
    }
  }

  // ---------- 2D Canvas fallback ----------

  protected paint(ctx: CanvasRenderingContext2D) {
    const { view, yard } = this;
    fillSky(ctx, view.w, 130, yard.sky);
    glow(ctx, view.w * 0.82, 56, 26, yard.light);

    // Suburban house silhouette on the left
    roundBox(ctx, 0, 52, 74, 82, 4, yard.house);
    polygon(ctx, [[-8, 56], [38, 16], [84, 56]], yard.roof);
    roundBox(ctx, 18, 72, 24, 24, 3, "#fde047");

    const lawnTop = 112;
    const laneH = (view.h - lawnTop) / 4;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? yard.grassA : yard.grassB;
      ctx.fillRect(0, lawnTop + i * laneH, view.w, laneH + 2);
      if (i === this.lane) {
        ctx.fillStyle = "rgba(217, 255, 103, 0.16)";
        ctx.fillRect(0, lawnTop + i * laneH, view.w, laneH);
      }
    }

    for (let y = lawnTop; y < view.h; y += 26) {
      roundBox(ctx, FENCE_X - 6, y, 12, 22, 3, yard.fence);
    }

    this.paintTommy(ctx, TOMMY_X, this.tommyY);

    const sorted = [...this.zombies].sort((a, b) => a.lane - b.lane);
    for (const z of sorted) this.paintZombie(ctx, z);

    for (const p of this.pitches) {
      const x = mix(p.fromX, p.toX, p.t);
      const y = mix(p.fromY, p.toY, p.t) - Math.sin(p.t * Math.PI) * (p.mega ? 18 : 26);
      ellipse(ctx, x, y, p.mega ? 12 : 7, p.mega ? 12 : 7, p.mega ? "#fde047" : "#ffffff");
      if (!p.mega) ellipse(ctx, x, y, 3, 3, "#e11d48");
    }

    const drawZ = (z: Zombie) => {
      if (z.knocked > 0) return;
      const active = z === this.target;
      drawLabel(ctx, view.w, z.word, z.typed, z.x, z.y + 24, {
        active,
        danger: z.kind === "boss" || z.kind === "runner",
        shake: active ? this.wrongFlash : 0,
        size: z.kind === "boss" ? 24 : 18,
      });
      if (z.power) {
        ctx.font = font(18, "display");
        ctx.textAlign = "center";
        ctx.fillText(POWER_ICON[z.power], z.x + 28, z.y - 38);
      }
    };
    for (const z of this.zombies) if (z !== this.target) drawZ(z);
    if (this.target) drawZ(this.target);

    if (this.boss) {
      const width = Math.min(220, view.w * 0.5);
      const left = view.w / 2 - width / 2;
      roundBox(ctx, left, 12, width, 12, 6, "rgba(0,0,0,0.5)");
      roundBox(ctx, left, 12, Math.max(width * (1 - this.bossHits / this.bossMax), 12), 12, 6, "#f97316");
    }
  }

  private paintTommy(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.save();
    ctx.translate(x, y);
    roundBox(ctx, -10, -28, 20, 26, 7, "#ef4444");
    ellipse(ctx, 0, -40, 13, 13, "#fde68a");
    ellipse(ctx, 2, -49, 15, 5, "#2563eb");
    ellipse(ctx, 0, -52, 11, 6, "#2563eb");
    ellipse(ctx, 5, -40, 2.2, 2.2, "#171717");
    ctx.rotate(-this.swing * 0.35);
    roundBox(ctx, 8, -22, 22, 7, 3, "#d97706");
    if (this.muzzleFlash > 0) ellipse(ctx, 36, -18, 12 * this.muzzleFlash, 9 * this.muzzleFlash, "#fde047");
    ctx.restore();
  }

  private paintZombie(ctx: CanvasRenderingContext2D, z: Zombie) {
    const scale = z.kind === "boss" ? 1.5 : z.kind === "cone" ? 1.15 : 1;
    const hobble = Math.sin(this.clock * (z.kind === "runner" ? 10 : 6) + z.seed) * 4;
    const airY = z.knocked > 0 ? -Math.sin(z.knocked * Math.PI) * 90 : 0;
    ctx.save();
    ctx.translate(z.x, z.y + hobble + airY);
    if (z.knocked > 0) ctx.rotate(z.knocked * Math.PI * 2.2);
    ctx.scale(scale, scale);
    roundBox(ctx, -26, -24, 22, 7, 3, "#84cc16");
    roundBox(ctx, -11, -30, 22, 28, 6, z.shirt);
    ellipse(ctx, 0, -42, 13, 13, z.flinch > 0.3 ? "#fef08a" : "#a3e635");
    ellipse(ctx, -5, -43, 3.5, 3.5, "#fef08a");
    ellipse(ctx, -6, -43, 1.6, 1.6, "#171717");
    if (z.kind === "cone") {
      polygon(ctx, [[-11, -50], [0, -72], [11, -50]], "#f97316");
      roundBox(ctx, -14, -52, 28, 5, 2, "#fb923c");
    } else if (z.kind === "boss") {
      ellipse(ctx, 0, -54, 14, 11, "#f97316");
      roundBox(ctx, -3, -68, 6, 8, 2, "#65a30d");
    }
    ctx.restore();
  }
}
