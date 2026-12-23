import * as THREE from "three";
import { drawBalloonText } from "../art";
import { noise, type Point } from "../engine";
import { RAINBOW, type Animal, type Balloon, type Land, type LetterBalloons } from "../letter-balloons";
import { blink, Pool, wrap, type Vec } from "./kit";
import { Stage, UNIT } from "./stage";

const FLOWERS = ["#ef4444", "#f97316", "#ffffff", "#3b82f6", "#a855f7", "#ec4899"];

/** Shiny balloons rising over soft hills, with an animal friend watching. */
export class BalloonStage extends Stage<LetterBalloons> {
  private balloons = new Pool<Balloon>(this.scene, (balloon) => this.buildBalloon(balloon));
  private animal: THREE.Group | null = null;
  private clouds: { object: THREE.Object3D; x: number; speed: number }[] = [];
  private twinkles: THREE.Object3D[] = [];
  private windmillBlades: THREE.Group | null = null;
  private targetHalo: THREE.Mesh;
  private rainbowSkin: THREE.MeshStandardMaterial | null = null;

  constructor() {
    super();
    this.targetHalo = this.kit.ring(this.scene, 1.25, 0.075, "#fde047", [0, 0, 0], { glow: 1, opacity: 0.9 });
    this.targetHalo.visible = false;
  }

  protected place(engine: LetterBalloons, x: number, y: number): Vec {
    return [(x - engine.view.w / 2) / UNIT, (240 - y) / UNIT, 0];
  }

