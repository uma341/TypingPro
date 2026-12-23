import * as THREE from "three";
import { drawLabel } from "../art";
import { noise, type Point } from "../engine";
import type { JungleJump, Platform, World } from "../jungle-jump";
import { blink, Pool, wrap, type Vec } from "./kit";
import { Stage, UNIT } from "./stage";

const SPAN = 100;

/** A walk between the treetops, seen from slightly above. */
export class JungleStage extends Stage<JungleJump> {
  private platforms = new Pool<Platform>(this.scene, (platform) => this.buildPlatform(platform));
  private monkey = this.buildMonkey();
  private beacon: THREE.Mesh;
  private water: THREE.Mesh | null = null;
  /** Scenery that scrolls with the platforms, with its starting place. */
  private scrolling: { object: THREE.Object3D; x: number }[] = [];
  private swaying: THREE.Object3D[] = [];
  private drops: THREE.Object3D[] = [];
  private fireflies: THREE.Object3D[] = [];
  private birds: { obj: THREE.Group; offset: number; y: number; z: number }[] = [];

  constructor() {
    super();
    this.beacon = this.kit.ring(this.scene, 1.62, 0.07, "#d9ff67", [0, 0, 0], { glow: 1, opacity: 0.85 });
    this.beacon.rotation.x = Math.PI / 2;
    this.beacon.visible = false;
  }

  protected place(engine: JungleJump, x: number, y: number): Vec {
    return [(x - engine.view.w / 2) / UNIT, (240 - y) / UNIT, 0];
  }

  private scroll(object: THREE.Object3D, x: number) {
    this.scrolling.push({ object, x });
  }

