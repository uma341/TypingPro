import { drawLabel, ellipse, fillSky, font, glow, polygon, roundBox } from "./art";
import { clamp, GameEngine, mix, noise, type Difficulty, type RoundOptions, type View } from "./engine";
import { ALPHABET, words } from "./words";

export type Sector = { name: string; sky: string[]; planet: string; ring: string; boss: string };

export const sectors: Sector[] = [
  { name: "Moon Base", sky: ["#0b1026", "#1e1b4b", "#3b2a78"], planet: "#cbd5e1", ring: "#94a3b8", boss: "#f43f5e" },
  { name: "Asteroid Belt", sky: ["#0c0a1d", "#2a1a3d", "#5b3256"], planet: "#b45309", ring: "#f59e0b", boss: "#f97316" },
  { name: "Ice Nebula", sky: ["#031525", "#0c3a57", "#155e75"], planet: "#a5f3fc", ring: "#38bdf8", boss: "#0ea5e9" },
  { name: "Red Giant", sky: ["#1a0505", "#5f1412", "#9a3412"], planet: "#ef4444", ring: "#fdba74", boss: "#a855f7" },
  { name: "Toxic Cloud", sky: ["#04140c", "#14432a", "#3f6212"], planet: "#84cc16", ring: "#bef264", boss: "#65a30d" },
  { name: "Crystal Rift", sky: ["#14062b", "#4a1d75", "#a21caf"], planet: "#f0abfc", ring: "#e879f9", boss: "#d946ef" },
  { name: "Dark Matter", sky: ["#000000", "#111827", "#1f2937"], planet: "#374151", ring: "#6b7280", boss: "#64748b" },
  { name: "Galaxy Core", sky: ["#0a0a2e", "#312e81", "#be185d"], planet: "#fde047", ring: "#fb7185", boss: "#fbbf24" },
];
/** Every sector is a patrol level and a boss level. */
export const BLASTER_LEVELS = sectors.length * 2;

const COLORS = ["#fb7185", "#38bdf8", "#c084fc", "#fbbf24", "#34d399"];
const MAX_BOMBS = 5;
const TRAVEL_SECONDS: Record<Difficulty, number> = { easy: 15, medium: 13, hard: 12 };
const LONGER: Record<Difficulty, Difficulty> = { easy: "medium", medium: "hard", hard: "hard" };

type Power = "slow" | "repair" | "bomb";
export type Ship = {
  kind: "ship" | "missile" | "boss";
  word: string;
  typed: number;
  x: number;
  y: number;
  speed: number;
  color: string;
  power: Power | null;
};
type Laser = { fromX: number; x: number; y: number; life: number };

/** Enemy ships carry words; typing a word shoots its ship down. */
export class WordBlaster extends GameEngine {
  ships: Ship[] = [];
  target: Ship | null = null;
  lasers: Laser[] = [];
  playerX: number;
  /** Level in the campaign, or how far an endless run has come. */
  private stage: number;
  private toSpawn = 0;
  private spawnIn = 0.8;
  private lastLane = -1;
  private boss: Ship | null = null;
  bossHits = 0;
  bossMax = 1;
  private bossDone = false;
  private missileIn = 3;
  private bombs: number;
  slow = 0;
  private cleared = 0;

  constructor(view: View, options: RoundOptions) {
    super(view, options);
    const { hull = 0, bombs = 0 } = options.upgrades;
    this.lives = 3 + hull;
    this.maxLives = 5 + hull;
    this.bombs = Math.min(1 + bombs, MAX_BOMBS);
    this.playerX = view.w / 2;
    this.stage = options.mode === "levels" ? options.level : 0;
    this.beginStage();
  }

  private get endless() {
    return this.options.mode !== "levels";
  }

  get sector() {
    return sectors[Math.floor(this.stage / 2) % sectors.length];
  }

  private get hasBoss() {
    return this.stage % 2 === 1;
  }

  private get quota() {
    return Math.min(8 + this.stage, 20);
  }

  private get pace() {
    return this.paceAt(this.stage, 0.03);
  }

  get status() {
    const slow = this.slow > 0 ? ` · ⏳ ${Math.ceil(this.slow)}s` : "";
    return `${this.sector.name} · 💣 ${this.bombs}${slow}`;
  }

  get progress() {
    if (this.endless) return null;
    const total = this.quota + (this.hasBoss ? this.bossMax : 0);
    return clamp((this.cleared + this.bossHits) / total, 0, 1);
  }

  get prompt() {
    const ship = this.target ?? this.closest();
    return ship ? ship.word.slice(ship.typed) : "";
  }