  private buildScenery(land: Land, scenery: THREE.Group) {
    const { kit } = this;
    this.clouds = [];
    this.twinkles = [];
    this.windmillBlades = null;
    this.scene.fog = new THREE.Fog(land.sky[1], 72, 200);
    this.sun.color.set(land.stars ? "#c7d2fe" : "#fffbeb");
    this.sun.intensity = land.stars ? 1.0 : 1.4;
    this.ambient.intensity = land.stars ? 0.65 : 0.82;
    this.rim.color.set(land.stars ? "#a5b4fc" : "#fef08a");
    this.rim.intensity = 0.4;
    const sun = kit.ball(scenery, 2.4, land.sun, [15, 10, -44], { glow: 0.75, smooth: true });
    sun.castShadow = false;
    (sun.material as THREE.MeshStandardMaterial).fog = false;
    kit.halo(scenery, 4.4, land.sun, [15, 10, -44.5], 0.06);

    // Charming animated 3D meadow windmill in the background hills
    const mill = new THREE.Group();
    mill.position.set(11.5, -5.8, -17);
    kit.tube(mill, 0.65, 1.2, 4.4, "#fef3c7", [0, 2.2, 0], {}, 10);
    kit.tube(mill, 0, 0.95, 1.2, "#f97316", [0, 4.9, 0], {}, 10);
    const blades = new THREE.Group();
    blades.position.set(0, 4.1, 0.8);
    for (let b = 0; b < 4; b++) {
      const arm = new THREE.Group();
      arm.rotation.z = (b * Math.PI) / 2;
      kit.box(arm, [0.16, 2.2, 0.08], "#92400e", [0, 1.1, 0]);
      kit.box(arm, [0.55, 1.5, 0.04], "#ffffff", [0.24, 1.35, 0.04], { glow: 0.15 });
      blades.add(arm);
    }
    kit.ball(blades, 0.22, "#fbbf24", [0, 0, 0.06], { shiny: true });
    mill.add(blades);
    scenery.add(mill);
    this.windmillBlades = blades;

    kit.box(scenery, [200, 1, 60], land.grass, [0, -6.3, -22]).castShadow = false;
    for (let i = 0; i < 17; i++) {
      kit.ball(scenery, [6 + noise(i) * 4, 2.5 + noise(i + 4) * 3, 5], land.hill, [(i - 8) * 7 + noise(i) * 3, -6.2, -18 - noise(i + 8) * 12], { smooth: true });
    }
    if (!land.stars) {
      RAINBOW.forEach((color, i) => {
        const arc = kit.ring(scenery, 17 - i * 0.6, 0.31, color, [-6, -8, -38], { glow: 0.5, opacity: 0.6 }, Math.PI);
        arc.receiveShadow = false;
      });
    }
    for (let i = 0; i < 26; i++) {
      const tree = new THREE.Group();
      kit.tube(tree, 0.16, 0.22, 1.2, "#7a4a24", [0, 0.6, 0], { tex: "bark" });
      const crown = new THREE.Group();
      kit.ball(crown, 0.95, land.hill, [0, 1.7, 0], { tex: "grass" });
      kit.ball(crown, 0.65, land.grass, [0.5, 2.1, 0.2], { tex: "grass" });
      tree.add(crown);
      tree.position.set((noise(i) - 0.5) * 64, -5.8, -7 - noise(i + 6) * 9);
      tree.scale.setScalar(0.8 + noise(i + 2) * 0.8);
      scenery.add(tree);
      this.registerSway(tree, crown, 0.05, i * 0.8);
    }
    for (let i = 0; i < 64; i++) {
      const flower = new THREE.Group();
      const color = FLOWERS[i % FLOWERS.length];
      for (let petal = 0; petal < 5; petal++) {
        const angle = (petal / 5) * Math.PI * 2;
        kit.ball(flower, 0.1, color, [Math.cos(angle) * 0.13, 0.36, Math.sin(angle) * 0.13], { glow: 0.2 });
      }
      kit.ball(flower, 0.09, "#fde047", [0, 0.4, 0], { glow: 0.4 });
      kit.tube(flower, 0.025, 0.025, 0.36, "#15803d", [0, 0.18, 0]);
      flower.position.set((noise(i + 70) - 0.5) * 42, -5.8, 3 - noise(i + 30) * 9);
      scenery.add(flower);
      this.registerSway(flower, undefined, 0.09, i * 0.5);
    }
    for (let i = 0; i < 16; i++) {
      const object = kit.cloud(scenery, 0.9 + noise(i) * 0.9, [0, 1 + noise(i + 3) * 10, -20 - noise(i + 6) * 14], land.stars ? "#a5b4fc" : "#ffffff");
      this.clouds.push({ object, x: noise(i + 9) * 110, speed: 0.3 + noise(i + 1) * 0.5 });
    }
    if (land.stars) {
      for (let i = 0; i < 46; i++) {
        const star = kit.star(scenery, 0.16 + noise(i) * 0.2, "#fef9c3", [(noise(i + 5) - 0.5) * 90, 1 + noise(i + 8) * 14, -40]);
        this.twinkles.push(star);
      }
    }
    if (this.animal) this.scene.remove(this.animal);
    this.animal = this.buildAnimal(land.animal);
    this.scene.add(this.animal);

    // Drifting rainbow flower petals & colorful living meadow wildlife!
    this.configureLeaves(["#f472b6", "#fbbf24", "#38bdf8", "#4ade80", "#c084fc"], 0.72);
    this.configureWildlife([
      { species: "butterfly", weight: 2.8, yRange: [-3.5, 3.8], zRange: [-3.0, 4.5], speed: 2.5, scale: 1.05 },
      { species: "parrot", weight: 2.2, yRange: [0.8, 5.2], zRange: [-8.0, 3.2], speed: 4.6, scale: 1.0, sound: "chirp" },
      { species: "rabbit", weight: 1.8, yRange: [-5.75, -5.7], zRange: [-6.5, -1.5], speed: 3.3, scale: 1.1, sound: "rustle" },
      { species: "deer", weight: 1.1, yRange: [-5.75, -5.7], zRange: [-13.0, -8.5], speed: 2.5, scale: 1.15 },
      { species: "squirrel", weight: 1.4, yRange: [-5.75, -5.7], zRange: [-5.5, -2.5], speed: 3.6, scale: 1.0 },
    ]);
  }