  private buildScenery(world: World, scenery: THREE.Group) {
    const { kit } = this;
    this.scrolling = [];
    this.swaying = [];
    this.drops = [];
    this.fireflies = [];
    this.birds = [];
    this.scene.fog = new THREE.Fog(world.sky[1], 24, 62);
    this.sun.color.set(world.night ? "#a5b4fc" : "#fff7e0");
    this.sun.intensity = world.night ? 1.65 : 2.55;
    this.ambient.intensity = world.night ? 1.45 : 1.75;
    this.rim.color.set(world.volcano ? "#fb923c" : world.night ? "#38bdf8" : "#fef08a");
    this.rim.intensity = world.night ? 1.35 : 1.15;
    this.water = this.waterGrid(scenery, world.water, 130, 46, [0, -4.8, -12]);

    const sun = kit.ball(scenery, 2.4, world.light, [13, 9, -42], { glow: 1, smooth: true });
    sun.castShadow = false;
    (sun.material as THREE.MeshStandardMaterial).fog = false;
    kit.halo(scenery, 5.2, world.light, [13, 9, -42.5], 0.16);

    // Volumetric canopy sunbeams slicing gently across the jungle
    if (!world.night) {
      for (let i = 0; i < 4; i++) {
        const shaft = kit.box(scenery, [1.5, 22, 0.2], world.light, [-10 + i * 7.5, 4.5, -14 - (i % 2) * 5], {
          glow: 0.9,
          opacity: 0.08,
        });
        shaft.rotation.z = -0.34;
        shaft.castShadow = shaft.receiveShadow = false;
      }
    }

    // Swooping stylized tropical birds in the background sky
    if (!world.volcano) {
      for (let i = 0; i < 4; i++) {
        const bird = new THREE.Group();
        const col = i % 2 ? "#fbbf24" : "#38bdf8";
        const wingL = kit.box(bird, [0.55, 0.06, 0.2], col, [-0.26, 0, 0], { glow: 0.25 });
        const wingR = kit.box(bird, [0.55, 0.06, 0.2], col, [0.26, 0, 0], { glow: 0.25 });
        wingL.name = "wingL";
        wingR.name = "wingR";
        wingL.castShadow = wingR.castShadow = false;
        scenery.add(bird);
        this.birds.push({ obj: bird, offset: i * 19, y: 4.5 + i * 1.1, z: -15 - i * 3 });
      }
    }
    if (world.volcano) {
      const cone = kit.tube(scenery, 1.8, 11, 14, "#3b1410", [2, -0.5, -38], {}, 9);
      (cone.material as THREE.MeshStandardMaterial).fog = false; // Dark against the red haze.
      kit.tube(scenery, 1.6, 1.7, 0.8, "#fde047", [2, 6.7, -38], { glow: 1 }, 9);
      for (const x of [-1.2, 1.4]) kit.tube(scenery, 0.2, 0.7, 7, "#fde047", [2 + x * 1.6, 3.2, -34.2], { glow: 1 }).rotation.x = -0.58;
    }

    for (let i = 0; i < 19; i++) {
      const hill = kit.ball(scenery, [6 + noise(i) * 4, 4 + noise(i + 3) * 4, 4], world.far, [0, -5, -26 - noise(i + 8) * 6]);
      this.scroll(hill, (i / 19) * SPAN);
    }
    for (let i = 0; i < 40; i++) {
      const { tree, crown } = this.buildTree(world, i);
      tree.position.set(0, -5.4, -4.5 - noise(i + 40) * 17);
      scenery.add(tree);
      this.scroll(tree, (i / 40) * SPAN + noise(i) * 2);
      this.registerSway(tree, crown, 0.042 + noise(i + 7) * 0.025, i * 0.7);
    }
    for (let i = 0; i < 22; i++) {
      const rock = kit.rock(scenery, [1 + noise(i), 0.8, 0.9], world.near, [0, -5, -3 - noise(i + 2) * 6]);
      rock.rotation.y = i;
      this.scroll(rock, (i / 22) * SPAN + noise(i + 5) * 3);
    }
    for (let i = 0; i < 28; i++) {
      const vine = new THREE.Group();
      const length = 2 + noise(i + 30) * 3;
      kit.tube(vine, 0.07, 0.07, 1, world.near, [0, -length / 2, 0]).scale.y = length;
      for (let leaf = 0; leaf < 4; leaf++) {
        const side = leaf % 2 ? 1 : -1;
        kit.ball(vine, [0.36, 0.12, 0.2], world.leaf, [side * 0.25, -length * (0.35 + leaf * 0.2), 0]).rotation.z = side * 0.5;
      }
      vine.position.set(0, 7.6, -2.5 - noise(i + 12) * 5);
      scenery.add(vine);
      this.scroll(vine, (i / 28) * SPAN + noise(i + 6) * 2);
      this.swaying.push(vine);
    }
    if (world.falls) for (let i = 0; i < 6; i++) this.buildWaterfall(world, scenery, i);
    if (!world.night && !world.volcano) {
      for (let i = 0; i < 12; i++) this.scroll(kit.cloud(scenery, 1 + noise(i) * 0.8, [0, 5 + noise(i + 4) * 5, -30 - noise(i + 7) * 6]), (i / 12) * SPAN);
    }
    // Floating golden pollen / volcanic embers / glowing fireflies in every jungle world
    const motes = world.night ? 32 : 20;
    const moteColor = world.volcano ? "#fb923c" : world.night ? "#fef08a" : "#ecfccb";
    for (let i = 0; i < motes; i++) {
      const fly = kit.ball(scenery, 0.075, moteColor, [0, 0, 0], { glow: 1 });
      fly.castShadow = false;
      this.fireflies.push(fly);
    }

    // Falling floating 3D tropical leaves drifting through the canopy wind
    this.configureLeaves(
      world.volcano ? ["#fb923c", "#f97316", "#fde047"] : [world.leaf, world.near, "#a3e635", "#fde047"],
      0.92,
    );

    // Rich living jungle wildlife entering, watching the player, reacting, and leaving naturally!
    this.configureWildlife([
      { species: "monkey", weight: 2.2, yRange: [-1.2, 2.2], zRange: [-6.5, -2.5], speed: 3.4, scale: 1.0, sound: "monkey" },
      { species: "parrot", weight: 2.2, yRange: [1.5, 5.2], zRange: [-5.5, 3.5], speed: 4.8, scale: 1.05, sound: "chirp" },
      { species: "butterfly", weight: 2.4, yRange: [-1.5, 3.8], zRange: [-2.0, 4.5], speed: 2.4, scale: 0.95 },
      { species: "deer", weight: 1.5, yRange: [-4.7, -4.4], zRange: [-9.5, -4.2], speed: 2.9, scale: 1.15, sound: "rustle" },
      { species: "rabbit", weight: 1.6, yRange: [-4.6, -4.3], zRange: [-5.2, -2.2], speed: 3.6, scale: 1.0, sound: "rustle" },
      { species: "squirrel", weight: 1.5, yRange: [0.5, 3.2], zRange: [-6.0, -3.0], speed: 3.9, scale: 0.95 },
      { species: "elephant", weight: 0.9, yRange: [-4.8, -4.6], zRange: [-17.5, -12.5], speed: 1.6, scale: 1.35, sound: "rustle" },
    ]);
  }

