import * as THREE from "three";
import { drawLabel, roundBox } from "../art";
import { noise, type Point } from "../engine";
import type { Area, Obstacle, PenguinTrek, Treat } from "../penguin-trek";
import { blink, Pool, wrap, type Vec } from "./kit";
import { Stage, UNIT } from "./stage";

const SPAN = 108;
const FLAKES = 640;

/** An ice shelf between the mountains and the sea, seen from the front left. */
export class PenguinStage extends Stage<PenguinTrek> {
  private obstacles = new Pool<Obstacle>(this.scene, (obstacle) => this.buildObstacle(obstacle.kind));
  private treats = new Pool<Treat>(this.scene, (treat) => this.buildTreat(treat.kind));
  private snowballs = new Pool<{ x: number; y: number }>(this.scene, () => {
    const ball = new THREE.Group();
    this.kit.ball(ball, 0.28, "#ffffff", [0, 0, 0], { glow: 0.2 });
    return ball;
  });
  private pip = this.buildPenguin();
  private yeti = this.buildYeti();
  private finish = this.kit.flag(this.scene, 3.6, "#22c55e", [0, 0, -0.6]);
  private flakes = this.buildSnow();
  private water: THREE.Mesh | null = null;
  private scrolling: { object: THREE.Object3D; x: number }[] = [];
  private ribbons: THREE.Mesh[] = [];

  protected place(engine: PenguinTrek, x: number, y: number): Vec {
    return [(x - engine.view.w / 2) / UNIT, (engine.groundY - y) / UNIT, 0];
  }

