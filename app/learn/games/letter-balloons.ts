import { cloud, drawBalloonText, ellipse, fillSky, font, glow, heart, polygon, star } from "./art";
import { clamp, GameEngine, noise, type RoundOptions, type View } from "./engine";
import { abcWords, ALPHABET, learningKeys, words } from "./words";

export type Animal = "bunny" | "panda" | "lion" | "frog" | "owl";
export type Land = { name: string; animal: Animal; sky: string[]; hill: string; grass: string; sun: string; stars?: boolean };

export const lands: Land[] = [
  { name: "Bunny Meadow", animal: "bunny", sky: ["#38bdf8", "#e0f2fe"], hill: "#86efac", grass: "#4ade80", sun: "#fde047" },
  { name: "Panda Forest", animal: "panda", sky: ["#5eead4", "#ecfccb"], hill: "#4d9a6a", grass: "#22a05a", sun: "#fef9c3" },
  { name: "Lion Savanna", animal: "lion", sky: ["#fb923c", "#fef3c7"], hill: "#eab308", grass: "#ca8a04", sun: "#fff7ed" },
  { name: "Frog Pond", animal: "frog", sky: ["#a78bfa", "#fbcfe8"], hill: "#34d399", grass: "#0d9488", sun: "#fdf4ff" },
  { name: "Owl Night", animal: "owl", sky: ["#1e1b4b", "#6d5bd0"], hill: "#3b3a8c", grass: "#27246b", sun: "#fef3c7", stars: true },
];
export const BALLOON_LEVELS = lands.length * 3;

const COLORS = ["#ef4444", "#f97316", "#22c55e", "#3b82f6", "#a855f7", "#ec4899", "#14b8a6"];
export const RAINBOW = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#3b82f6", "#a855f7"];

export type Balloon = {
  kind: "plain" | "gold" | "rainbow" | "heart";
  text: string;
  typed: number;
  x: number;
  y: number;
  speed: number;
  color: string;
  seed: number;
};

/** Balloons float up with letters on them; pressing the matching key pops them. */
export class LetterBalloons extends GameEngine {
  balloons: Balloon[] = [];
  target: Balloon | null = null;
  private spawnIn = 0.4;
  private popped = 0;
  private nextSeed = 0;
  cheer = 0;
  letter = 0;

  constructor(view: View, options: RoundOptions) {
    super(view, options);
    this.lives = 5;
    this.maxLives = 6;
    if (options.mode === "abc") this.showLetter();
    else this.announce(this.land.name);
  }

  private get stage() {
    if (this.options.mode === "levels") return this.options.level;
    return Math.floor(this.popped / 20);
  }

  get land() {
    const { mode, level } = this.options;
    const land = mode === "levels" ? Math.floor(level / 3) : mode === "abc" ? Math.floor(this.letter / 6) : this.stage;
    return lands[land % lands.length];
  }

  private get goal() {
    return 28 + this.options.level * 2;
  }

  private get pace() {
    return this.paceAt(this.stage, 0.03);
  }

  get status() {
    const { mode } = this.options;
    if (mode === "abc") return `Letter ${Math.min(this.letter + 1, 26)} of 26`;
    if (mode === "free") return `Free play · ${this.land.name}`;
    return this.land.name;
  }

  get progress() {
    const { mode } = this.options;
    if (mode === "abc") return this.letter / 26;
    return mode === "free" ? null : clamp(this.popped / this.goal, 0, 1);
  }

  get prompt() {
    const balloon = this.target ?? this.highest();
    return balloon ? balloon.text.slice(balloon.typed) : "";
  }

  get activeWord() {
    const balloon = this.target ?? this.highest();
    return balloon ? { word: balloon.text, typed: balloon.typed } : null;
  }

  get candidateKeys() {
    if (this.target) return [];
    return [...new Set(this.balloons.filter((b) => b.y < this.view.h + 10).map((b) => b.text[b.typed]).filter(Boolean))];
  }

  /** The balloon closest to floating away. */
  private highest(char?: string) {
    return this.balloons
      .filter((balloon) => balloon.y < this.view.h + 10 && (char === undefined || balloon.text[0] === char))
      .sort((a, b) => a.y - b.y)[0];
  }