  private buildTree(world: World, i: number) {
    const { kit } = this;
    const tree = new THREE.Group();
    const height = 7 + noise(i + 5) * 4;
    kit.tube(tree, 0.28, 0.5, 1, "#7a4a24", [0, height / 2, 0], {}, 7).scale.y = height;
    const crown = new THREE.Group();
    crown.position.y = height;
    for (let leaf = 0; leaf < 7; leaf++) {
      const angle = (leaf / 7) * Math.PI * 2 + i;
      const frond = kit.ball(crown, [1.5, 0.14, 0.45], leaf % 2 ? world.leaf : world.near, [Math.cos(angle) * 1.2, -0.15, Math.sin(angle) * 1.2]);
      frond.rotation.order = "YXZ";
      frond.rotation.set(0, -angle, -0.35);
    }
    for (let nut = 0; nut < 3; nut++) kit.ball(crown, 0.24, "#5b3416", [Math.cos(nut * 2.1) * 0.4, -0.35, Math.sin(nut * 2.1) * 0.4]);
    tree.add(crown);
    return { tree, crown };
  }

  private buildWaterfall(world: World, scenery: THREE.Group, i: number) {
    const { kit } = this;
    const fall = new THREE.Group();
    kit.rock(fall, [3.2, 7, 2.4], world.near, [-2.6, 1, -1]);
    kit.rock(fall, [3, 6.4, 2.4], world.near, [2.7, 0.6, -1]);
    kit.box(fall, [3, 10.5, 0.5], "#bae6fd", [0, 0, 0], { glow: 0.35 });
    for (let drop = 0; drop < 12; drop++) {
      const streak = kit.box(fall, [0.16, 1.5, 0.1], "#ffffff", [-1.3 + ((drop * 0.83) % 2.7), 0, 0.3], { glow: 0.8 });
      streak.castShadow = false;
      this.drops.push(streak);
    }
    for (let foam = 0; foam < 6; foam++) kit.ball(fall, 0.65, "#ffffff", [-1.6 + foam * 0.65, -4.8, 0.7], { glow: 0.3 });
    fall.position.set(0, 0.4, -11);
    scenery.add(fall);
    this.scroll(fall, (i / 6) * SPAN + 5);
  }

  private buildPlatform(platform: Platform) {
    const { kit } = this;
    const group = new THREE.Group();
    const seed = platform.x;
    kit.tube(group, 1.3, 0.45, 1.3, "#7a4a24", [0, -0.75, 0], {}, 8);
    kit.rock(group, [0.5, 0.6, 0.5], "#8a5a33", [0.3, -1.5, 0]);
    kit.tube(group, 1.45, 1.35, 0.28, "#84cc16", [0, -0.1, 0], {}, 10);
    // Decorative mossy wooden bridge slats inset into the top of each jungle platform
    for (let p = -1; p <= 1; p++) {
      kit.box(group, [1.55, 0.06, 0.34], "#92400e", [0, 0.05, p * 0.44]);
    }
    for (let i = 0; i < 9; i++) {
      const angle = i * 0.7 + seed;
      kit.tube(group, 0, 0.1, 0.32, "#a3e635", [Math.cos(angle) * 1.2, 0.16, Math.sin(angle) * 1.2], {}, 4);
    }
    const flower = ["#f472b6", "#fbbf24", "#ffffff"][Math.floor(noise(seed) * 3)];
    kit.ball(group, 0.13, flower, [0.9, 0.16, 0.8], { glow: 0.3 });
    kit.ball(group, 0.11, flower, [-1, 0.14, 0.6], { glow: 0.3 });

    const item = new THREE.Group();
    item.name = "item";
    if (platform.item === "coin") kit.coin(item, 0.36, [0, 0, 0]);
    if (platform.item === "star") kit.star(item, 0.45, "#fbbf24", [0, 0, 0]);
    if (platform.item === "heart") kit.heart(item, 0.4, [0, 0, 0]);
    if (platform.item === "banana") {
      for (const turn of [-0.35, 0.1]) {
        const banana = kit.ring(item, 0.42, 0.13, "#facc15", [0, 0.2, turn * 0.4], { glow: 0.25 }, 2.1);
        banana.rotation.z = Math.PI + 0.5 + turn;
      }
    }
    item.position.y = 2.65;
    group.add(item);
    if (platform.enemy) group.add(platform.enemy === "snake" ? this.buildSnake() : this.buildCroc());
    return group;
  }