  private buildSnow() {
    const geometry = this.kit.geometry("snow", () =>
      new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3)),
    );
    const flakes = new THREE.Points(geometry, new THREE.PointsMaterial({ color: "#ffffff", size: 0.13, transparent: true, opacity: 0.95 }));
    flakes.frustumCulled = false;
    this.scene.add(flakes);
    return flakes;
  }

  private buildScenery(area: Area, scenery: THREE.Group) {
    const { kit } = this;
    this.scrolling = [];
    this.ribbons = [];
    this.scene.fog = new THREE.Fog(area.sky[1], area.storm ? 46 : 68, area.storm ? 130 : 190);
    this.sun.color.set(area.aurora ? "#c7d2fe" : "#fffaf0");
    this.sun.intensity = area.aurora ? 0.95 : 1.25;
    this.ambient.intensity = area.aurora ? 0.65 : 0.72;
    this.rim.color.set(area.aurora ? "#34d399" : "#7dd3fc");
    this.rim.intensity = 0.45;
    const scroll = (object: THREE.Object3D, x: number) => this.scrolling.push({ object, x });

    kit.box(scenery, [140, 2, 26], "#f8fafc", [0, -1, -10], { rough: 0.45 }).castShadow = false;
    kit.box(scenery, [140, 2.4, 0.5], area.ice, [0, -1.4, 3.05], { shiny: true, clearcoat: 0.8 }).castShadow = false;
    this.water = this.waterGrid(scenery, "#0284c7", 140, 22, [0, -2, 14], 0.9);
    const sun = kit.ball(scenery, 2.2, area.sun, [15, 12, -50], { glow: 1, smooth: true });
    sun.castShadow = false;
    (sun.material as THREE.MeshStandardMaterial).fog = false;
    kit.halo(scenery, 4.2, area.sun, [15, 12, -50.5], 0.06);

    // Glistening crystal ice lanterns marking the expedition path
    for (let i = 0; i < 12; i++) {
      const lantern = new THREE.Group();
      kit.tube(lantern, 0.08, 0.12, 1.6, "#475569", [0, 0.8, 0]);
      kit.crystal(lantern, [0.22, 0.34, 0.22], area.aurora ? "#34d399" : "#38bdf8", [0, 1.8, 0], 0.95);
      lantern.position.set(0, 0, -2.5);
      scenery.add(lantern);
      scroll(lantern, (i / 12) * SPAN + 3);
    }

    for (let i = 0; i < 24; i++) {
      const height = 6 + noise(i) * 8;
      const mountain = new THREE.Group();
      kit.tube(mountain, 0, 1, 1, area.hills, [0, 0.5, 0], {}, 6).scale.set(height * 0.62, height, height * 0.62);
      const cap = kit.tube(mountain, 0, 1, 1, "#ffffff", [0, 0.5, 0], { glow: 0.1 }, 6);
      cap.scale.set(height * 0.62 * 0.4, height * 0.4, height * 0.62 * 0.4);
      cap.position.y = height * 0.81;
      mountain.children[0].position.y = height / 2;
      mountain.position.set(0, -0.6, -15 - noise(i + 5) * 13);
      mountain.rotation.y = i;
      scenery.add(mountain);
      scroll(mountain, (i / 24) * SPAN);
    }
    for (let i = 0; i < 33; i++) {
      if (area.trees) {
        const tree = new THREE.Group();
        kit.tube(tree, 0.14, 0.18, 0.7, "#7a4a24", [0, 0.3, 0], { tex: "bark" });
        const crown = new THREE.Group();
        for (let layer = 0; layer < 3; layer++) {
          kit.tube(crown, 0, 1.1 - layer * 0.26, 1.1, "#2f6f63", [0, 1 + layer * 0.65, 0], {}, 7);
          kit.tube(crown, 0, 0.62 - layer * 0.14, 0.6, "#ffffff", [0, 1.28 + layer * 0.65, 0], { tex: "snow" }, 7);
        }
        tree.add(crown);
        tree.scale.setScalar(0.9 + noise(i) * 0.9);
        tree.position.z = -3 - noise(i + 4) * 8;
        scenery.add(tree);
        scroll(tree, (i / 33) * SPAN + noise(i + 9) * 2);
        this.registerSway(tree, crown, area.storm ? 0.085 : 0.045, i * 0.6);
      } else {
        const ice = kit.crystal(
          scenery,
          [0.5 + noise(i) * 0.75, 0.9 + noise(i + 1) * 2.1, 0.55],
          area.ice,
          [0, 0.7, -3 - noise(i + 4) * 8],
          0.22,
        );
        ice.rotation.y = i;
        scroll(ice, (i / 33) * SPAN + noise(i + 9) * 2);
      }
    }
    for (let i = 0; i < 27; i++) {
      // Lumps of snow on the edge and ice floating in the sea
      const lump = kit.ball(scenery, [0.6 + noise(i) * 0.5, 0.28, 0.5], "#ffffff", [0, 0, 2.5]);
      scroll(lump, (i / 27) * SPAN + noise(i) * 3);
      const floe = kit.tube(scenery, 1, 0.85, 0.5, "#e0f2fe", [0, -1.85, 5 + noise(i + 2) * 8], {}, 7);
      floe.scale.x = floe.scale.z = 0.6 + noise(i + 3) * 0.9;
      scroll(floe, (i / 27) * SPAN + noise(i + 6) * 3);
    }
    // Wind-blown swirling 3D ice crystals & living polar wildlife colony across every arctic area!
    this.configureLeaves(["#ffffff", "#e0f2fe", "#bae6fd"], area.storm ? 1.85 : 1.15);
    this.configureWildlife([
      { species: "bg-penguin", weight: 2.3, yRange: [0.02, 0.08], zRange: [-8.5, -3.2], speed: 2.6, scale: 1.05, sound: "chirp" },
      { species: "snowy-owl", weight: 2.0, yRange: [3.2, 6.8], zRange: [-9.0, 2.5], speed: 4.5, scale: 1.15, sound: "owl" },
      { species: "arctic-fox", weight: 1.8, yRange: [0.02, 0.08], zRange: [-11.5, -4.0], speed: 3.5, scale: 1.1, sound: "rustle" },
    ]);

    if (!area.aurora) {
      for (let i = 0; i < 14; i++) scroll(kit.cloud(scenery, 1.2 + noise(i), [0, 11 + noise(i + 3) * 5, -36 - noise(i + 6) * 6]), (i / 14) * SPAN);
      return;
    }
    ["#4ade80", "#22d3ee", "#c084fc"].forEach((color, i) => {
      const geometry = kit.geometry(`aurora ${i}`, () => new THREE.PlaneGeometry(170, 3.2, 90, 1));
      const ribbon = kit.mesh(scenery, geometry, color, [0, 9.5 + i * 2.6, -46 - i * 3], { glow: 1, opacity: 0.3 });
      ribbon.receiveShadow = false;
      (ribbon.material as THREE.MeshStandardMaterial).fog = false;
      (ribbon.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      this.ribbons.push(ribbon);
    });
  }

  private buildObstacle(kind: Obstacle["kind"]) {
    const { kit } = this;
    const group = new THREE.Group();
    if (kind === "crack") {
      const hole = kit.tube(group, 1.15, 1.15, 0.06, "#0c4a6e", [0, 0.02, 0.3], {}, 9);
      hole.scale.z = 1.7;
      const water = kit.tube(group, 0.95, 0.95, 0.08, "#0ea5e9", [0, 0.03, 0.3], { glow: 0.3 }, 9);
      water.scale.z = 1.7;
      hole.castShadow = water.castShadow = false;
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        kit.rock(group, [0.28, 0.2, 0.28], "#e0f2fe", [Math.cos(angle) * 1.2, 0.08, 0.3 + Math.sin(angle) * 1.95]);
      }
    } else if (kind === "seal") {
      kit.ball(group, [0.62, 0.46, 1.1], "#64748b", [0.3, 0.45, 0], { smooth: true }).rotation.y = Math.PI / 2;
      const head = new THREE.Group();
      head.name = "head";
      head.position.set(-0.55, 1, 0);
      head.rotation.y = -0.75;
      kit.ball(head, 0.45, "#64748b", [0, 0, 0], { smooth: true });
      kit.ball(head, [0.28, 0.2, 0.2], "#cbd5e1", [0, -0.1, 0.35], { smooth: true });
      kit.ball(head, 0.08, "#171717", [0, -0.02, 0.56], { smooth: true });
      kit.eyes(head, 0.17, 0.13, 0.38, 0.07);
      group.add(head);
      for (const z of [-0.6, 0.6]) kit.ball(group, [0.45, 0.08, 0.22], "#475569", [-0.1, 0.12, z]).rotation.y = z;
      const tail = kit.ball(group, [0.45, 0.1, 0.4], "#475569", [1.5, 0.4, 0]);
      tail.name = "tail";
    } else if (kind === "icicle") {
      for (const [x, z, height, radius] of [[0, 0, 2.2, 0.5], [-0.6, 0.35, 1.4, 0.38], [0.6, 0.3, 1.5, 0.36], [0.25, -0.5, 1.7, 0.4], [-0.35, -0.4, 1.1, 0.3]]) {
        const spike = kit.tube(group, 0, 1, 1, "#7dd3fc", [x, height / 2, z], { glow: 0.25, shiny: true }, 5);
        spike.scale.set(radius, height, radius);
        spike.rotation.z = -x * 0.18;
      }
    } else {
      const ball = new THREE.Group();
      ball.name = "roll";
      ball.position.y = 0.8;
      kit.ball(ball, 0.8, "#bfdbfe", [0, 0, 0]);
      for (let i = 0; i < 7; i++) kit.rock(ball, 0.24, "#ffffff", [Math.cos(i * 2.4) * 0.65, Math.sin(i * 1.7) * 0.65, Math.sin(i * 2.4) * 0.55]);
      group.add(ball);
    }
    return group;
  }

  private buildTreat(kind: Treat["kind"]) {
    const { kit } = this;
    const group = new THREE.Group();
    if (kind === "coin") kit.coin(group, 0.42, [0, 0, 0]);
    if (kind === "heart") kit.heart(group, 0.45, [0, 0, 0]);
    if (kind === "flag") kit.flag(group, 1.3, "#f59e0b", [0, -0.6, 0]);
    if (kind === "fish") {
      kit.ball(group, [0.6, 0.32, 0.2], "#fbbf24", [0, 0, 0], { glow: 0.25, smooth: true });
      const tail = kit.tube(group, 0.05, 0.34, 0.45, "#f59e0b", [0.7, 0, 0], { glow: 0.2 }, 3);
      tail.rotation.z = Math.PI / 2;
      tail.scale.z = 0.3;
      for (const side of [-1, 1]) kit.ball(group, 0.06, "#171717", [-0.35, 0.08, side * 0.16]);
    }
    return group;
  }

  private buildPenguin() {
    const { kit } = this;
    const pip = new THREE.Group();
    kit.ball(pip, [0.6, 0.75, 0.55], "#1e293b", [0, 0.85, 0], { smooth: true });
    kit.ball(pip, [0.46, 0.6, 0.34], "#ffffff", [0, 0.8, 0.28], { smooth: true });
    const head = new THREE.Group();
    head.name = "head";
    head.position.y = 1.75;
    kit.ball(head, 0.5, "#1e293b", [0, 0, 0], { smooth: true });
    for (const side of [-1, 1]) {
      kit.ball(head, [0.23, 0.26, 0.14], "#ffffff", [side * 0.18, 0.02, 0.38], { smooth: true });
      kit.ball(head, [0.09, 0.05, 0.05], "#fda4af", [side * 0.33, -0.16, 0.4], { smooth: true });
    }
    kit.eyes(head, 0.17, 0.05, 0.5, 0.075).forEach((eye) => (eye.name = "eye"));
    const beak = kit.tube(head, 0, 0.15, 0.38, "#f97316", [0, -0.12, 0.64], {}, 8);
    beak.rotation.x = Math.PI / 2;
    kit.ball(head, [0.48, 0.34, 0.48], "#2563eb", [0, 0.26, -0.02]);
    kit.ring(head, 0.42, 0.1, "#93c5fd", [0, 0.2, 0]).rotation.x = Math.PI / 2;
    kit.ball(head, 0.16, "#ffffff", [0, 0.66, 0]);
    pip.add(head);
    kit.ring(pip, 0.4, 0.13, "#ef4444", [0, 1.36, 0]).rotation.x = Math.PI / 2;
    const scarf = new THREE.Group();
    scarf.name = "scarf";
    scarf.position.set(-0.15, 1.34, -0.4);
    kit.box(scarf, [0.24, 0.1, 0.9], "#dc2626", [0, 0, -0.45]);
    pip.add(scarf);
    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      wing.name = side < 0 ? "wingL" : "wingR";
      wing.position.set(side * 0.5, 1.2, 0);
      kit.ball(wing, [0.12, 0.45, 0.24], "#0f172a", [side * 0.08, -0.4, 0], { smooth: true });
      pip.add(wing);
      const foot = kit.ball(pip, [0.22, 0.1, 0.34], "#f97316", [side * 0.24, 0.1, 0.15], { smooth: true });
      foot.name = side < 0 ? "footL" : "footR";
    }
    this.scene.add(pip);
    return pip;
  }

  private buildYeti() {
    const { kit } = this;
    const yeti = new THREE.Group();
    const fur = "#e0e7ff";
    kit.ball(yeti, [1.5, 1.65, 1.2], fur, [0, 2, 0]);
    kit.ball(yeti, [0.95, 1.1, 0.5], "#ffffff", [0, 1.8, 0.85]);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      kit.tube(yeti, 0, 0.32, 0.8, fur, [Math.cos(angle) * 1.35, 0.95, Math.sin(angle) * 1.05], {}, 5).rotation.x = Math.PI;
    }
    const head = new THREE.Group();
    head.name = "head";
    head.position.set(0, 3.9, 0.2);
    kit.ball(head, [1.1, 1, 0.95], fur, [0, 0, 0]);
    kit.ball(head, [0.78, 0.66, 0.4], "#a5b4fc", [0, -0.1, 0.72]);
    for (const side of [-1, 1]) {
      kit.ball(head, 0.2, "#ffffff", [side * 0.3, 0.12, 1.04], { glow: 0.4 });
      kit.ball(head, 0.1, "#171717", [side * 0.27, 0.12, 1.2]);
      kit.box(head, [0.52, 0.14, 0.2], "#4338ca", [side * 0.34, 0.38, 1.04]).rotation.z = side * 0.4;
      const horn = kit.tube(head, 0, 0.24, 1, "#a8a29e", [side * 0.85, 0.85, 0], {}, 6);
      horn.rotation.z = -side * 0.5;
      kit.tube(head, 0.08, 0, 0.26, "#ffffff", [side * 0.2, -0.5, 1.06], {}, 5);
    }
    kit.box(head, [0.7, 0.16, 0.2], "#1e1b4b", [0, -0.36, 1.02]);
    yeti.add(head);
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.name = side < 0 ? "armL" : "armR";
      arm.position.set(side * 1.35, 2.9, 0);
      kit.ball(arm, [0.45, 1.15, 0.45], fur, [side * 0.2, -0.9, 0]);
      kit.ball(arm, 0.42, "#a5b4fc", [side * 0.25, -2, 0]);
      yeti.add(arm);
      kit.ball(yeti, [0.6, 0.4, 0.8], "#a5b4fc", [side * 0.75, 0.35, 0.3]);
    }
    this.scene.add(yeti);
    return yeti;
  }

  protected update(engine: PenguinTrek) {
    const { clock, area, boss, view } = engine;
    this.useTheme(area, area.sky, (theme, scenery) => this.buildScenery(theme, scenery));
    const travelled = engine.distance / UNIT;
    for (const { object, x } of this.scrolling) object.position.x = wrap(x - travelled, SPAN);
    if (this.water) this.ripple(this.water, clock, 0.12, travelled);
    this.ribbons.forEach((ribbon, band) => {
      const position = ribbon.geometry.getAttribute("position");
      for (let i = 0; i < position.count; i++) {
        position.setZ(i, Math.sin(position.getX(i) * 0.16 + clock * 0.7 + band * 2) * 3);
      }
      position.needsUpdate = true;
      ribbon.position.y = 9.5 + band * 2.6 + Math.sin(clock * 0.5 + band) * 0.8;
    });

    const snow = this.flakes.geometry.getAttribute("position");
    const wind = area.storm ? 9 : 0.8;
    for (let i = 0; i < snow.count; i++) {
      snow.setXYZ(
        i,
        wrap(noise(i) * 70 - clock * wind - travelled + Math.sin(clock + i) * 0.4, 70),
        13 - ((noise(i + 500) * 15 + clock * (1.2 + noise(i + 90) * 1.4)) % 15),
        9 - noise(i + 900) * 24,
      );
    }
    snow.needsUpdate = true;

    this.obstacles.sync(engine.obstacles, (model, obstacle) => {
      model.position.x = (obstacle.x - view.w / 2) / UNIT;
      const head = model.getObjectByName("head");
      if (head) head.rotation.z = Math.sin(clock * 4) * 0.12;
      const tail = model.getObjectByName("tail");
      if (tail) tail.rotation.z = Math.sin(clock * 6) * 0.3;
      const roll = model.getObjectByName("roll");
      if (roll) roll.rotation.z = model.position.x * -1.2;
    });
    this.treats.sync(engine.treats, (model, treat) => {
      model.position.set((treat.x - view.w / 2) / UNIT, 1.9 + Math.sin(clock * 3 + treat.x * 0.02) * 0.15, 0);
      model.rotation.y = treat.kind === "fish" ? Math.sin(clock * 4) * 0.4 : treat.kind === "flag" ? 0 : clock * 2.5;
    });
    this.snowballs.sync(engine.snowballs, (model, ball) => {
      model.position.set(...this.place(engine, ball.x, ball.y));
      model.position.y += 0.4;
    });

    this.finish.visible = engine.finishX !== null;
    if (engine.finishX !== null) this.finish.position.x = (engine.finishX - view.w / 2) / UNIT;

    const { yeti } = this;
    yeti.visible = boss !== null;
    if (boss) {
      const stomp = Math.abs(Math.sin(clock * 3));
      const shake = boss.flash > 0 ? Math.sin(clock * 70) * 0.2 : 0;
      yeti.position.set((boss.x - view.w / 2) / UNIT + shake, stomp * 0.2, -0.8);
      yeti.rotation.y = -0.75;
      yeti.scale.setScalar(boss.flash > 0 ? 0.95 : 1);
      yeti.getObjectByName("armL")!.rotation.z = -0.4 - stomp * 1.6;
      yeti.getObjectByName("armR")!.rotation.z = 0.4 + (1 - stomp) * 1.2;
      yeti.getObjectByName("head")!.rotation.z = Math.sin(clock * 3) * 0.08;
    }
    this.poseMainCharacter(engine);

    this.camera.position.set(-4.4 + Math.sin(clock * 0.25) * 0.4, 5.6, 16.4);
    this.camera.lookAt(0.3, 2.5, 0);
  }

  private poseMainCharacter(engine: PenguinTrek) {
    const { clock, distance, jump, throwing } = engine;
    const { pip } = this;
    const won = engine.outcome === "won";
    const cheer = won ? Math.abs(Math.sin(clock * 8)) * 0.7 : 0;
    const stride = jump > 0 || won ? 0 : Math.sin(distance * 0.1);
    const jumpArc = Math.sin(jump * Math.PI);
    pip.position.set((engine.pipX - engine.view.w / 2) / UNIT, jumpArc * 2.15 + cheer, 0);
    pip.rotation.set(jump > 0 ? -0.28 : 0, won ? 0 : 1.05, stride * 0.12);
    const stretch = 1 + jumpArc * 0.16;
    const squash = 1 - jumpArc * 0.08;
    pip.scale.set(1.1 * squash, 1.1 * stretch, 1.1 * squash);
    this.accentLight.color.set(engine.area.aurora ? "#34d399" : "#7dd3fc");
    this.accentLight.intensity = 0.6 + (throwing > 0 ? 0.85 : 0);
    this.accentLight.position.set(pip.position.x + 1.2, pip.position.y + 2.2, 2.8);
    const flap = jump > 0 || won ? 1.7 + Math.sin(clock * 24) * 0.4 : 0.35 + stride * 0.2;
    pip.getObjectByName("wingL")!.rotation.z = -flap;
    const right = pip.getObjectByName("wingR")!;
    right.rotation.z = throwing > 0 ? 0.6 : flap;
    right.rotation.x = throwing > 0 ? -2.6 + throwing * 5 : 0;
    for (const side of [-1, 1]) {
      const foot = pip.getObjectByName(side < 0 ? "footL" : "footR")!;
      foot.position.z = 0.15 + side * stride * 0.28;
      foot.position.y = 0.1 + Math.max(side * Math.cos(distance * 0.1), 0) * (jump > 0 ? 0 : 0.14);
    }
    const scarf = pip.getObjectByName("scarf")!;
    scarf.rotation.x = 0.25 + Math.sin(clock * 9) * 0.2;
    pip.traverse((part) => {
      if (part.name === "eye") part.scale.y = 0.094 * blink(clock);
    });
  }

  labels(ctx: CanvasRenderingContext2D, engine: PenguinTrek, at: (x: number, y: number, lift?: number) => Point) {
    const { groundY, view, active } = engine;
    for (const treat of engine.treats) {
      const point = at(treat.x, groundY, 3.25);
      drawLabel(ctx, view.w, treat.key, 0, point.x, point.y, { size: 19 });
    }
    for (const obstacle of [...engine.obstacles].reverse()) {
      if (obstacle.state !== "waiting" || obstacle.x > view.w + 40) continue;
      // On the ice in front of the obstacle, clear of everything that moves.
      const point = at(obstacle.x, groundY, -1.1);
      drawLabel(ctx, view.w, obstacle.word, obstacle.typed, point.x, point.y, { active: obstacle === active, size: 24 });
    }
    if (!engine.boss) return;
    const width = Math.min(220, view.w * 0.5);
    const left = view.w / 2 - width / 2;
    roundBox(ctx, left, 12, width, 12, 6, "rgba(0, 0, 0, 0.4)");
    roundBox(ctx, left, 12, Math.max(width * (engine.boss.hp / engine.boss.max), 12), 12, 6, "#f43f5e");
  }

  dispose() {
    (this.flakes.material as THREE.Material).dispose();
    super.dispose();
  }
}