  get activeWord() {
    const ship = this.target ?? this.closest();
    return ship ? { word: ship.word, typed: ship.typed } : null;
  }

  get candidateKeys() {
    if (this.target) return [];
    return [...new Set(this.ships.filter((s) => s.y > 0).map((s) => s.word[s.typed]).filter(Boolean))];
  }

  get specialLabel() {
    return "Smart bomb";
  }

  private beginStage() {
    this.toSpawn = this.quota;
    this.cleared = 0;
    this.bossDone = !this.hasBoss;
    this.bossHits = 0;
    this.bossMax = 3 + Math.floor(Math.min(this.stage, 15) / 4);
    this.spawnIn = 0.8;
    this.announce(this.hasBoss ? `${this.sector.name}: boss ahead` : this.sector.name);
  }

  private closest(char?: string) {
    return this.ships
      .filter((ship) => ship.y > 0 && (char === undefined || ship.word[ship.typed] === char))
      .sort((a, b) => Number(b.kind === "missile") - Number(a.kind === "missile") || b.y - a.y)[0];
  }

  protected key(char: string) {
    if (!this.target) this.target = this.closest(char) ?? null;
    let ship: Ship | null = this.target;
    if (ship && ship.word[ship.typed] !== char) {
      // Missiles can be shot without letting go of the current target.
      ship = this.ships.find((other) => other.kind === "missile" && other.word === char && other.y > 0) ?? null;
    }
    if (!ship) {
      this.wrong();
      return;
    }
    ship.typed += 1;
    this.correct();
    this.onSound("shoot");
    this.lasers.push({ fromX: this.playerX, x: ship.x, y: ship.y, life: 0.14 });
    this.burst(ship.x, ship.y, "#d9ff67", 4);
    if (ship.typed >= ship.word.length) this.complete(ship);
  }

  private complete(ship: Ship) {
    if (this.target === ship) this.target = null;
    this.award(ship.word.length * 10, ship.x, ship.y - 24);
    if (ship.kind === "boss") {
      this.hitBoss(ship);
      return;
    }
    this.destroy(ship);
    this.zapNext();
    if (ship.power === "bomb") {
      this.bombs = Math.min(this.bombs + 1, MAX_BOMBS);
      this.popup("+1 bomb", ship.x, ship.y);
    } else if (ship.power === "slow") {
      this.slow = 8;
      this.popup("Slow motion", ship.x, ship.y);
    } else if (ship.power === "repair") this.gainLife(ship.x, ship.y);
    if (ship.power) this.onSound("power");
  }

  /** The laser upgrade: each kill also shoots letters off the next closest ship. */
  private zapNext() {
    const next = this.closest();
    const power = this.options.upgrades.laser ?? 0;
    if (!next || power === 0 || next.kind !== "ship" || next.typed > 0) return;
    next.typed = Math.min(power, next.word.length - 1);
    this.lasers.push({ fromX: this.playerX, x: next.x, y: next.y, life: 0.14 });
  }

  private hitBoss(boss: Ship) {
    this.bossHits += 1;
    this.burst(boss.x, boss.y, boss.color, 30);
    this.onSound("explode");
    if (this.bossHits < this.bossMax) {
      boss.word = this.bossWord(boss.word);
      boss.typed = 0;
      return;
    }
    this.award(200, boss.x, boss.y);
    this.coins += 10;
    this.count("bosses");
    for (let i = 0; i < 4; i++) this.burst(boss.x + (i - 1.5) * 34, boss.y, i % 2 ? boss.color : "#fde047", 26);
    this.ships = [];
    this.target = null;
    this.boss = null;
    this.bossDone = true;
  }

  private destroy(ship: Ship) {
    this.burst(ship.x, ship.y, ship.color, 22);
    this.burst(ship.x, ship.y, "#fde047", 10);
    this.onSound("explode");
    this.count("ships");
    this.remove(ship);
    if (ship.kind === "ship") {
      this.cleared += 1;
      if (this.cleared % 3 === 0) this.coins += 1;
    }
  }

  private remove(ship: Ship) {
    this.ships = this.ships.filter((other) => other !== ship);
    if (this.target === ship) this.target = null;
  }

  /** The smart bomb clears everything on screen except a boss. */
  special() {
    if (this.outcome) return;
    const caught = this.ships.filter((ship) => ship.kind !== "boss" && ship.y > 0);
    if (this.bombs === 0 || caught.length === 0) return;
    this.bombs -= 1;
    this.count("bombs");
    this.announce("Boom!");
    for (const ship of caught) {
      this.award(20, ship.x, ship.y);
      this.destroy(ship);
    }
  }