  protected key(char: string) {
    this.target ??= this.highest(char) ?? null;
    const balloon = this.target;
    if (!balloon || balloon.text[balloon.typed] !== char) {
      this.wrong();
      return;
    }
    balloon.typed += 1;
    this.correct();
    if (balloon.typed < balloon.text.length) {
      this.onSound("type");
      return;
    }
    this.target = null;
    if (this.options.mode === "abc") {
      this.pop(balloon);
      this.letter += 1;
      if (this.letter >= 26) {
        this.count("alphabets");
        this.win();
      } else this.showLetter();
      return;
    }
    this.pop(balloon);
    if (balloon.kind === "rainbow") {
      // A rainbow balloon takes everything on screen with it.
      this.popup("Rainbow!", balloon.x, balloon.y - 50);
      this.onSound("power");
      for (const other of this.balloons.filter((item) => item.y < this.view.h)) this.pop(other);
    }
    if (this.options.mode === "levels" && this.popped >= this.goal) this.win();
  }

  private pop(balloon: Balloon) {
    this.balloons = this.balloons.filter((other) => other !== balloon);
    if (this.target === balloon) this.target = null;
    this.popped += 1;
    this.cheer = 0.7;
    this.onSound("pop");
    this.count("pops");
    this.award(balloon.text.length * 10, balloon.x, balloon.y);
    const colors = balloon.kind === "rainbow" ? RAINBOW : [balloon.color, "#ffffff"];
    for (const color of colors) this.burst(balloon.x, balloon.y, color, balloon.kind === "rainbow" ? 8 : 12, 220);
    if (balloon.kind === "gold") {
      this.count("gold");
      this.coins += 2;
      this.award(50, balloon.x, balloon.y - 28);
      this.onSound("collect");
    }
    if (balloon.kind === "rainbow") this.count("rainbows");
    if (balloon.kind === "heart") this.gainLife(balloon.x, balloon.y);
  }

  private makeBalloon(text: string, kind: Balloon["kind"], x: number, y: number, speed: number): Balloon {
    const seed = this.nextSeed++;
    const color = kind === "gold" ? "#fbbf24" : kind === "heart" ? "#fb7185" : COLORS[seed % COLORS.length];
    return { kind, text, typed: 0, x, y, speed, color, seed };
  }

  /** ABC mode: one big balloon at a time, in alphabetical order. */
  private showLetter() {
    this.balloons = [this.makeBalloon(ALPHABET[this.letter], "plain", 0, this.view.h + 60, 0)];
  }

  private spawn() {
    const { difficulty, mode, random } = this.options;
    const stage = this.stage;
    const keys = difficulty === "easy" ? learningKeys[Math.min(Math.floor(stage / 5), 2)].split("") : ALPHABET;
    // Short words join in later on Medium, and from the start on Hard.
    const wordChance = difficulty === "hard" ? 0.35 + stage * 0.02 : difficulty === "medium" ? stage * 0.025 : 0;
    const taken = new Set(this.balloons.map((balloon) => balloon.text[0]));
    const pool = (this.chance(Math.min(wordChance, 0.7)) ? words.easy : keys).filter((text) => !taken.has(text[0]));
    if (pool.length === 0) return;
    const roll = random();
    const kind = roll < 0.08 ? "gold" : roll < 0.115 ? "rainbow" : roll < 0.14 && mode === "levels" ? "heart" : "plain";
    const seconds = { easy: 11, medium: 9, hard: 8 }[difficulty] - Math.min(stage, 15) * 0.1;
    const x = 50 + random() * (this.view.w - 100);
    this.balloons.push(this.makeBalloon(this.pick(pool), kind, x, this.view.h + 50, (this.view.h + 90) / seconds));
  }

  protected step(dt: number) {
    this.cheer = Math.max(this.cheer - dt, 0);
    if (this.options.mode === "abc") {
      for (const balloon of this.balloons) {
        balloon.x = this.view.w / 2 + Math.sin(this.clock) * 14;
        balloon.y += (this.view.h * 0.4 - balloon.y) * (1 - Math.exp(-dt * 4));
      }
      return;
    }
    this.spawnIn -= dt;
    if (this.spawnIn <= 0 || (this.balloons.length === 0 && this.spawnIn > 0.25)) {
      this.spawn();
      const letters = this.balloons.at(-1)?.text.length ?? 1;
      this.spawnIn = (0.25 + letters / this.pace) * (0.8 + this.options.random() * 0.4);
    }
    for (const balloon of this.balloons) {
      balloon.y -= balloon.speed * dt;
      balloon.x = clamp(balloon.x + Math.sin(this.clock * 1.3 + balloon.seed) * 14 * dt, 36, this.view.w - 36);
      if (balloon.y > -46) continue;
      this.balloons = this.balloons.filter((other) => other !== balloon);
      if (this.target === balloon) this.target = null;
      // Special balloons are a bonus, and nothing is lost in free play.
      if (this.options.mode === "free" || balloon.kind !== "plain") continue;
      this.loseLife();
      if (this.outcome) return;
    }
  }