  private buildSnake() {
    const { kit } = this;
    const snake = new THREE.Group();
    snake.name = "enemy";
    for (let i = 0; i < 9; i++) {
      const angle = i * 0.75;
      const radius = 0.75 - i * 0.045;
      kit.ball(snake, 0.27, i % 2 ? "#c026d3" : "#e879f9", [Math.cos(angle) * radius, 0.25 + i * 0.07, Math.sin(angle) * radius]);
    }
    const head = new THREE.Group();
    head.name = "head";
    kit.tube(head, 0.2, 0.26, 0.8, "#c026d3", [0, -0.35, 0]);
    kit.ball(head, [0.36, 0.28, 0.44], "#c026d3", [0, 0.1, 0.1]);
    kit.eyes(head, 0.18, 0.26, 0.36, 0.09);
    kit.box(head, [0.06, 0.03, 0.4], "#f43f5e", [0, 0, 0.65], { glow: 0.4 });
    head.position.set(0, 1.25, 0.2);
    head.rotation.y = -0.7;
    snake.add(head);
    return snake;
  }

  private buildCroc() {
    const { kit } = this;
    const croc = new THREE.Group();
    croc.name = "enemy";
    kit.ball(croc, [0.95, 0.38, 0.5], "#4d7c0f", [0.35, 0.45, 0]);
    for (let i = 0; i < 4; i++) kit.tube(croc, 0, 0.13, 0.28, "#365314", [0.9 - i * 0.35, 0.88, 0], {}, 4);
    for (const [x, z] of [[-0.1, 0.45], [0.8, 0.45], [-0.1, -0.45], [0.8, -0.45]]) kit.ball(croc, [0.2, 0.16, 0.2], "#4d7c0f", [x, 0.16, z]);
    const jaw = new THREE.Group();
    jaw.name = "head";
    kit.box(jaw, [0.95, 0.16, 0.5], "#65a30d", [-0.5, 0.08, 0]);
    for (let i = 0; i < 4; i++) kit.tube(jaw, 0.06, 0, 0.16, "#ffffff", [-0.85 + i * 0.22, -0.06, 0.2], {}, 4);
    for (const z of [-0.16, 0.16]) {
      kit.ball(jaw, 0.15, "#ffffff", [-0.05, 0.26, z]);
      kit.ball(jaw, 0.07, "#171717", [-0.12, 0.29, z + (z > 0 ? 0.08 : 0)]);
    }
    jaw.position.set(-0.35, 0.5, 0);
    croc.add(jaw);
    kit.box(croc, [0.95, 0.14, 0.46], "#4d7c0f", [-0.85, 0.34, 0]);
    croc.rotation.y = 0.45;
    return croc;
  }

