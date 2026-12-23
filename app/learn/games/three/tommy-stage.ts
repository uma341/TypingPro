import * as THREE from "three";
import { drawLabel, font, roundBox } from "../art";
import { mix, noise, type Point } from "../engine";
import { LANE_Y, type Pitch, type TommyQ, type Yard, type Zombie } from "../tommy-q";
import { Pool, type Vec } from "./kit";
import { Stage, UNIT } from "./stage";

const LANE_Z = [-3.6, -1.2, 1.2, 3.6] as const;
const POWER_ICON = { freeze: "❄️", repair: "💖", pitch: "⚾" };

/** 3D suburban backyard with house, porch, picket fence, streetlights, muzzle flash & ragdoll zombies! */
export class TommyStage extends Stage<TommyQ> {
  private zombies = new Pool<Zombie>(this.scene, (z) => this.buildZombie(z));
  private pitches = new Pool<Pitch>(this.scene, (p) => this.buildPitch(p));
  private tommy = this.buildTommy();
  private laneGlow: THREE.Mesh;
  private targetRing: THREE.Mesh;
  private flash: THREE.Mesh;
  private embers: THREE.Object3D[] = [];

  constructor() {
    super();
    this.camera.fov = 43;
    this.baseFov = 43;
    this.sun.position.set(-8, 18, 12);
    this.laneGlow = this.kit.box(this.scene, [22, 0.04, 2.25], "#d9ff67", [0, 0.03, 0], {
      glow: 0.45,
      opacity: 0.22,
    });
    this.laneGlow.castShadow = false;

    this.targetRing = this.kit.ring(this.scene, 0.95, 0.08, "#d9ff67", [0, 0.08, 0], { glow: 1, opacity: 0.9 });
    this.targetRing.rotation.x = Math.PI / 2;
    this.targetRing.visible = false;

    this.flash = this.kit.ball(this.scene, [0.55, 0.42, 0.42], "#fef08a", [0, 0, 0], { glow: 1, smooth: true });
    this.flash.castShadow = false;
    this.flash.visible = false;
  }

  protected place(engine: TommyQ, x: number, y: number): Vec {
    const laneIdx = LANE_Y.reduce(
      (best, ly, idx) => (Math.abs(ly - y) < Math.abs(LANE_Y[best] - y) ? idx : best),
      0,
    );
    const tx = (x - engine.view.w / 2) / UNIT;
    const z = LANE_Z[laneIdx] + ((y - LANE_Y[laneIdx]) / 80) * 2.4;
    return [tx, 0, z];
  }