  idle(dt: number) {
    super.idle(dt);
    while (this.balloons.length < 9) {
      const i = this.nextSeed;
      const kind = i % 8 === 3 ? "gold" : i % 8 === 6 ? "rainbow" : "plain";
      this.balloons.push(this.makeBalloon(ALPHABET[(i * 7) % 26], kind, 0, 60 + noise(i) * 400, 18 + noise(i + 2) * 16));
    }
    for (const balloon of this.balloons) {
      balloon.x = this.view.w * ((balloon.seed * 0.137 + 0.06) % 1) + Math.sin(this.clock + balloon.seed) * 12;
      balloon.y -= balloon.speed * dt;
      if (balloon.y < -50) balloon.y = this.view.h + 60;
    }
  }

  // ---------- Drawing (flat version, for browsers without 3D) ----------

  protected paint(ctx: CanvasRenderingContext2D) {
    const { view, land } = this;
    fillSky(ctx, view.w, view.h, land.sky);
    if (land.stars) {
      for (let i = 0; i < 40; i++) {
        ctx.globalAlpha = 0.5 + Math.sin(this.clock * 2 + i) * 0.4;
        star(ctx, noise(i) * view.w, noise(i + 40) * 260, 2 + noise(i + 9) * 3, "#fef9c3");
      }
      ctx.globalAlpha = 1;
    }
    glow(ctx, view.w * 0.85, 76, 34, land.sun);
    for (let i = 0; i < 6; i++) {
      const span = view.w + 260;
      const x = ((i * 241 + this.clock * (8 + noise(i) * 10)) % span) - 130;
      cloud(ctx, x, 50 + noise(i + 5) * 190, 0.7 + noise(i + 2) * 0.7, land.stars ? "rgba(199, 210, 254, 0.3)" : "rgba(255, 255, 255, 0.8)");
    }
    for (let i = -1; i * 260 < view.w + 260; i++) ellipse(ctx, i * 260 + 80, view.h + 12, 210, 96 + noise(i + 9) * 46, land.hill);
    ellipse(ctx, view.w / 2, view.h + 34, view.w * 0.75, 84, land.grass);
    for (let i = 0; i * 64 < view.w; i++) {
      const x = i * 64 + noise(i) * 40;
      const y = view.h - 18 - noise(i + 3) * 14;
      for (let petal = 0; petal < 5; petal++) {
        const angle = (petal * Math.PI * 2) / 5;
        ellipse(ctx, x + Math.cos(angle) * 4.5, y + Math.sin(angle) * 4.5, 3.4, 3.4, COLORS[i % COLORS.length]);
      }
      ellipse(ctx, x, y, 3, 3, "#fef08a");
    }
    const hop = this.cheer > 0 || this.outcome === "won" ? Math.abs(Math.sin(this.clock * 11)) * 20 : 0;
    this.paintAnimal(ctx, land.animal, Math.min(view.w * 0.14, 110), view.h - 58 - hop);

    const big = this.options.mode === "abc";
    for (const balloon of this.balloons) if (balloon !== this.target) this.paintBalloon(ctx, balloon, big);
    if (this.target) this.paintBalloon(ctx, this.target, big);
    this.drawCaption(ctx);
  }

  /** ABC mode: the picture and "A is for Apple" under the balloon. */
  drawCaption(ctx: CanvasRenderingContext2D) {
    const { view } = this;
    if (this.options.mode !== "abc" || this.letter >= 26 || this.outcome) return;
    const [word, picture] = abcWords[this.letter];
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#171717";
    ctx.font = font(56, "display");
    ctx.fillText(picture, view.w / 2, view.h - 108);
    ctx.font = font(27, "display");
    ctx.lineWidth = 6;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    const caption = `${word[0]} is for ${word}`;
    ctx.strokeText(caption, view.w / 2, view.h - 52);
    ctx.fillText(caption, view.w / 2, view.h - 52);
  }