  private buildMonkey() {
    const { kit } = this;
    const fur = "#92400e";
    const skin = "#fcd9a8";
    const monkey = new THREE.Group();
    const part = (name: string, at: Vec) => {
      const group = new THREE.Group();
      group.name = name;
      group.position.set(...at);
      monkey.add(group);
      return group;
    };
    kit.ball(monkey, [0.46, 0.54, 0.42], fur, [0, 0.78, 0], { smooth: true });
    kit.ball(monkey, [0.3, 0.38, 0.2], skin, [0, 0.74, 0.28], { smooth: true });
    const head = part("head", [0, 1.62, 0]);
    kit.ball(head, 0.52, fur, [0, 0, 0], { smooth: true });
    kit.ball(head, [0.4, 0.36, 0.22], skin, [0, -0.06, 0.38], { smooth: true });
    kit.ball(head, [0.07, 0.05, 0.06], "#5b2c0b", [0, -0.02, 0.6], { smooth: true });
    for (const side of [-1, 1]) {
      kit.ball(head, 0.2, fur, [side * 0.54, 0, 0], { smooth: true });
      kit.ball(head, [0.12, 0.12, 0.08], skin, [side * 0.56, 0, 0.14], { smooth: true });
    }
    kit.eyes(head, 0.17, 0.1, 0.55, 0.08).forEach((eye) => (eye.name = "eye"));
    kit.ball(head, [0.12, 0.05, 0.05], "#7f1d1d", [0, -0.2, 0.55], { smooth: true }).name = "mouth";
    kit.tube(head, 0.68, 0.72, 0.07, "#ca8a04", [0, 0.34, 0], {}, 18);
    kit.tube(head, 0.34, 0.44, 0.36, "#eab308", [0, 0.54, 0], {}, 18);
    kit.tube(head, 0.45, 0.46, 0.09, "#ef4444", [0, 0.42, 0], {}, 18);
    for (const side of [-1, 1]) {
      const arm = part(side < 0 ? "armL" : "armR", [side * 0.42, 1.1, 0]);
      kit.tube(arm, 0.12, 0.1, 0.62, fur, [0, -0.3, 0]);
      kit.ball(arm, 0.15, skin, [0, -0.64, 0], { smooth: true });
      const leg = part(side < 0 ? "legL" : "legR", [side * 0.22, 0.4, 0]);
      kit.tube(leg, 0.14, 0.12, 0.36, fur, [0, -0.14, 0]);
      kit.ball(leg, [0.17, 0.1, 0.26], skin, [0, -0.32, 0.08], { smooth: true });
    }
    const tail = part("tail", [0, 0.55, -0.35]);
    const curl = kit.ring(tail, 0.36, 0.07, fur, [0, 0.35, -0.2], {}, 4.4);
    curl.rotation.y = Math.PI / 2;
    this.scene.add(monkey);
    return monkey;
  }