  private buildScenery(yard: Yard, scenery: THREE.Group) {
    const { kit } = this;
    this.embers = [];
    this.scene.fog = new THREE.Fog(yard.sky[yard.sky.length - 1], 26, 66);
    this.sun.color.set(yard.night ? "#a5b4fc" : "#fff7e0");
    this.sun.intensity = yard.night ? 1.7 : 2.5;
    this.ambient.intensity = yard.night ? 1.5 : 1.9;
    this.rim.color.set(yard.storm ? "#c084fc" : yard.night ? "#818cf8" : "#fde68a");
    this.rim.intensity = yard.night ? 1.65 : 1.25;

    // Sun / Glowing Full Moon with eerie atmospheric halo
    const orb = kit.ball(scenery, 2.5, yard.light, [11.5, 9.2, -34], { glow: 1, smooth: true });
    orb.castShadow = false;
    (orb.material as THREE.MeshStandardMaterial).fog = false;
    kit.halo(scenery, 5.8, yard.light, [11.5, 9.2, -34.5], yard.night ? 0.22 : 0.15);

    // Floating twilight fireflies / eerie graveyard mist embers
    const emberCol = yard.storm ? "#c084fc" : yard.night ? "#bef264" : "#fef08a";
    for (let i = 0; i < 24; i++) {
      const m = kit.ball(scenery, 0.08, emberCol, [0, 0, 0], { glow: 1 });
      m.castShadow = false;
      this.embers.push(m);
    }

    // 4 striped suburban backyard grass lanes
    for (let i = 0; i < 4; i++) {
      const strip = kit.box(scenery, [34, 0.4, 2.4], i % 2 === 0 ? yard.grassA : yard.grassB, [0, -0.2, LANE_Z[i]]);
      strip.castShadow = false;
    }
    kit.box(scenery, [42, 0.4, 15], yard.grassB, [0, -0.22, -12.2]).castShadow = false;
    kit.box(scenery, [42, 0.4, 8], yard.grassA, [0, -0.22, 8.8]).castShadow = false;

    // Suburban asphalt street & sidewalk on the right where the horde approaches from!
    kit.box(scenery, [1.2, 0.44, 18], "#cbd5e1", [10.4, -0.18, 0]).castShadow = false;
    kit.box(scenery, [6.5, 0.36, 22], "#334155", [14.2, -0.22, 0]).castShadow = false;
    for (let i = -3; i <= 3; i++) {
      kit.box(scenery, [0.22, 0.38, 1.4], "#fbbf24", [14.2, -0.2, i * 3.1]).castShadow = false;
    }

    // Iconic 3D Suburban House & Porch behind Tommy Q on the left!
    const house = new THREE.Group();
    house.position.set(-10.8, 0, -1.0);
    kit.box(house, [4.6, 4.4, 10.2], yard.house, [0, 2.2, 0]);
    // Pitched triangular gable roof
    const roof = kit.tube(house, 0, 4.4, 10.8, yard.roof, [0, 5.4, 0], {}, 4);
    roof.rotation.x = Math.PI / 2;
    roof.rotation.z = Math.PI / 4;
    roof.scale.set(0.95, 1, 0.52);
    // Chimney
    kit.box(house, [0.85, 2.2, 0.85], "#7c2d12", [-0.6, 5.8, -2.5]);
    // Porch roof, wooden deck & posts
    kit.box(house, [2.1, 0.25, 9.6], "#92400e", [3.1, 0.14, 0]);
    const awning = kit.box(house, [2.2, 0.22, 9.8], yard.roof, [3.1, 2.9, 0]);
    awning.rotation.z = -0.18;
    for (const pz of [-4.2, -1.4, 1.4, 4.2]) {
      kit.tube(house, 0.09, 0.09, 2.7, "#ffffff", [3.95, 1.45, pz]);
    }
    // Glowing warm yellow house windows & front door
    for (const wz of [-3.1, 3.1]) {
      kit.box(house, [0.16, 1.4, 1.5], "#fef08a", [2.32, 2.3, wz], { glow: 0.85 });
      kit.box(house, [0.2, 0.08, 1.55], "#78350f", [2.34, 2.3, wz]);
      kit.box(house, [0.2, 1.45, 0.08], "#78350f", [2.34, 2.3, wz]);
    }
    kit.box(house, [0.18, 2.1, 1.2], "#78350f", [2.32, 1.15, 0]);
    kit.ball(house, 0.08, "#fbbf24", [2.44, 1.1, 0.38], { glow: 0.4 });
    scenery.add(house);

    // White picket fence protecting the backyard!
    const fenceX = -6.8;
    kit.box(scenery, [0.16, 0.14, 11.4], yard.fence, [fenceX, 0.55, 0]);
    kit.box(scenery, [0.16, 0.14, 11.4], yard.fence, [fenceX, 1.25, 0]);
    for (let i = -9; i <= 9; i++) {
      const z = i * 0.6;
      kit.box(scenery, [0.22, 1.55, 0.34], yard.fence, [fenceX, 0.78, z]);
      kit.tube(scenery, 0, 0.24, 0.32, yard.fence, [fenceX, 1.7, z], {}, 4);
    }

    // Mailbox near front lawn edge
    kit.tube(scenery, 0.08, 0.08, 1.2, "#78350f", [fenceX + 0.6, 0.6, 5.4]);
    kit.box(scenery, [0.65, 0.36, 0.36], "#2563eb", [fenceX + 0.6, 1.32, 5.4]);

    // Swaying backyard trees & hedges reacting to twilight wind gusts
    for (let i = 0; i < 10; i++) {
      const tx = -9 + i * 2.5 + (noise(i) - 0.5) * 0.8;
      const tz = -7.6 - (i % 3) * 2.4;
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);
      kit.tube(tree, 0.24, 0.36, 3.2, "#78350f", [0, 1.6, 0], { tex: "bark" }, 7);
      const crown = new THREE.Group();
      kit.ball(crown, [1.55, 1.4, 1.4], yard.night ? "#14532d" : "#15803d", [0, 3.65, 0], { tex: "grass" });
      kit.ball(crown, [1.1, 1.0, 1.1], yard.grassA, [0.5, 4.15, 0.3], { tex: "grass" });
      tree.add(crown);
      scenery.add(tree);
      this.registerSway(tree, crown, yard.storm ? 0.095 : 0.05, i * 0.8);
    }