  private paintBalloon(ctx: CanvasRenderingContext2D, balloon: Balloon, big: boolean) {
    const { kind, text, typed, x, y, seed } = balloon;
    const s = big ? 2.3 : 1 + Math.max(text.length - 1, 0) * 0.14;
    const sway = Math.sin(this.clock * 2 + seed) * 5;
    ctx.strokeStyle = "rgba(60, 60, 80, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + 40 * s);
    ctx.quadraticCurveTo(x + sway * 2, y + 58 * s, x - sway, y + 78 * s);
    ctx.stroke();
    if (balloon === this.target) ellipse(ctx, x, y, 37 * s, 42 * s, "#d9ff67");
    polygon(ctx, [[x, y + 34 * s], [x - 6 * s, y + 43 * s], [x + 6 * s, y + 43 * s]], balloon.color);
    if (kind === "rainbow") {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(x, y, 32 * s, 37 * s, 0, 0, Math.PI * 2);
      ctx.clip();
      RAINBOW.forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.fillRect(x - 32 * s, y - 37 * s + i * 12.4 * s, 64 * s, 13 * s);
      });
      ctx.restore();
    } else ellipse(ctx, x, y, 32 * s, 37 * s, balloon.color);
    if (kind === "gold") {
      for (let i = 0; i < 3; i++) {
        const angle = this.clock * 2 + (i * Math.PI * 2) / 3;
        star(ctx, x + Math.cos(angle) * 40, y + Math.sin(angle) * 40, 6, "#fef08a", angle);
      }
    }
    if (kind === "heart") heart(ctx, x + 22, y - 28, 9, "#ffffff");
    ellipse(ctx, x - 12 * s, y - 16 * s, 7 * s, 10 * s, "rgba(255, 255, 255, 0.5)", 0.5);

    drawBalloonText(ctx, text, typed, x, y, big);
  }

  /** The animal of this land, cheering from the grass whenever a balloon pops. */
  private paintAnimal(ctx: CanvasRenderingContext2D, animal: Animal, x: number, y: number) {
    const fur = { bunny: "#f5f5f4", panda: "#ffffff", lion: "#fbbf24", frog: "#4ade80", owl: "#a16207" }[animal];
    const dark = { bunny: "#f9a8d4", panda: "#27272a", lion: "#b45309", frog: "#16a34a", owl: "#713f12" }[animal];
    const limbs = animal === "panda" ? dark : fur;
    const wave = this.cheer > 0 ? -22 : Math.sin(this.clock * 2) * 3;
    ellipse(ctx, x - 24, y + 14 + wave * 0.6, 8, 15, limbs, 0.7);
    ellipse(ctx, x + 24, y + 14 + wave * 0.6, 8, 15, limbs, -0.7);
    ellipse(ctx, x, y + 24, 24, 26, fur);
    ellipse(ctx, x, y + 28, 15, 18, "rgba(255, 255, 255, 0.55)");
    ellipse(ctx, x - 12, y + 48, 11, 6, limbs);
    ellipse(ctx, x + 12, y + 48, 11, 6, limbs);

    const headY = y - 18;
    if (animal === "lion") {
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6;
        ellipse(ctx, x + Math.cos(angle) * 27, headY + Math.sin(angle) * 25, 11, 11, dark);
      }
    }
    for (const side of [-1, 1]) {
      if (animal === "bunny") {
        ellipse(ctx, x + side * 11, headY - 38, 8, 23, fur, side * 0.15 + Math.sin(this.clock * 3) * 0.06);
        ellipse(ctx, x + side * 11, headY - 38, 4, 16, dark, side * 0.15 + Math.sin(this.clock * 3) * 0.06);
      } else if (animal === "owl") {
        polygon(ctx, [[x + side * 10, headY - 20], [x + side * 26, headY - 38], [x + side * 26, headY - 8]], fur);
      } else {
        const high = animal === "frog" ? 24 : 21;
        ellipse(ctx, x + side * 18, headY - high, 10, 10, animal === "panda" ? dark : fur);
      }
    }
    ellipse(ctx, x, headY, 29, 26, fur);
    const eyeY = animal === "frog" ? headY - 25 : headY - 4;
    const eyeX = animal === "frog" ? 18 : 11;
    const blink = clamp(Math.abs(Math.sin(this.clock * 0.9)) * 40, 0.6, 5);
    for (const side of [-1, 1]) {
      if (animal === "panda") ellipse(ctx, x + side * 11, eyeY, 9, 10, dark, side * 0.4);
      if (animal === "owl") ellipse(ctx, x + side * 11, eyeY, 12, 12, "#fef3c7");
      ellipse(ctx, x + side * eyeX, eyeY, 4.4, blink, animal === "panda" ? "#ffffff" : "#171717");
      if (animal === "panda") ellipse(ctx, x + side * eyeX, eyeY, 2.4, Math.min(blink, 3), "#171717");
      ellipse(ctx, x + side * 19, headY + 8, 5, 3, "rgba(251, 113, 133, 0.55)");
    }
    if (animal === "owl") polygon(ctx, [[x - 5, headY + 3], [x + 5, headY + 3], [x, headY + 13]], "#f59e0b");
    else if (animal !== "frog") ellipse(ctx, x, headY + 5, 4, 3, animal === "bunny" ? dark : "#292524");
    if (animal !== "owl") {
      ctx.strokeStyle = "#292524";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(x, headY + 8, animal === "frog" ? 12 : 6, 0.3, Math.PI - 0.3);
      ctx.stroke();
    }
  }
}