  private bossWord(previous?: string) {
    return this.pick(words[LONGER[this.options.difficulty]].filter((word) => word !== previous));
  }

  /** Words whose first letter no other ship is using, so a key always means one ship. */
  private freeWords(pool: string[]) {
    const taken = new Set(this.ships.map((ship) => ship.word[ship.typed]));
    return pool.filter((word) => !taken.has(word[0]));
  }

  private spawnShip() {
    const { difficulty, random } = this.options;
    const free = this.freeWords(words[difficulty]);
    if (free.length === 0) return;
    const lanes = Math.max(2, Math.floor((this.view.w - 30) / 140));
    let lane = Math.floor(random() * lanes);
    if (lane === this.lastLane) lane = (lane + 1) % lanes;
    this.lastLane = lane;
    const roll = random();
    this.ships.push({
      kind: "ship",
      word: this.pick(free),
      typed: 0,
      x: 15 + ((lane + 0.5) * (this.view.w - 30)) / lanes,
      y: -24,
      speed: (400 / TRAVEL_SECONDS[difficulty]) * (1 + this.stage * (this.endless ? 0.05 : 0.02)) * (0.9 + random() * 0.2),
      color: this.pick(COLORS),
      power: roll < 0.05 ? "slow" : roll < 0.09 ? "repair" : roll < 0.12 ? "bomb" : null,
    });
    this.toSpawn -= 1;
  }

  private spawnBoss() {
    this.boss = { kind: "boss", word: this.bossWord(), typed: 0, x: this.view.w / 2, y: -60, speed: 60, color: this.sector.boss, power: null };
    this.ships.push(this.boss);
    this.missileIn = 4;
    this.announce("Boss!");
    this.onSound("boss");
  }

  private spawnMissile(boss: Ship) {
    const free = this.freeWords(ALPHABET);
    if (free.length === 0) return;
    this.ships.push({
      kind: "missile",
      word: this.pick(free),
      typed: 0,
      x: clamp(boss.x + (this.options.random() - 0.5) * this.view.w * 0.5, 30, this.view.w - 30),
      y: boss.y + 30,
      speed: 300 / (TRAVEL_SECONDS[this.options.difficulty] * 0.6),
      color: "#fb923c",
      power: null,
    });
  }

  protected step(dt: number) {
    this.spawnIn -= dt;
    this.slow = Math.max(this.slow - dt, 0);
    for (const laser of this.lasers) laser.life -= dt;
    this.lasers = this.lasers.filter((laser) => laser.life > 0);
    const aimX = this.target?.x ?? this.view.w / 2;
    this.playerX = mix(this.playerX, clamp(aimX, 50, this.view.w - 50), 1 - Math.exp(-dt * 6));

    const letters = { easy: 3, medium: 5, hard: 8 }[this.options.difficulty];
    if (this.toSpawn > 0) {
      // Never leave the sky empty: a fast typist gets the next ship right away.
      if (this.spawnIn <= 0 || (this.ships.length === 0 && this.spawnIn < letters / this.pace - 0.7)) {
        this.spawnShip();
        this.spawnIn = letters / this.pace;
      }
    } else if (this.ships.length === 0) {
      if (!this.bossDone) this.spawnBoss();
      else if (this.endless) {
        this.stage += 1;
        this.beginStage();
      } else {
        this.win();
        return;
      }
    }
    if (this.boss) {
      this.missileIn -= dt;
      if (this.missileIn <= 0) {
        this.spawnMissile(this.boss);
        this.missileIn = { easy: 6, medium: 4.5, hard: 3.5 }[this.options.difficulty];
      }
    }

    const speed = this.slow > 0 ? 0.4 : 1;
    for (const ship of this.ships) {
      if (ship.kind === "boss") {
        // Bosses stay high up and drift from side to side.
        ship.y = Math.min(ship.y + ship.speed * dt, 78);
        ship.x = this.view.w / 2 + Math.sin(this.clock * 0.5) * this.view.w * 0.2;
        continue;
      }
      ship.y += ship.speed * speed * dt;
      if (ship.y < this.view.h - 92) continue;
      this.burst(ship.x, ship.y, "#f43f5e", 26);
      this.remove(ship);
      if (ship.kind === "ship") this.cleared += 1;
      this.loseLife();
      if (this.outcome) return;
    }
  }

