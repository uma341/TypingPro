import { banana, coin, cloud, drawLabel, ellipse, fillSky, flag, glow, heart, polygon, roundBox, star } from "./art";
import { clamp, GameEngine, mix, noise, type RoundOptions, type View } from "./engine";
import { ALPHABET, learningKeys, words } from "./words";

export type World = {
  name: string;
  sky: string[];
  far: string;
  near: string;
  leaf: string;
  water: string;
  light: string;
  falls?: boolean;
  night?: boolean;
  volcano?: boolean;
};

export const jungleWorlds: World[] = [
  { name: "Sunny Canopy", sky: ["#7dd3fc", "#d9f99d"], far: "#86c98a", near: "#3f8f55", leaf: "#22c55e", water: "#0ea5e9", light: "#fde047" },
  { name: "Waterfall Valley", sky: ["#a5f3fc", "#bbf7d0"], far: "#6fb8a4", near: "#2f7d6b", leaf: "#10b981", water: "#0891b2", light: "#ffffff", falls: true },
  { name: "Sunset Ruins", sky: ["#f97316", "#fde68a"], far: "#c98a5b", near: "#8a5233", leaf: "#a3b521", water: "#c2571a", light: "#fff1c1" },
  { name: "Firefly Night", sky: ["#0f172a", "#1e4d5c"], far: "#1d4a4f", near: "#12343b", leaf: "#15803d", water: "#1e40af", light: "#e2e8f0", night: true, falls: true },
  { name: "Volcano Jungle", sky: ["#450a0a", "#ea580c"], far: "#6b2a1c", near: "#3f1a15", leaf: "#65a30d", water: "#dc2626", light: "#fdba74", volcano: true },
];
export const JUNGLE_LEVELS = jungleWorlds.length * 3;

const HOP_SECONDS = 0.42;
const FALL_SECONDS = 0.9;
const MAX_SLIPS = 3;
const WATER_Y = 432;

type Item = "banana" | "coin" | "star" | "heart" | null;
export type Platform = { x: number; y: number; text: string; item: Item; enemy: "snake" | "croc" | null };

/** Type the label on the next platform to make Miko the monkey jump there. */
export class JungleJump extends GameEngine {
  platforms: Platform[] = [];
  index = 0;
  typed = 0;
  private slips = 0;
  private hop = 1;
  private falling = 0;
  private camera = 0;
  /** Seconds left before the platform sinks or the enemy strikes. */
  patience = 1;
  patienceMax = 1;
  /** 0–1: how high the flood has come, in rising-water stretches. */
  flood = 0.2;

  constructor(view: View, options: RoundOptions) {
    super(view, options);
    this.platforms.push({ x: 0, y: 330, text: "", item: null, enemy: null });
    this.grow();
    this.resetPatience();
    this.camera = this.cameraTarget;
    this.announce(this.flooding ? `${this.world.name}: rising water!` : this.world.name);
  }

  private get endless() {
    return this.options.mode !== "levels";
  }

  get goal() {
    return this.endless ? Infinity : 18 + this.options.level;
  }

  private get stage() {
    return this.endless ? Math.floor(this.index / 8) : this.options.level;
  }

  get world() {
    const world = this.endless ? Math.floor(this.index / 15) : Math.floor(this.options.level / 3);
    return jungleWorlds[world % jungleWorlds.length];
  }

  /** Every third level is a flood; endless runs switch back and forth. */
  get flooding() {
    return this.endless ? Math.floor(this.index / 10) % 2 === 1 : this.options.level % 3 === 2;
  }

  /** Letters per second needed to keep up. */
  private get pace() {
    return this.paceAt(this.stage, 0.025);
  }

  get status() {
    return this.flooding ? `${this.world.name} · 🌊 Rising water` : this.world.name;
  }

  get progress() {
    return this.endless ? null : this.index / this.goal;
  }

  get prompt() {
    return this.next?.text.slice(this.typed) ?? "";
  }

  get activeWord() {
    return this.next ? { word: this.next.text, typed: this.typed } : null;
  }

  /** Missing once the last platform is reached. */
  private get next(): Platform | undefined {
    return this.platforms[this.index + 1];
  }

  private label(enemy: boolean) {
    const { difficulty } = this.options;
    const previous = this.platforms.at(-1)?.text;
    const keys = learningKeys[Math.min(Math.floor(this.stage / 4), 2)].split("");
    if (difficulty === "easy") {
      if (enemy) return this.pick(keys) + this.pick(keys);
      return this.pick(keys.filter((key) => key !== previous));
    }
    if (difficulty === "medium") {
      if (enemy) return this.pick(words.medium);
      return this.chance(0.35) ? this.pick(ALPHABET) : this.pick(words.easy);
    }
    return this.pick(enemy ? words.hard : words.medium);
  }