  protected update(engine: JungleJump) {
    const { clock, world, view } = engine;
    this.useTheme(world, world.sky, (theme, scenery) => this.buildScenery(theme, scenery));
    const travelled = engine.travelled / UNIT;
    const wind = this.windAt(clock, engine.shake);
    for (const { object, x } of this.scrolling) object.position.x = wrap(x - travelled, SPAN);
    this.swaying.forEach((vine, i) => (vine.rotation.z = Math.sin(clock * 1.4 + i) * 0.14 + wind * 0.1));
    this.drops.forEach((drop, i) => (drop.position.y = 4.4 - ((clock * 6 + noise(i) * 9.5) % 9.5)));
    this.fireflies.forEach((fly, i) => {
      fly.position.set(wrap(noise(i) * 26 + Math.sin(clock * 0.6 + i) * 1.4, 26), -2 + noise(i + 9) * 7 + Math.sin(clock + i * 2) * 0.5, 2 - noise(i + 4) * 8);
      fly.scale.setScalar(0.05 + Math.abs(Math.sin(clock * 2 + i)) * 0.07);
    });
    this.birds.forEach((b, i) => {
      b.obj.position.set(wrap(b.offset + clock * 2.8, 72), b.y + Math.sin(clock * 2.2 + i) * 0.6, b.z);
      const flap = Math.sin(clock * 9 + i * 2) * 0.65;
      b.obj.getObjectByName("wingL")!.rotation.z = flap;
      b.obj.getObjectByName("wingR")!.rotation.z = -flap;
    });
    if (this.water) {
      this.water.position.y = (240 - engine.waterY) / UNIT;
      this.ripple(this.water, clock, 0.14, travelled);
    }

    const nextPlatform = engine.platforms[engine.index + 1];
    this.beacon.visible = nextPlatform !== undefined;
    if (nextPlatform) {
      const [bx, by] = this.place(engine, engine.screenX(nextPlatform.x), nextPlatform.y);
      this.beacon.position.set(bx, by + 0.16, 0);
      this.beacon.scale.setScalar(1 + Math.sin(clock * 6) * 0.07);
      const bMat = this.beacon.material as THREE.MeshStandardMaterial;
      const bCol = nextPlatform.enemy ? "#fb7185" : "#d9ff67";
      bMat.color.set(bCol);
      bMat.emissive.set(bCol);
    }

    const near = engine.platforms.filter((platform) => Math.abs(engine.screenX(platform.x) - view.w / 2) < view.w / 2 + 320);
    this.platforms.sync(near, (model, platform) => {
      const i = engine.platforms.indexOf(platform);
      const sink = i === engine.index ? engine.sinking : 0;
      const [x, y] = this.place(engine, engine.screenX(platform.x), platform.y + sink);
      model.position.set(x, y + Math.sin(clock * 1.5 + i) * 0.04, 0);
      if (i === engine.goal && !model.getObjectByName("goal")) {
        const goal = this.kit.flag(model, 2.4, "#f43f5e", [0.95, 0, -0.4]);
        goal.name = "goal";
      }
      const item = model.getObjectByName("item")!;
      item.visible = platform.item !== null;
      // Bananas and stars swing instead of spinning, so they never turn edge-on.
      item.rotation.y = platform.item === "coin" ? clock * 2 + i : Math.sin(clock * 2 + i) * 0.7;
      const enemy = model.getObjectByName("enemy");
      if (enemy) {
        enemy.visible = platform.enemy !== null;
        const head = enemy.getObjectByName("head")!;
        if (platform.enemy === "croc") head.rotation.z = -0.25 - Math.abs(Math.sin(clock * 4)) * 0.35;
        else head.position.x = Math.sin(clock * 4) * 0.15;
      }
    });

    const { pose } = engine;
    const [x, y] = this.place(engine, pose.x, pose.y + 6);
    const { monkey } = this;
    monkey.position.set(x, y, 0);
    // Expressive squash & stretch during jump arc
    const stretch = pose.hopping ? 1 + Math.sin(pose.hop * Math.PI) * 0.18 : 1;
    const squash = pose.hopping ? 1 - Math.sin(pose.hop * Math.PI) * 0.09 : 1;
    monkey.scale.set(1.12 * squash, 1.12 * stretch, 1.12 * squash);
    this.accentLight.color.set(world.volcano ? "#fb923c" : "#fef08a");
    this.accentLight.intensity = 2.6 + Math.min(engine.combo, 20) * 0.08;
    this.accentLight.position.set(x, y + 2.2, 3.2);
    // Turned towards the next platform, and a somersault on the longer way up.
    monkey.rotation.y = pose.dance > 0 ? 0 : 0.75;
    monkey.rotation.x = pose.hopping ? Math.sin(pose.hop * Math.PI) * 0.35 : 0;
    const swing = Math.sin(clock * 4) * 0.12;
    const up = pose.hopping || pose.scared || pose.dance > 0;
    for (const side of [-1, 1]) {
      const name = side < 0 ? "L" : "R";
      monkey.getObjectByName("arm" + name)!.rotation.z = side * (up ? 2.5 + Math.sin(clock * 22) * 0.15 : 0.35 + swing);
      monkey.getObjectByName("leg" + name)!.rotation.x = pose.hopping ? side * 0.7 : 0;
    }
    monkey.getObjectByName("head")!.rotation.z = swing * 0.4;
    monkey.getObjectByName("tail")!.rotation.x = swing;
    monkey.getObjectByName("mouth")!.scale.y = up ? 0.14 : 0.05;
    monkey.traverse((part) => {
      if (part.name === "eye") part.scale.y = 0.1 * (pose.scared ? 1.5 : blink(clock));
    });

    this.camera.position.set(-1.5 + Math.sin(clock * 0.25) * 0.55, 4.2 + Math.max(y * 0.18, -0.4), 17.4);
    this.camera.lookAt(0.4, 0.15 + Math.max(y * 0.12, -0.2), 0);
  }

  labels(ctx: CanvasRenderingContext2D, engine: JungleJump, at: (x: number, y: number, lift?: number) => Point) {
    for (let i = engine.platforms.length - 1; i > engine.index; i--) {
      const platform = engine.platforms[i];
      const x = engine.screenX(platform.x);
      if (x > engine.view.w + 60) continue;
      const active = i === engine.index + 1;
      const point = at(x, platform.y, platform.enemy ? 2.5 : 1.25);
      drawLabel(ctx, engine.view.w, platform.text, active ? engine.typed : 0, point.x, point.y, {
        active,
        danger: platform.enemy !== null,
        size: active ? 25 : 19,
      });
    }
  }
}