    // Glowing streetlamps & fence lanterns
    for (const pz of [-5.5, 5.5]) {
      kit.tube(scenery, 0.1, 0.14, 4.4, "#334155", [9.6, 2.2, pz]);
      kit.ball(scenery, 0.34, yard.storm ? "#c084fc" : "#fef08a", [9.6, 4.5, pz], { glow: 1, smooth: true });
    }

    if (yard.pumpkins) {
      for (let i = 0; i < 6; i++) {
        const px = -6 + i * 3.1;
        const pz = -6.1 - (i % 2) * 0.8;
        kit.ball(scenery, [0.56, 0.45, 0.56], "#f97316", [px, 0.44, pz], { glow: 0.25, smooth: true });
        kit.tube(scenery, 0.08, 0.1, 0.24, "#65a30d", [px, 0.9, pz]);
      }
    }

    // Wind-blown autumn/twilight falling leaves & eerie backyard wildlife (bats, night owls, glowing-eyed cats)!
    this.configureLeaves(yard.night ? ["#a3e635", "#c084fc", "#f97316"] : ["#a3e635", "#f59e0b", "#fb923c"], 0.95);
    this.configureWildlife([
      { species: "bat", weight: 2.8, yRange: [2.4, 6.2], zRange: [-7.0, 4.2], speed: 5.2, scale: 1.15, sound: "bat" },
      { species: "black-cat", weight: 2.0, yRange: [0.02, 0.06], zRange: [-6.6, -5.2], speed: 3.1, scale: 1.05, sound: "rustle" },
      { species: "snowy-owl", weight: 1.5, yRange: [3.8, 7.0], zRange: [-11.0, -3.0], speed: 4.4, scale: 1.1, sound: "owl" },
    ]);
  }

  private buildTommy() {
    const { kit } = this;
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      kit.tube(g, 0.12, 0.12, 0.52, "#1e3a8a", [0, 0.32, s * 0.2]);
      kit.box(g, [0.36, 0.16, 0.22], "#f8fafc", [0.08, 0.08, s * 0.2]);
    }
    kit.box(g, [0.58, 0.74, 0.74], "#ef4444", [0, 0.94, 0]);
    kit.box(g, [0.6, 0.16, 0.76], "#ffffff", [0, 0.94, 0]);
    kit.ball(g, 0.42, "#fde68a", [0, 1.64, 0], { smooth: true });
    kit.ball(g, [0.44, 0.27, 0.44], "#2563eb", [0, 1.9, 0], { smooth: true });
    kit.box(g, [0.48, 0.08, 0.56], "#2563eb", [0.28, 1.8, 0]);
    for (const s of [-1, 1]) kit.ball(g, 0.06, "#171717", [0.38, 1.66, s * 0.13]);

    // Baseball blaster launcher arm
    const arm = new THREE.Group();
    arm.name = "arm";
    arm.position.set(0.25, 1.08, 0.42);
    kit.tube(arm, 0.16, 0.2, 1.05, "#f59e0b", [0.48, 0, 0], { shiny: true }, 12).rotation.z = Math.PI / 2;
    kit.ring(arm, 0.19, 0.05, "#1e293b", [1.0, 0, 0]).rotation.y = Math.PI / 2;
    kit.ball(arm, 0.18, "#ffffff", [0.95, 0, 0], { glow: 0.25, smooth: true });
    g.add(arm);

    this.scene.add(g);
    return g;
  }

  private buildZombie(z: Zombie) {
    const { kit } = this;
    const g = new THREE.Group();
    const scale = z.kind === "boss" ? 1.6 : z.kind === "cone" ? 1.16 : 1;
    const body = new THREE.Group();
    body.name = "body";
    for (const s of [-1, 1]) {
      const leg = kit.tube(body, 0.12, 0.11, 0.56, "#334155", [0, 0.3, s * 0.2]);
      leg.name = s < 0 ? "legL" : "legR";
    }
    kit.box(body, [0.56, 0.78, 0.76], z.shirt, [0, 0.96, 0]);
    for (const s of [-1, 1]) {
      const arm = kit.box(body, [0.84, 0.18, 0.18], "#84cc16", [-0.54, 1.14, s * 0.42]);
      arm.name = s < 0 ? "armL" : "armR";
    }
    kit.ball(body, 0.44, "#a3e635", [0, 1.68, 0], { smooth: true });
    for (const s of [-1, 1]) {
      kit.ball(body, 0.105, "#fef08a", [-0.38, 1.74, s * 0.15], { glow: 0.8, smooth: true });
      kit.ball(body, 0.048, "#171717", [-0.46, 1.74, s * 0.15]);
    }
    if (z.kind === "cone") {
      kit.box(body, [0.7, 0.1, 0.7], "#fb923c", [0, 2.04, 0]);
      kit.tube(body, 0.08, 0.33, 0.8, "#f97316", [0, 2.45, 0], {}, 10);
      kit.tube(body, 0.18, 0.23, 0.16, "#ffffff", [0, 2.45, 0], { glow: 0.2 }, 10);
    } else if (z.kind === "boss") {
      kit.ball(body, [0.56, 0.44, 0.56], "#f97316", [0, 2.3, 0], { glow: 0.35, smooth: true });
      kit.tube(body, 0.08, 0.12, 0.34, "#65a30d", [0, 2.8, 0]);
    }
    if (z.power) {
      const auraColor = z.power === "freeze" ? "#38bdf8" : z.power === "repair" ? "#f43f5e" : "#fbbf24";
      kit.ring(body, 0.92, 0.08, auraColor, [0, 0.12, 0], { glow: 0.9 }).rotation.x = Math.PI / 2;
    }
    g.add(body);
    g.scale.setScalar(scale);
    return g;
  }

  private buildPitch(p: Pitch) {
    const { kit } = this;
    const g = new THREE.Group();
    const r = p.mega ? 0.52 : 0.25;
    kit.ball(g, r, p.mega ? "#fde047" : "#ffffff", [0, 0, 0], { shiny: true, glow: p.mega ? 1 : 0.35 });
    if (!p.mega) kit.ring(g, r * 0.96, 0.045, "#ef4444", [0, 0, 0]);
    return g;
  }

  protected update(engine: TommyQ) {
    const { clock, yard } = engine;
    this.useTheme(yard, yard.sky, (theme, scenery) => this.buildScenery(theme, scenery));

    const [tx, , tz] = this.place(engine, 82, engine.tommyY);
    this.tommy.position.set(tx - 0.35 - engine.swing * 0.25, 0, tz);
    this.tommy.rotation.y = Math.sin(clock * 2.5) * 0.07;
    const arm = this.tommy.getObjectByName("arm")!;
    arm.rotation.z = engine.swing * 0.48;
    arm.position.x = 0.25 - engine.swing * 0.22;

    // Bright 3D muzzle flash + dynamic point light illuminating the backyard!
    this.flash.visible = engine.muzzleFlash > 0;
    if (this.flash.visible) {
      this.flash.position.set(tx + 1.05, 1.15, tz + 0.4);
      this.flash.scale.setScalar(0.75 + engine.muzzleFlash * 1.15);
    }
    this.accentLight.color.set(engine.muzzleFlash > 0 ? "#fde047" : "#a3e635");
    this.accentLight.intensity = engine.muzzleFlash > 0 ? 7.5 : 1.6;
    this.accentLight.position.set(tx + 1.2, 2.2, tz + 0.4);

    // Animate drifting eerie backyard embers / fireflies
    this.embers.forEach((m, i) => {
      m.position.set(
        -8 + ((i * 1.17 + Math.sin(clock * 0.5 + i) * 1.2) % 21),
        0.7 + Math.abs(Math.sin(clock * 1.3 + i * 2.1)) * 3.2,
        -6 + (i % 6) * 2.3 + Math.cos(clock * 0.7 + i) * 0.6,
      );
      m.scale.setScalar(0.05 + Math.abs(Math.sin(clock * 3 + i)) * 0.06);
    });

    this.laneGlow.position.set(1.5, 0.04, LANE_Z[engine.lane]);

    // Glowing lock-on ring under targeted zombie!
    this.targetRing.visible = engine.target !== null && engine.target.knocked === 0;
    if (engine.target && engine.target.knocked === 0) {
      const [rx, , rz] = this.place(engine, engine.target.x, engine.target.y);
      this.targetRing.position.set(rx, 0.1, rz);
      this.targetRing.scale.setScalar(1 + Math.sin(clock * 8) * 0.1);
    }

    this.zombies.sync(engine.zombies, (model, z) => {
      const [zx, , zz] = this.place(engine, z.x, z.y);
      const pace = z.kind === "runner" ? 11 : 6;
      const step = Math.sin(clock * pace + z.seed);
      const body = model.getObjectByName("body")!;
      if (z.knocked > 0) {
        // Goofy ragdoll backflip flying through the air when knocked out!
        model.position.set(zx, Math.sin(z.knocked * Math.PI) * 3.8, zz);
        body.rotation.set(0, z.knocked * 4, -z.knocked * Math.PI * 2.4);
        body.scale.setScalar(Math.max(1 - z.knocked * 0.35, 0.2));
      } else {
        // Distinct animated zombie gaits: sprinter lean, walker shamble, & lunging attack near the fence!
        const nearFence = zx < -3.2;
        const attackLunge = nearFence ? Math.sin(clock * 14 + z.seed) * 0.28 : 0;
        const sprintLean = z.kind === "runner" ? 0.28 : 0.08;
        model.position.set(zx, Math.abs(step) * (z.kind === "runner" ? 0.22 : 0.12), zz);
        body.rotation.set(0, 0, sprintLean + step * 0.14 - z.flinch * 0.35 + attackLunge);
        body.scale.setScalar(1 + z.flinch * 0.08);
        const legL = body.getObjectByName("legL");
        const legR = body.getObjectByName("legR");
        const armL = body.getObjectByName("armL");
        const armR = body.getObjectByName("armR");
        if (legL && legR) {
          const strideAmp = z.kind === "runner" ? 0.65 : 0.42;
          legL.rotation.z = step * strideAmp;
          legR.rotation.z = -step * strideAmp;
        }
        if (armL && armR) {
          const reach = nearFence ? Math.sin(clock * 16 + z.seed) * 0.55 : step * 0.22;
          armL.rotation.z = reach;
          armR.rotation.z = -reach;
        }
      }
    });

    this.pitches.sync(engine.pitches, (model, p) => {
      const [fx, , fz] = this.place(engine, p.fromX, p.fromY);
      const [tx2, , tz2] = this.place(engine, p.toX, p.toY);
      model.position.set(
        mix(fx, tx2, p.t),
        1.18 + Math.sin(p.t * Math.PI) * (p.mega ? 0.55 : 1.15),
        mix(fz, tz2, p.t),
      );
      model.rotation.set(p.t * 16, p.t * 12, 0);
    });

    this.camera.position.set(Math.sin(clock * 0.2) * 0.35, 9.5, 13.8 + tz * 0.14);
    this.camera.lookAt(0.2, 0.65, 0.2 + tz * 0.12);
  }

  labels(ctx: CanvasRenderingContext2D, engine: TommyQ, at: (x: number, y: number, lift?: number) => Point) {
    const draw = (z: Zombie) => {
      if (z.knocked > 0) return;
      const pt = at(z.x, z.y, z.kind === "boss" ? 3.5 : 2.35);
      const active = z === engine.target;
      drawLabel(ctx, engine.view.w, z.word, z.typed, pt.x, pt.y, {
        active,
        danger: z.kind === "boss" || z.kind === "runner",
        shake: active ? engine.wrongFlash : 0,
        size: z.kind === "boss" ? 24 : 18,
      });
      if (z.power) {
        ctx.font = font(18, "display");
        ctx.textAlign = "center";
        ctx.fillText(POWER_ICON[z.power], pt.x + 34, pt.y - 22);
      }
    };
    for (const z of engine.zombies) if (z !== engine.target) draw(z);
    if (engine.target) draw(engine.target);

    if (engine.zombies.some((z) => z.kind === "boss" && z.knocked === 0)) {
      const width = Math.min(220, engine.view.w * 0.5);
      const left = engine.view.w / 2 - width / 2;
      roundBox(ctx, left, 12, width, 12, 6, "rgba(0, 0, 0, 0.5)");
      roundBox(ctx, left, 12, Math.max(width * (1 - engine.bossHits / engine.bossMax), 12), 12, 6, "#f97316");
    }
  }
}