  private buildBalloon(balloon: Balloon) {
    const { kit } = this;
    const group = new THREE.Group();
    const look = { shiny: true, clearcoat: 1, rough: 0.08, glow: balloon.kind === "gold" ? 0.45 : 0.16 };
    const body = kit.ball(group, [0.82, 0.95, 0.82], balloon.color, [0, 0, 0], look);
    if (balloon.kind === "rainbow") {
      if (!this.rainbowSkin) {
        this.rainbowSkin = kit.material("#ffffff", { shiny: true, opacity: 1, smooth: true });
        this.rainbowSkin.map = this.rainbowSkin.emissiveMap = kit.stripes(RAINBOW);
        this.rainbowSkin.emissiveIntensity = 0.3;
      }
      body.material = this.rainbowSkin;
    }
    kit.tube(group, 0.04, 0.16, 0.2, balloon.color, [0, -1.02, 0], look);
    const string = new THREE.Group();
    string.name = "string";
    string.position.y = -1.1;
    kit.tube(string, 0.018, 0.018, 1.2, "#f8fafc", [0, -0.6, 0]);
    group.add(string);
    // Glint of the sun on the upper left
    kit.ball(group, [0.15, 0.24, 0.06], "#ffffff", [-0.38, 0.46, 0.6], { glow: 0.8, opacity: 0.75, smooth: true }).rotation.z = -0.5;
    if (balloon.kind === "gold") {
      const orbit = new THREE.Group();
      orbit.name = "orbit";
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2;
        kit.star(orbit, 0.2, "#fef08a", [Math.cos(angle) * 1.25, 0, Math.sin(angle) * 1.25]);
      }
      group.add(orbit);
    }
    if (balloon.kind === "heart") kit.heart(group, 0.32, [0.6, 0.85, 0.5], "#ffffff");
    return group;
  }

  private buildAnimal(animal: Animal) {
    const { kit } = this;
    const smooth = { smooth: true };
    const fur = { bunny: "#f5f5f4", panda: "#ffffff", lion: "#fbbf24", frog: "#4ade80", owl: "#a16207" }[animal];
    const dark = { bunny: "#f9a8d4", panda: "#27272a", lion: "#b45309", frog: "#16a34a", owl: "#713f12" }[animal];
    const limbs = animal === "panda" ? dark : fur;
    const body = new THREE.Group();
    kit.ball(body, [0.72, 0.8, 0.62], fur, [0, 0.85, 0], smooth);
    kit.ball(body, [0.46, 0.56, 0.3], animal === "owl" ? "#fde68a" : "#ffffff", [0, 0.8, 0.4], smooth);
    const head = new THREE.Group();
    head.name = "head";
    head.position.y = 2.1;
    kit.ball(head, [0.84, 0.76, 0.72], fur, [0, 0, 0], smooth);
    if (animal === "lion") {
      for (let i = 0; i < 13; i++) {
        const angle = (i / 13) * Math.PI * 2;
        kit.ball(head, 0.34, dark, [Math.cos(angle) * 0.86, Math.sin(angle) * 0.82, -0.18]);
      }
    }
    for (const side of [-1, 1]) {
      if (animal === "bunny") {
        const ear = kit.ball(head, [0.2, 0.72, 0.13], fur, [side * 0.34, 1.15, 0], smooth);
        kit.ball(head, [0.1, 0.5, 0.06], dark, [side * 0.35, 1.15, 0.11], smooth).rotation.z = -side * 0.15;
        ear.rotation.z = -side * 0.15;
      } else if (animal === "owl") {
        kit.tube(head, 0, 0.26, 0.6, fur, [side * 0.52, 0.72, 0], {}, 6).rotation.z = -side * 0.35;
        kit.ball(head, [0.34, 0.34, 0.14], "#fef3c7", [side * 0.32, 0.06, 0.6], smooth);
      } else {
        const frog = animal === "frog";
        kit.ball(head, frog ? 0.3 : 0.27, animal === "panda" ? dark : fur, [side * (frog ? 0.46 : 0.6), frog ? 0.66 : 0.6, frog ? 0.2 : 0], smooth);
      }
      if (animal === "panda") kit.ball(head, [0.24, 0.28, 0.1], dark, [side * 0.31, 0.04, 0.62], smooth).rotation.z = side * 0.4;
      kit.ball(head, [0.13, 0.08, 0.06], "#fda4af", [side * 0.52, -0.2, 0.55], smooth);
      const arm = new THREE.Group();
      arm.name = side < 0 ? "armL" : "armR";
      arm.position.set(side * 0.62, 1.3, 0);
      kit.ball(arm, [0.19, 0.46, 0.2], limbs, [side * 0.08, -0.38, 0], smooth);
      body.add(arm);
      kit.ball(body, [0.28, 0.18, 0.4], limbs, [side * 0.36, 0.14, 0.2], smooth);
    }
    const eyes = animal === "frog" ? kit.eyes(head, 0.46, 0.7, 0.48, 0.12) : kit.eyes(head, 0.31, 0.06, animal === "owl" || animal === "panda" ? 0.75 : 0.68, 0.1);
    eyes.forEach((eye) => {
      eye.name = "eye";
      if (animal === "panda") eye.material = kit.material("#ffffff", { glow: 0.5 });
    });
    if (animal === "owl") kit.tube(head, 0, 0.13, 0.3, "#f59e0b", [0, -0.12, 0.8], {}, 6).rotation.x = 2;
    else {
      if (animal !== "frog") kit.ball(head, [0.11, 0.08, 0.08], animal === "bunny" ? dark : "#292524", [0, -0.12, 0.74], smooth);
      const smile = kit.ring(head, animal === "frog" ? 0.3 : 0.15, 0.028, "#292524", [0, -0.16, 0.68], {}, Math.PI);
      smile.rotation.z = Math.PI;
    }
    body.add(head);
    return body;
  }

  protected update(engine: LetterBalloons) {
    const { clock, land, view } = engine;
    this.useTheme(land, land.sky, (theme, scenery) => this.buildScenery(theme, scenery));
    for (const cloud of this.clouds) cloud.object.position.x = wrap(cloud.x + clock * cloud.speed, 110);
    this.twinkles.forEach((star, i) => (star.rotation.z = Math.sin(clock * 1.5 + i) * 0.5));
    if (this.windmillBlades) this.windmillBlades.rotation.z = -clock * 0.75;

    this.targetHalo.visible = engine.target !== null;
    if (engine.target) {
      const [hx, hy] = this.place(engine, engine.target.x, engine.target.y);
      this.targetHalo.position.set(hx, hy, -0.3);
      this.targetHalo.rotation.z = clock * 2.5;
      this.targetHalo.scale.setScalar(1.08 + Math.sin(clock * 7) * 0.08);
      this.accentLight.color.set(engine.target.color);
      this.accentLight.intensity = 0.85;
      this.accentLight.position.set(hx, hy, 2.5);
    } else {
      this.accentLight.intensity = 0;
    }

    const big = engine.options.mode === "abc";
    const wind = this.windAt(clock, engine.shake);
    this.balloons.sync(engine.balloons, (model, balloon) => {
      const [x, y] = this.place(engine, balloon.x, balloon.y);
      model.position.set(x + wind * 0.14, y + Math.sin(clock * 2.6 + balloon.seed) * 0.08, 0);
      const size = (big ? 2.1 : 1 + Math.max(balloon.text.length - 1, 0) * 0.14) * (balloon === engine.target ? 1.12 : 1);
      model.scale.setScalar(size);
      model.rotation.z = Math.sin(clock * 1.6 + balloon.seed) * 0.1 + wind * 0.09;
      model.rotation.y = Math.sin(clock * 0.8 + balloon.seed) * 0.3;
      model.getObjectByName("string")!.rotation.z = Math.sin(clock * 2 + balloon.seed) * 0.25 + wind * 0.15;
      const orbit = model.getObjectByName("orbit");
      if (orbit) orbit.rotation.y = clock * 2.5;
    });

    const { animal } = this;
    if (animal) {
      const happy = engine.cheer > 0 || engine.outcome === "won";
      animal.position.set((Math.min(view.w * 0.14, 110) - view.w / 2) / UNIT, -5.75 + (happy ? Math.abs(Math.sin(clock * 11)) * 0.6 : 0), -1.4);
      animal.rotation.y = 0.45;
      animal.getObjectByName("head")!.rotation.z = Math.sin(clock * 1.6) * 0.08;
      for (const side of [-1, 1]) {
        animal.getObjectByName(side < 0 ? "armL" : "armR")!.rotation.z = side * (happy ? 2.6 + Math.sin(clock * 20) * 0.2 : 0.4 + Math.sin(clock * 2) * 0.08);
      }
      animal.traverse((part) => {
        if (part.name === "eye") part.scale.y = 0.125 * blink(clock);
      });
    }

    this.camera.position.set(Math.sin(clock * 0.2) * 0.6, 0.6, 17);
    this.camera.lookAt(0, 0, 0);
  }

  labels(ctx: CanvasRenderingContext2D, engine: LetterBalloons, at: (x: number, y: number, lift?: number) => Point) {
    const big = engine.options.mode === "abc";
    for (const balloon of engine.balloons) {
      const point = at(balloon.x, balloon.y);
      drawBalloonText(ctx, balloon.text, balloon.typed, point.x, point.y, big);
    }
    engine.drawCaption(ctx);
  }
}