  private grow() {
    while (this.platforms.length < this.index + 9 && this.platforms.length <= this.goal) {
      const i = this.platforms.length;
      const enemy = i > 2 && i < this.goal && this.chance(0.16 + this.stage * 0.006);
      const roll = this.options.random();
      const item: Item =
        enemy || i === this.goal ? null : roll < 0.4 ? "banana" : roll < 0.6 ? "coin" : roll < 0.7 ? "star" : roll < 0.74 ? "heart" : null;
      this.platforms.push({
        x: this.platforms[i - 1].x + 185 + this.options.random() * 35,
        y: 300 + this.options.random() * 70,
        text: this.label(enemy),
        item,
        enemy: enemy ? this.pick(["snake", "croc"] as const) : null,
      });
    }
  }

  private resetPatience() {
    const extra = this.next?.enemy ? 0.4 : 1.6;
    // Endless runs slowly take away the thinking time as well.
    const thinking = (extra + 1.2) / (this.endless ? 1 + this.stage * 0.06 : 1);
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
      if (this.slips >= MAX_SLIPS) {
        this.popup("Slipped!", this.screenX(this.platforms[this.index].x), 260);
        this.fall();
      }
      return;
    }
    this.correct();
    this.slips = 0;
    this.typed += 1;
    if (this.typed < target.text.length) {
      this.onSound("type");
      return;
    }
    this.land(target);
  }

  private land(target: Platform) {
    const x = this.screenX(target.x);
    this.typed = 0;
    this.index += 1;
    this.hop = 0;
    this.onSound("jump");
    this.count("jumps");
    this.award(10 * target.text.length, x, target.y - 90);
    if (target.enemy) {
      this.count("enemies");
      this.award(30, x, target.y - 60);
      this.burst(x, target.y - 14, "#fb7185", 20, 200);
      target.enemy = null;
    }
    this.collect(target, x);
    if (this.flooding) this.flood = Math.max(this.flood - target.text.length * 0.05 - 0.035, 0);
    if (this.index >= this.goal) {
      this.win();
      return;
    }
    this.grow();
    this.resetPatience();
    if (!this.endless) return;
    if (this.index % 15 === 0) this.announce(this.world.name);
    else if (this.index % 10 === 0) {
      this.flood = 0.2;
      this.announce(this.flooding ? "The water is rising!" : "Dry land!");
    }
  }

  private collect(platform: Platform, x: number) {
    const { item } = platform;
    const y = platform.y - 40;
    platform.item = null;
    if (!item) return;
    if (item === "heart") {
      this.gainLife(x, y);
      return;
    }
    this.onSound("collect");
    this.burst(x, y, "#fde047", 10, 120);
    if (item === "banana") {
      this.count("bananas");
      this.score += 10;
    } else if (item === "coin") this.coins += 1;
    else this.award(50, x, y - 30);
  }

  private fall() {
    const at = this.platforms[this.index];
    this.burst(this.screenX(at.x), WATER_Y, "#e0f2fe", 24, 260);
    this.loseLife();
    this.falling = FALL_SECONDS;
    this.typed = 0;
    this.slips = 0;
    this.flood = Math.min(this.flood, 0.3);
    this.resetPatience();
  }

  private get cameraTarget() {
    return this.platforms[this.index].x - Math.min(this.view.w * 0.3, 260);
  }

  screenX(x: number) {
    return x - this.camera;
  }

  update(dt: number) {
    super.update(dt);
    // Also after the round is won, so the last hop reaches the flag.
    this.hop = Math.min(this.hop + dt / HOP_SECONDS, 1);
    this.camera = mix(this.camera, this.cameraTarget, 1 - Math.exp(-dt * 5));
  }

  protected step(dt: number) {
    if (this.falling > 0) {
      this.falling -= dt;
      return;
    }
    if (this.hits === 0) return; // Nothing sinks before the first key.
    if (this.flooding) {
      this.flood += this.pace * 0.05 * dt;
      if (this.flood >= 1) this.fall();
    } else {
      this.patience -= dt;
      if (this.patience <= 0) this.fall();
    }
  }

  idle(dt: number) {
    super.idle(dt);
    this.camera = this.cameraTarget + 30 + Math.sin(this.clock * 0.3) * 60;
  }

  /** How far the view has moved along the jungle. */
  get travelled() {
    return this.camera;
  }

  /** How far the platform has sunk under the monkey. */
  get sinking() {
    return this.flooding ? 0 : (1 - this.patience / this.patienceMax) * 34;
  }

  get waterY() {
    return this.flooding ? mix(WATER_Y, 320, this.flood) : WATER_Y;
  }

  /** Where the monkey's feet are and what it is doing. */
  get pose() {
    const at = this.platforms[this.index];
    const from = this.platforms[Math.max(this.index - 1, 0)];
    const scared = this.falling > 0;
    const dance = this.outcome === "won" && this.hop === 1 ? Math.abs(Math.sin(this.clock * 8)) * 22 : 0;
    let x = this.screenX(mix(from.x, at.x, this.hop));
    let y = mix(from.y, at.y, this.hop) - Math.sin(this.hop * Math.PI) * 95 - 6 + this.sinking - dance;
    if (scared) {
      // Down into the water, then back up onto the platform.
      const t = 1 - this.falling / FALL_SECONDS;
      y += t < 0.5 ? t * 2 * 150 : (1 - t) * 2 * 150;
      x -= Math.sin(t * Math.PI) * 30;
    }
    return { x, y, scared, hopping: this.hop < 1, hop: this.hop, dance };
  }

  // ---------- Drawing (flat version, for browsers without 3D) ----------

  protected paint(ctx: CanvasRenderingContext2D) {
    const { view, world } = this;
    this.paintScenery(ctx);

    this.platforms.forEach((platform, i) => {
      const x = this.screenX(platform.x);
      if (x < -120 || x > view.w + 120) return;
      const sinking = i === this.index ? this.sinking : 0;
      this.paintPlatform(ctx, x, platform.y + sinking, i === this.goal);
      if (platform.enemy) this.paintEnemy(ctx, platform.enemy, x, platform.y);
    });
    this.paintMonkey(ctx);
    this.paintWater(ctx, this.waterY);

    // Labels last, so neither the water nor a vine ever hides what to type.
    this.platforms.forEach((platform, i) => {
      const x = this.screenX(platform.x);
      if (i <= this.index || x > view.w + 60) return;
      const active = i === this.index + 1;
      const y = platform.y - (platform.enemy ? 66 : 32);
      this.paintItem(ctx, platform.item, x, y - 42);
      drawLabel(ctx, view.w, platform.text, active ? this.typed : 0, x, y, {
        active,
        danger: platform.enemy !== null,
        size: active ? 24 : 18,
      });
      if (active && !platform.item) this.pointer(ctx, x, y - 26);
    });
    if (world.night) {
      for (let i = 0; i < 16; i++) {
        const x = (noise(i) * view.w + Math.sin(this.clock * 0.7 + i) * 30) % view.w;
        const y = 90 + noise(i + 60) * 260 + Math.cos(this.clock * 0.9 + i * 2) * 18;
        ctx.globalAlpha = 0.4 + Math.sin(this.clock * 3 + i) * 0.4;
        ellipse(ctx, x, y, 3, 3, "#fef08a");
      }
      ctx.globalAlpha = 1;
    }
  }

  private paintScenery(ctx: CanvasRenderingContext2D) {
    const { view, world, camera } = this;
    fillSky(ctx, view.w, view.h, world.sky);
    glow(ctx, view.w * 0.78, 82, 32, world.light);
    if (world.volcano) {
      const x = view.w * 0.5 - camera * 0.02;
      polygon(ctx, [[x - 230, 400], [x - 42, 150], [x + 42, 150], [x + 230, 400]], "#57211a");
      polygon(ctx, [[x - 42, 150], [x + 42, 150], [x + 16, 235], [x, 190], [x - 14, 250]], "#fb923c");
      for (let i = 0; i < 6; i++) {
        const t = (this.clock * 0.35 + i / 6) % 1;
        ctx.globalAlpha = 0.5 * (1 - t);
        ellipse(ctx, x + Math.sin(i * 2 + t * 3) * 26, 145 - t * 130, 14 + t * 26, 12 + t * 20, "#57534e");
      }
      ctx.globalAlpha = 1;
    } else if (!world.night) {
      for (let i = 0; i < 5; i++) {
        const span = view.w + 240;
        cloud(ctx, ((((i * 277 + this.clock * 7 - camera * 0.05) % span) + span) % span) - 120, 50 + noise(i) * 90, 0.9, "rgba(255, 255, 255, 0.6)");
      }
    }

    this.repeat(camera * 0.15, 260, (x, i) => {
      ellipse(ctx, x, 430, 210, 130 + noise(i) * 90, world.far);
    });
    if (world.falls) this.repeat(camera * 0.3, 620, (x) => this.paintWaterfall(ctx, x + 310));
    this.repeat(camera * 0.4, 190, (x, i) => this.paintTree(ctx, x + noise(i) * 70, i));
    // Leaves and vines hanging in from above.
    this.repeat(camera * 0.65, 120, (x, i) => {
      const length = 50 + noise(i + 30) * 110;
      const sway = Math.sin(this.clock * 1.2 + i) * 12;
      ctx.strokeStyle = world.near;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x, -4);
      ctx.quadraticCurveTo(x + sway * 0.3, length * 0.6, x + sway, length);
      ctx.stroke();
      ellipse(ctx, x + sway, length, 9, 5, world.leaf, 0.6);
      ellipse(ctx, x + sway * 0.6, length * 0.6, 9, 5, world.leaf, -0.6);
      ellipse(ctx, x + 20, 0, 80, 22 + noise(i) * 12, world.near);
    });
  }

  /** Calls `draw` for every copy of a repeating piece of scenery that is in view. */
  private repeat(offset: number, size: number, draw: (x: number, i: number) => void) {
    for (let i = Math.floor(offset / size) - 2; i * size - offset < this.view.w + size * 2; i++) draw(i * size - offset, i);
  }

  private paintTree(ctx: CanvasRenderingContext2D, x: number, i: number) {
    const { world } = this;
    const height = 210 + noise(i + 5) * 120;
    const top = 440 - height;
    polygon(ctx, [[x - 13, 450], [x - 7, top], [x + 7, top], [x + 13, 450]], world.near);
    for (let leaf = 0; leaf < 6; leaf++) {
      const angle = Math.PI + (leaf * Math.PI) / 5 + Math.sin(this.clock + i) * 0.04;
      ellipse(ctx, x + Math.cos(angle) * 42, top + Math.sin(angle) * 22, 46, 13, world.near, angle);
    }
    ellipse(ctx, x, top, 24, 18, world.leaf);
  }

  private paintWaterfall(ctx: CanvasRenderingContext2D, x: number) {
    roundBox(ctx, x - 62, 130, 124, 330, 20, this.world.near);
    ctx.fillStyle = "rgba(224, 247, 255, 0.9)";
    ctx.fillRect(x - 36, 138, 72, 320);
    ctx.fillStyle = "rgba(56, 189, 248, 0.55)";
    for (let i = 0; i < 9; i++) {
      const y = 138 + ((noise(i) * 300 + this.clock * 190) % 300);
      ctx.fillRect(x - 32 + ((i * 23) % 62), y, 4, Math.min(34, 455 - y));
    }
    for (let i = 0; i < 5; i++) {
      ellipse(ctx, x - 40 + i * 20, 428 + Math.sin(this.clock * 4 + i) * 4, 20, 13, "rgba(255, 255, 255, 0.75)");
    }
  }

  private paintPlatform(ctx: CanvasRenderingContext2D, x: number, y: number, goal: boolean) {
    polygon(ctx, [[x - 48, y + 8], [x + 48, y + 8], [x + 24, y + 48], [x - 20, y + 42]], "#6b4423");
    ellipse(ctx, x - 12, y + 24, 9, 5, "#8a5a33");
    roundBox(ctx, x - 54, y - 4, 108, 17, 8, "#8a5a33");
    roundBox(ctx, x - 56, y - 8, 112, 11, 6, "#84cc16");
    for (let i = 0; i < 6; i++) {
      const left = x - 48 + i * 18;
      polygon(ctx, [[left, y - 6], [left + 4, y - 14], [left + 8, y - 6]], "#a3e635");
    }
    if (goal) flag(ctx, x + 34, y - 6, 70, this.clock, "#f43f5e");
  }

  private paintItem(ctx: CanvasRenderingContext2D, item: Item, x: number, y: number) {
    const bob = y + Math.sin(this.clock * 3 + x * 0.02) * 4;
    if (item === "banana") banana(ctx, x, bob, 13);
    if (item === "coin") coin(ctx, x, bob, 12, this.clock);
    if (item === "star") star(ctx, x, bob, 15, "#fbbf24", Math.sin(this.clock * 2) * 0.3);
    if (item === "heart") heart(ctx, x, bob, 11);
  }

  private paintEnemy(ctx: CanvasRenderingContext2D, enemy: "snake" | "croc", x: number, y: number) {
    const move = Math.sin(this.clock * 5);
    if (enemy === "snake") {
      ctx.strokeStyle = "#c026d3";
      ctx.lineWidth = 10;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x + 34, y - 13);
      ctx.quadraticCurveTo(x + 18, y - 28 - move * 3, x + 4, y - 14);
      ctx.quadraticCurveTo(x - 8, y - 4, x - 18, y - 30 + move * 3);
      ctx.stroke();
      ellipse(ctx, x - 21, y - 33 + move * 3, 12, 9, "#c026d3");
      ellipse(ctx, x - 25, y - 36 + move * 3, 3, 3.4, "#fef08a");
      ellipse(ctx, x - 26, y - 36 + move * 3, 1.5, 2.4, "#171717");
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 33, y - 31 + move * 3);
      ctx.lineTo(x - 42, y - 29 + move * 5);
      ctx.stroke();
    } else {
      const jaw = 5 + move * 4;
      ellipse(ctx, x + 12, y - 16, 32, 13, "#4d7c0f");
      for (let i = 0; i < 4; i++) polygon(ctx, [[x - 8 + i * 12, y - 26], [x - 2 + i * 12, y - 35], [x + 4 + i * 12, y - 26]], "#3f6212");
      polygon(ctx, [[x - 8, y - 24], [x - 46, y - 18 - jaw], [x - 8, y - 14]], "#65a30d");
      polygon(ctx, [[x - 8, y - 16], [x - 44, y - 10], [x - 8, y - 5]], "#4d7c0f");
      ellipse(ctx, x - 10, y - 28, 6, 6, "#ffffff");
      ellipse(ctx, x - 12, y - 28, 2.6, 3.4, "#171717");
    }
  }

  private paintWater(ctx: CanvasRenderingContext2D, y: number) {
    const { view, world } = this;
    for (const [offset, alpha] of [[0, 0.55], [9, 0.8]]) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = world.water;
      ctx.beginPath();
      ctx.moveTo(0, view.h);
      for (let x = 0; x <= view.w + 14; x += 14) {
        ctx.lineTo(x, y + offset + Math.sin((x + this.camera) * 0.025 + this.clock * (2 + offset * 0.1)) * 5);
      }
      ctx.lineTo(view.w + 14, view.h);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private paintMonkey(ctx: CanvasRenderingContext2D) {
    const { x, y, scared, hopping, dance } = this.pose;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(hopping ? Math.sin(this.hop * Math.PI) * 0.35 : Math.sin(this.clock * 30) * (this.slips > 0 ? 0.06 : 0));
    ctx.scale(1.15, 1.15 + Math.sin(this.clock * 4) * 0.02);

    const fur = "#92400e";
    const skin = "#fcd9a8";
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(-21, -18, 11 + Math.sin(this.clock * 3), 0.3, Math.PI * 1.4);
    ctx.stroke();
    const arms = scared || hopping || dance > 0 ? -18 : 8 + Math.sin(this.clock * 4) * 2;
    ctx.beginPath();
    ctx.moveTo(-9, -22);
    ctx.lineTo(-22, -22 + arms);
    ctx.moveTo(9, -22);
    ctx.lineTo(22, -22 + arms);
    ctx.stroke();
    ellipse(ctx, -7, -1, 8, 4, skin);
    ellipse(ctx, 7, -1, 8, 4, skin);
    ellipse(ctx, 0, -16, 13, 16, fur);
    ellipse(ctx, 0, -13, 8, 10, skin);
    for (const side of [-1, 1]) {
      ellipse(ctx, side * 15, -41, 6, 6, fur);
      ellipse(ctx, side * 15, -41, 3, 3, skin);
    }
    ellipse(ctx, 0, -41, 15, 14, fur);
    ellipse(ctx, 0, -38, 11, 10, skin);
    const blink = clamp(Math.abs(Math.sin(this.clock * 0.9)) * 30, 0.4, scared ? 4 : 2.8);
    ellipse(ctx, -5, -42, 2.1, blink, "#171717");
    ellipse(ctx, 5, -42, 2.1, blink, "#171717");
    ellipse(ctx, 0, -34, 4, scared ? 4 : hopping ? 3 : 1.5, "#7f1d1d");
    // Explorer hat
    ellipse(ctx, 0, -51, 19, 4, "#ca8a04");
    ellipse(ctx, 0, -54, 11, 7, "#eab308");
    ctx.restore();
  }
}