  idle(dt: number) {
    super.idle(dt);
    // A small patrol to look at on cards and menus.
    while (this.ships.length < 4) this.spawnShip();
    this.ships.forEach((ship, i) => {
      ship.x = this.view.w * (0.14 + i * 0.24) + Math.sin(this.clock + i) * 14;
      ship.y = 90 + (i % 2) * 110 + Math.cos(this.clock * 1.3 + i) * 12;
    });
    this.playerX = this.view.w / 2 + Math.sin(this.clock * 0.6) * this.view.w * 0.2;
  }

  // ---------- Drawing (flat version, for browsers without 3D) ----------

  protected paint(ctx: CanvasRenderingContext2D) {
    const { view, sector } = this;
    fillSky(ctx, view.w, view.h, sector.sky);
    for (let i = 0; i < 90; i++) {
      const depth = 0.3 + noise(i + 300) * 0.7;
      const y = (noise(i + 100) * view.h + this.clock * 34 * depth) % view.h;
      ctx.globalAlpha = depth * (0.6 + Math.sin(this.clock * 2 + i) * 0.3);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(noise(i) * view.w, y, depth * 2.4, depth * 2.4 + depth * depth * 5);
    }
    ctx.globalAlpha = 0.13;
    ellipse(ctx, view.w * 0.25, 150, 230, 80, sector.ring, -0.3);
    ellipse(ctx, view.w * 0.7, 300, 260, 70, sector.planet, 0.35);
    ctx.globalAlpha = 1;
    const planetX = view.w * 0.84;
    glow(ctx, planetX, 92, 40, sector.planet);
    ellipse(ctx, planetX - 12, 82, 8, 6, "rgba(0, 0, 0, 0.15)");
    ellipse(ctx, planetX + 14, 102, 11, 8, "rgba(0, 0, 0, 0.12)");
    ctx.strokeStyle = sector.ring;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(planetX, 92, 66, 12, -0.35, -0.35, Math.PI + 0.35);
    ctx.stroke();

    // Shield over the player, one ring per point of health (up to three shown).
    for (let i = 0; i < Math.min(this.lives, 3); i++) {
      ctx.strokeStyle = `rgba(125, 211, 252, ${0.6 - i * 0.17})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(view.w / 2, view.h + 8, view.w * 0.56, 88 - i * 9, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }

    for (const laser of this.lasers) {
      ctx.globalAlpha = clamp(laser.life * 8, 0, 1);
      for (const [width, color] of [[8, "#4ade80"], [3, "#f7fee7"]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        ctx.moveTo(laser.fromX, view.h - 62);
        ctx.lineTo(laser.x, laser.y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    this.paintPlayer(ctx);

    for (const ship of this.ships) {
      if (ship.kind === "boss") this.paintBoss(ctx, ship);
      else if (ship.kind === "missile") this.paintMissile(ctx, ship);
      else this.paintShip(ctx, ship);
    }
    // The locked word is drawn last so nothing covers it.
    for (const ship of this.ships) if (ship !== this.target) this.paintLabel(ctx, ship);
    if (this.target) this.paintLabel(ctx, this.target);
    if (this.slow > 0) {
      ctx.fillStyle = "rgba(125, 211, 252, 0.1)";
      ctx.fillRect(0, 0, view.w, view.h);
    }
  }

  private paintLabel(ctx: CanvasRenderingContext2D, ship: Ship) {
    const below = ship.kind === "boss" ? 70 : ship.kind === "missile" ? 0 : 34;
    drawLabel(ctx, this.view.w, ship.word, ship.typed, ship.x, ship.y + below, {
      active: ship === this.target,
      danger: ship.kind === "missile",
      size: ship.kind === "boss" ? 24 : 19,
    });
  }

  private paintShip(ctx: CanvasRenderingContext2D, ship: Ship) {
    const { x, y } = ship;
    // Longer words come in bigger ships.
    const s = 0.85 + Math.min(ship.word.length, 9) * 0.05;
    const flame = 9 + noise(Math.floor(this.clock * 20) + x) * 6;
    ellipse(ctx, x - 9 * s, y - 14 * s, 3.5 * s, flame * s, "#fb923c");
    ellipse(ctx, x + 9 * s, y - 14 * s, 3.5 * s, flame * s, "#fb923c");
    polygon(ctx, [[x - 30 * s, y - 14 * s], [x - 8 * s, y - 8 * s], [x - 8 * s, y + 8 * s], [x - 24 * s, y + 4 * s]], ship.color);
    polygon(ctx, [[x + 30 * s, y - 14 * s], [x + 8 * s, y - 8 * s], [x + 8 * s, y + 8 * s], [x + 24 * s, y + 4 * s]], ship.color);
    polygon(ctx, [[x - 11 * s, y - 14 * s], [x + 11 * s, y - 14 * s], [x + 7 * s, y + 8 * s], [x, y + 19 * s], [x - 7 * s, y + 8 * s]], "#e2e8f0");
    ellipse(ctx, x, y, 5 * s, 7 * s, "#1e1b4b");
    ellipse(ctx, x - 1.5 * s, y - 2 * s, 1.6 * s, 2.4 * s, "#7dd3fc");
    if (ship.power) {
      const color = { slow: "#38bdf8", repair: "#f43f5e", bomb: "#fbbf24" }[ship.power];
      ctx.globalAlpha = 0.35 + Math.sin(this.clock * 6) * 0.15;
      ellipse(ctx, x, y, 40, 30, color);
      ctx.globalAlpha = 1;
      ctx.font = font(18, "display");
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText({ slow: "⏳", repair: "💖", bomb: "💣" }[ship.power], x + 32, y - 14);
    }
  }

  private paintMissile(ctx: CanvasRenderingContext2D, { x, y }: Ship) {
    ellipse(ctx, x, y - 28, 5, 11 + noise(Math.floor(this.clock * 24)) * 8, "#fde047");
    ctx.globalAlpha = 0.35;
    ellipse(ctx, x, y, 26, 26, "#f43f5e");
    ctx.globalAlpha = 1;
  }

  private paintBoss(ctx: CanvasRenderingContext2D, boss: Ship) {
    const { x, y, color } = boss;
    for (const side of [-1, 1]) {
      ellipse(ctx, x + side * 46, y - 30, 7, 16 + noise(Math.floor(this.clock * 20)) * 8, "#fb923c");
      polygon(ctx, [[x + side * 30, y - 24], [x + side * 112, y - 8], [x + side * 92, y + 22], [x + side * 34, y + 20]], color);
      polygon(ctx, [[x + side * 92, y + 22], [x + side * 112, y - 8], [x + side * 104, y + 42]], "#e2e8f0");
    }
    ellipse(ctx, x, y, 56, 36, "#e2e8f0");
    ellipse(ctx, x, y - 6, 44, 25, color);
    // Angry eyes
    for (const side of [-1, 1]) {
      ellipse(ctx, x + side * 17, y - 4, 10, 9, "#ffffff");
      ellipse(ctx, x + side * 15, y - 2, 4, 5, "#171717");
      polygon(ctx, [[x + side * 5, y - 8], [x + side * 30, y - 20], [x + side * 28, y - 10]], "#1e1b4b");
    }
    roundBox(ctx, x - 16, y + 12, 32, 7, 3, "#1e1b4b");
    const width = Math.min(220, this.view.w * 0.5);
    const left = this.view.w / 2 - width / 2;
    roundBox(ctx, left, 8, width, 10, 5, "rgba(0, 0, 0, 0.5)");
    roundBox(ctx, left, 8, Math.max(width * (1 - this.bossHits / this.bossMax), 10), 10, 5, "#f43f5e");
  }

  private paintPlayer(ctx: CanvasRenderingContext2D) {
    const x = this.playerX;
    const y = this.view.h - 42 + Math.sin(this.clock * 3) * 2;
    const tilt = this.target ? clamp((this.target.x - x) / 220, -0.4, 0.4) : 0;
    const { hull = 0, laser = 0 } = this.options.upgrades;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    const flame = 14 + noise(Math.floor(this.clock * 24)) * 10;
    ellipse(ctx, -9, 24, 4.5, flame, "#38bdf8");
    ellipse(ctx, 9, 24, 4.5, flame, "#38bdf8");
    polygon(ctx, [[-8, -8], [-38, 20], [-32, 25], [-8, 18]], "#84cc16");
    polygon(ctx, [[8, -8], [38, 20], [32, 25], [8, 18]], "#84cc16");
    // Bought upgrades show on the ship: cannons for lasers, plates for the hull.
    for (let i = 0; i < laser; i++) {
      for (const side of [-1, 1]) roundBox(ctx, side * (18 + i * 7) - 2, -6 + i * 7, 4, 20, 2, "#fbbf24");
    }
    polygon(ctx, [[0, -34], [13, 6], [11, 24], [-11, 24], [-13, 6]], "#f8fafc");
    for (let i = 0; i < hull; i++) roundBox(ctx, -10, 8 + i * 5, 20, 3, 1.5, "#94a3b8");
    ellipse(ctx, 0, -6, 6, 10, "#0ea5e9");
    ellipse(ctx, -2, -9, 2, 4, "#e0f2fe");
    ctx.restore();
  }
}
