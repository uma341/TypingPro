import * as THREE from "three";
import { drawLabel } from "../art";
import { mix, noise, type Point } from "../engine";
import type { ClimbWorld, KeyboardJump, Ledge, SparkOrb } from "../keyboard-jump";
import { blink, Pool, wrap, type Vec } from "./kit";
import { Stage, UNIT } from "./stage";

const SPAN = 46;

/** Lush 3D mountain-to-clouds vertical climber with cliffs, waterfalls, animated water, and combo aura! */
export class KeyboardJumpStage extends Stage<KeyboardJump> {
  private ledges = new Pool<Ledge>(this.scene, (ledge) => this.buildLedge(ledge));
  private sparks = new Pool<SparkOrb>(this.scene, (s) => this.buildSpark(s));
  private kibo = this.buildKibo();
  private aura: THREE.Mesh;
  private beacon: THREE.Group;
  private water: THREE.Mesh | null = null;
  private drops: THREE.Object3D[] = [];
  private clouds: { obj: THREE.Object3D; x: number; y: number; speed: number }[] = [];
  private balloons: { obj: THREE.Object3D; x: number; y: number }[] = [];
  private cliffs: { obj: THREE.Object3D; y: number }[] = [];
  private stars: THREE.Points | null = null;
  private ribbons: THREE.Mesh[] = [];
  private worldColor: ClimbWorld | null = null;

  constructor() {
    super();
    this.camera.fov = 44;
    this.baseFov = 44;
    this.aura = this.kit.ring(this.scene, 1.05, 0.08, "#fde047", [0, 0, 0], { glow: 1, opacity: 0.75 });
    this.aura.rotation.x = Math.PI / 2;
    this.aura.visible = false;

    this.beacon = new THREE.Group();
    this.kit.ring(this.beacon, 1.75, 0.07, "#d9ff67", [0, 0.14, 0], { glow: 1, opacity: 0.8 }).rotation.x = Math.PI / 2;
    this.scene.add(this.beacon);
  }

  protected place(engine: KeyboardJump, x: number, y: number): Vec {
    return [(x - engine.view.w / 2) / UNIT, (240 - y) / UNIT, 0];
  }

  private buildScenery(world: ClimbWorld, scenery: THREE.Group) {
    const { kit } = this;
    this.worldColor = world;
    this.clouds = [];
    this.balloons = [];
    this.cliffs = [];
    this.drops = [];
    this.ribbons = [];
    this.stars = null;
    this.scene.fog = new THREE.Fog(world.sky[world.sky.length - 1], 62, 175);
    this.sun.color.set(world.night ? "#c4b5fd" : "#fff7e0");
    this.sun.intensity = world.night ? 1.05 : 1.4;
    this.ambient.intensity = world.night ? 0.62 : 0.8;
    this.rim.color.set(world.night ? "#38bdf8" : "#fde68a");
    this.rim.intensity = 0.45;

    // Animated rippling 3D water lake below!
    this.water = this.waterGrid(scenery, world.water, 90, 38, [0, -7, -6], 0.88);

    // Sun or Moon with subtle soft halo
    const orb = kit.ball(scenery, 2.5, world.light, [10.5, 8.6, -38], { glow: 0.75, smooth: true });
    orb.castShadow = false;
    (orb.material as THREE.MeshStandardMaterial).fog = false;
    kit.halo(scenery, 4.6, world.light, [10.5, 8.6, -38.5], 0.06);

    // Towering flanking mountain cliffs & pine ledges scrolling down as you climb!
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const g = new THREE.Group();
      const w = 3.5 + noise(i) * 2.5;
      const h = 5.5 + noise(i + 4) * 3.5;
      kit.rock(g, [w, h, 3.6], world.cliff, [0, 0, 0]);
      kit.tube(g, w * 0.72, w * 0.65, 0.4, world.top, [0, h * 0.52, 0.4], {}, 8);
      if (!world.night) {
        // Swaying 3D pine tree perched on the cliff side
        const pine = new THREE.Group();
        pine.position.set(-side * 0.8, h * 0.52, 0.8);
        kit.tube(pine, 0.14, 0.2, 0.9, "#78350f", [0, 0.5, 0], { tex: "bark" });
        const crown = new THREE.Group();
        kit.tube(crown, 0, 0.85, 1.4, "#15803d", [0, 1.5, 0], {}, 7);
        kit.tube(crown, 0, 0.65, 1.1, "#22c55e", [0, 2.2, 0], {}, 7);
        pine.add(crown);
        g.add(pine);
        this.registerSway(pine, crown, 0.06, i * 0.7);
      }
      g.position.set(side * (9.5 + noise(i + 9) * 3.2), 0, -6.5 - noise(i + 2) * 8);
      scenery.add(g);
      this.cliffs.push({ obj: g, y: (i / 12) * 36 - 14 });
    }

    // Cascading 3D waterfalls on mountain worlds!
    if (world.falls) {
      for (const fx of [-7.5, 8.2]) {
        const fall = new THREE.Group();
        kit.rock(fall, [2.6, 12, 2.2], world.cliff, [-2.2, 0, -1]);
        kit.rock(fall, [2.6, 11.5, 2.2], world.cliff, [2.2, 0, -1]);
        kit.box(fall, [2.8, 22, 0.5], "#7dd3fc", [0, 0, 0], { glow: 0.35, opacity: 0.85 });
        for (let d = 0; d < 14; d++) {
          const streak = kit.box(
            fall,
            [0.2, 1.8, 0.12],
            "#ffffff",
            [-1.1 + ((d * 0.79) % 2.2), 0, 0.32],
            { glow: 0.9 },
          );
          streak.castShadow = false;
          this.drops.push(streak);
        }
        fall.position.set(fx, 1, -13.5);
        scenery.add(fall);
      }
    }

    // Layered drifting 3D clouds
    for (let i = 0; i < 20; i++) {
      const c = kit.cloud(scenery, 0.95 + noise(i) * 1.1, [0, 0, -11 - noise(i + 8) * 18], world.cloud);
      this.clouds.push({
        obj: c,
        x: (noise(i + 3) - 0.5) * SPAN,
        y: (i / 20) * 30 - 12,
        speed: 0.45 + noise(i + 11) * 0.75,
      });
    }

    if (world.balloons) {
      const palette = ["#38bdf8", "#fbbf24", "#a855f7", "#10b981"];
      for (let i = 0; i < 5; i++) {
        const g = new THREE.Group();
        kit.ball(g, [1.15, 1.4, 1.15], palette[i % palette.length], [0, 1.15, 0], { smooth: true });
        kit.tube(g, 0.32, 0.25, 0.48, "#92400e", [0, -0.5, 0]);
        g.position.set(0, 0, -15 - i * 3);
        scenery.add(g);
        this.balloons.push({ obj: g, x: (i - 2) * 6.5, y: -3 + (i % 3) * 4.5 });
      }
    }

    if (world.peaks) {
      for (let i = 0; i < 9; i++) {
        const h = 9 + noise(i + 4) * 8;
        const px = (i - 4) * 5.8;
        kit.tube(scenery, 0, 4.2 + noise(i) * 2, h, "#0f766e", [px, -7 + h / 2, -26 - (i % 3) * 4], {}, 6);
        kit.tube(scenery, 0, 1.5, h * 0.35, "#f0fdfa", [px, -7 + h * 0.84, -26 - (i % 3) * 4], { glow: 0.2 }, 6);
      }
    }

    if (world.night) {
      const count = 280;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (noise(i + 10) - 0.5) * 64;
        pos[i * 3 + 1] = (noise(i + 300) - 0.5) * 42;
        pos[i * 3 + 2] = -20 - noise(i + 600) * 25;
      }
      const geo = kit.geometry("climb-stars", () =>
        new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(pos, 3)),
      );
      const pts = new THREE.Points(
        geo,
        new THREE.PointsMaterial({ color: "#ffffff", size: 0.24, transparent: true, opacity: 0.92 }),
      );
      scenery.add(pts);
      this.stars = pts;
    }

    if (world.aurora) {
      ["#34d399", "#38bdf8", "#a855f7"].forEach((color, i) => {
        const geo = kit.geometry(`climb-aurora-${i}`, () => new THREE.PlaneGeometry(80, 2.8, 50, 1));
        const ribbon = kit.mesh(scenery, geo, color, [0, 5.5 + i * 2.4, -30 - i * 2], { glow: 1, opacity: 0.32 });
        (ribbon.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
        ribbon.castShadow = false;
        this.ribbons.push(ribbon);
      });
    }

    // Falling canyon leaves/petals & soaring sky-cliff wildlife!
    this.configureLeaves([world.top, world.accent, "#ffffff", "#38bdf8"], 0.88);
    this.configureWildlife([
      { species: "parrot", weight: 2.4, yRange: [-1.5, 5.2], zRange: [-8.5, 3.2], speed: 4.8, scale: 1.05, sound: "chirp" },
      { species: "butterfly", weight: 2.5, yRange: [-2.5, 4.2], zRange: [-3.5, 4.2], speed: 2.4, scale: 1.0 },
      { species: "snowy-owl", weight: 1.4, yRange: [1.0, 5.5], zRange: [-10.0, -2.0], speed: 4.2, scale: 1.05, sound: "owl" },
      { species: "squirrel", weight: 1.4, yRange: [-2.0, 2.5], zRange: [-7.5, -4.5], speed: 3.6, scale: 0.95 },
    ]);
  }

  private buildLedge(ledge: Ledge) {
    const { kit } = this;
    const world = this.worldColor ?? { top: "#65a30d", rock: "#78716c", accent: "#fde047" };
    const group = new THREE.Group();
    // Layered 3D floating stone island with mossy cap & glowing underside crystal core
    kit.tube(group, 1.55, 0.52, 1.15, world.rock, [0, -0.65, 0], {}, 8);
    kit.crystal(group, [0.3, 0.52, 0.3], world.accent, [0, -1.42, 0], 0.65);
    kit.rock(group, [0.55, 0.45, 0.55], world.rock, [0.5, -1.15, 0.2]);
    kit.rock(group, [0.42, 0.38, 0.42], world.rock, [-0.55, -1.05, -0.15]);
    kit.tube(group, 1.75, 1.62, 0.34, world.top, [0, -0.04, 0], { rough: 0.48 }, 10);
    // Decorative grass/crystal tufts around rim
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + ledge.seed;
      kit.tube(group, 0, 0.1, 0.32, world.accent, [Math.cos(a) * 1.45, 0.2, Math.sin(a) * 0.9], { glow: 0.2 }, 4);
    }

    if (ledge.spring) {
      const spring = new THREE.Group();
      spring.name = "spring";
      kit.tube(spring, 0.62, 0.62, 0.16, "#fbbf24", [0, 0.38, 0], { shiny: true, glow: 0.35 }, 16);
      kit.ring(spring, 0.4, 0.065, "#f59e0b", [0, 0.24, 0]).rotation.x = Math.PI / 2;
      kit.ring(spring, 0.4, 0.065, "#f59e0b", [0, 0.11, 0]).rotation.x = Math.PI / 2;
      group.add(spring);
    }

    const item = new THREE.Group();
    item.name = "item";
    if (ledge.item === "coin") kit.coin(item, 0.38, [0, 0, 0]);
    if (ledge.item === "star") kit.star(item, 0.46, "#fbbf24", [0, 0, 0]);
    if (ledge.item === "heart") kit.heart(item, 0.4, [0, 0, 0]);
    if (ledge.item === "gem") {
      const gem = kit.rock(item, [0.3, 0.46, 0.3], "#38bdf8", [0, 0, 0]);
      gem.material = kit.material("#38bdf8", { shiny: true, glow: 0.55 });
    }
    item.position.y = 0.92;
    group.add(item);
    return group;
  }

  private buildSpark(s: SparkOrb) {
    const g = new THREE.Group();
    this.kit.ball(g, 0.18, s.color, [0, 0, 0], { glow: 1, smooth: true }).castShadow = false;
    return g;
  }

  private buildKibo() {
    const { kit } = this;
    const kibo = new THREE.Group();
    // Friendly rounded jumper bot with metallic clearcoat body & glossy visor
    kit.ball(kibo, [0.46, 0.54, 0.4], "#2563eb", [0, 0.8, 0], { shiny: true, metal: 0.35, rough: 0.2 });
    kit.box(kibo, [0.46, 0.34, 0.18], "#93c5fd", [0, 0.84, 0.32], { glow: 0.35, shiny: true });
    // Flowing orange explorer scarf
    const scarf = kit.box(kibo, [0.78, 0.14, 0.22], "#f97316", [-0.46, 1.18, -0.18], { glow: 0.2 });
    scarf.name = "scarf";
    // Head + glossy visor + animated antenna
    const head = new THREE.Group();
    head.name = "head";
    head.position.set(0, 1.6, 0);
    kit.ball(head, 0.52, "#f8fafc", [0, 0, 0], { smooth: true });
    kit.ball(head, [0.46, 0.3, 0.26], "#0ea5e9", [0, 0.04, 0.35], { shiny: true, glow: 0.35 });
    kit.eyes(head, 0.16, 0.05, 0.56, 0.08).forEach((e) => (e.name = "eye"));
    kit.tube(head, 0.045, 0.045, 0.36, "#64748b", [0, 0.58, 0]);
    kit.ball(head, 0.14, "#d9ff67", [0, 0.8, 0], { glow: 1, smooth: true });
    kibo.add(head);

    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.name = side < 0 ? "armL" : "armR";
      arm.position.set(side * 0.48, 1.06, 0);
      kit.tube(arm, 0.12, 0.1, 0.54, "#3b82f6", [0, -0.25, 0]);
      kit.ball(arm, 0.15, "#fde047", [0, -0.54, 0], { smooth: true });
      kibo.add(arm);

      const boot = new THREE.Group();
      boot.name = side < 0 ? "bootL" : "bootR";
      boot.position.set(side * 0.21, 0.34, 0);
      kit.box(boot, [0.24, 0.32, 0.34], "#1e293b", [0, -0.14, 0.05]);
      const jet = kit.ball(boot, [0.14, 0.32, 0.14], "#38bdf8", [0, -0.44, 0], { glow: 1, smooth: true });
      jet.name = "jet";
      kibo.add(boot);
    }
    this.scene.add(kibo);
    return kibo;
  }

  protected update(engine: KeyboardJump) {
    const { clock, world, view } = engine;
    this.useTheme(world, world.sky, (theme, scenery) => this.buildScenery(theme, scenery));

    const camUnits = engine.cameraY / UNIT;
    for (const c of this.clouds) {
      c.obj.position.x = wrap(c.x + clock * c.speed, SPAN);
      c.obj.position.y = wrap(c.y - camUnits * 0.28, 28);
    }
    for (const cl of this.cliffs) {
      cl.obj.position.y = wrap(cl.y - camUnits * 0.55, 36);
    }
    for (const b of this.balloons) {
      b.obj.position.x = b.x + Math.sin(clock * 0.4 + b.y) * 1.2;
      b.obj.position.y = wrap(b.y - camUnits * 0.22, 22);
    }
    this.drops.forEach((d, i) => {
      d.position.y = 10 - ((clock * 8 + noise(i) * 20) % 20);
    });
    if (this.stars) this.stars.rotation.z = clock * 0.012;
    this.ribbons.forEach((r, idx) => {
      const pos = r.geometry.getAttribute("position");
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        pos.setZ(i, Math.sin(x * 0.15 + clock * 1.4 + idx) * 1.6);
      }
      pos.needsUpdate = true;
    });

    if (this.water) {
      const [, wy] = this.place(engine, view.w / 2, engine.screenY(engine.waterAlt));
      this.water.position.y = Math.max(wy, -9.5);
      this.ripple(this.water, clock, 0.16, 0);
    }

    const visible = engine.ledges.filter((ledge) => {
      const sy = engine.screenY(ledge.y);
      return sy > -140 && sy < view.h + 180;
    });
    this.ledges.sync(visible, (model, ledge) => {
      const i = engine.ledges.indexOf(ledge);
      const shake = i === engine.index ? Math.sin(clock * 38) * engine.wobble * 0.45 : 0;
      const [x, y] = this.place(engine, engine.screenX(ledge.x) + shake, engine.screenY(ledge.y));
      model.position.set(x, y + Math.sin(clock * 1.7 + ledge.seed) * 0.05, 0);
      if (i === engine.goal && !model.getObjectByName("goal")) {
        const goalFlag = this.kit.flag(model, 2.5, "#fbbf24", [1.0, 0, -0.35]);
        goalFlag.name = "goal";
      }
      const item = model.getObjectByName("item")!;
      item.visible = ledge.item !== null;
      item.rotation.y = clock * 2.5 + i;
      item.position.y = 0.92 + Math.sin(clock * 3 + ledge.seed) * 0.15;
    });

    // Glowing ring beacon around the next target platform!
    const nextLedge = engine.ledges[engine.index + 1];
    this.beacon.visible = nextLedge !== undefined;
    if (nextLedge) {
      const [bx, by] = this.place(engine, engine.screenX(nextLedge.x), engine.screenY(nextLedge.y));
      this.beacon.position.set(bx, by, 0);
      this.beacon.scale.setScalar(1 + Math.sin(clock * 6) * 0.06);
    }

    // Energy sparkle orbs flying to target on each typed letter
    this.sparks.sync(engine.sparks, (model, s) => {
      const [fx, fy] = this.place(engine, engine.screenX(s.fromX), engine.screenY(s.fromY));
      const [tx, ty] = this.place(engine, engine.screenX(s.toX), engine.screenY(s.toY));
      model.position.set(mix(fx, tx, s.t), mix(fy, ty, s.t) + Math.sin(s.t * Math.PI) * 0.7, 0.3);
      model.scale.setScalar(1.1 - s.t * 0.5);
    });

    const { pose } = engine;
    const [kx, ky] = this.place(engine, engine.screenX(pose.x), engine.screenY(pose.y));
    this.kibo.position.set(kx, ky + 0.08, 0.12);
    // Expressive squash & stretch!
    const stretch = pose.hopping ? 1 + Math.sin(pose.hop * Math.PI) * 0.2 : 1 - engine.landPulse * 0.22;
    const squash = pose.hopping ? 1 - Math.sin(pose.hop * Math.PI) * 0.1 : 1 + engine.landPulse * 0.18;
    this.kibo.scale.set(squash, stretch, squash);
    this.kibo.rotation.y = pose.dance > 0 ? Math.sin(clock * 6) * 0.6 : pose.facing * 0.45;
    this.kibo.rotation.x = pose.hopping && pose.spring ? pose.hop * Math.PI * 2 : 0;
    this.kibo.rotation.z = pose.hopping ? -pose.facing * Math.sin(pose.hop * Math.PI) * 0.26 : 0;

    // Combo aura ring under Kibo at 10+ streak
    this.aura.visible = engine.combo >= 10;
    if (this.aura.visible) {
      this.aura.position.set(kx, ky + 0.45, 0.12);
      this.aura.rotation.z = clock * 4;
      this.aura.scale.setScalar(0.95 + Math.sin(clock * 7) * 0.12);
      const auraMat = this.aura.material as THREE.MeshStandardMaterial;
      const col = engine.combo >= 25 ? "#38bdf8" : "#fde047";
      auraMat.color.set(col);
      auraMat.emissive.set(col);
    }

    const armRaise = pose.hopping || pose.scared || pose.dance > 0 ? 2.5 : 0.35 + Math.sin(clock * 4) * 0.12;
    for (const side of [-1, 1]) {
      const tag = side < 0 ? "L" : "R";
      this.kibo.getObjectByName("arm" + tag)!.rotation.z = side * armRaise;
      const boot = this.kibo.getObjectByName("boot" + tag)!;
      boot.rotation.x = pose.hopping ? side * 0.45 : 0;
      const jet = boot.getObjectByName("jet")!;
      jet.visible = pose.hopping || engine.keyPulse > 0.2;
      jet.scale.y = 0.75 + Math.abs(Math.sin(clock * 32)) * 0.9;
    }
    this.kibo.getObjectByName("scarf")!.rotation.z = 0.2 + Math.sin(clock * 9) * 0.24;
    this.kibo.traverse((part) => {
      if (part.name === "eye") part.scale.y = 0.1 * (pose.scared ? 1.5 : blink(clock));
    });

    this.accentLight.color.set(pose.hopping ? "#38bdf8" : "#fde047");
    this.accentLight.intensity = pose.hopping ? 1.35 : 0.55;
    this.accentLight.position.set(kx, ky + 1.4, 2.8);

    this.camera.position.set(kx * 0.12 + Math.sin(clock * 0.25) * 0.45, 1.5 + ky * 0.08, 17.2);
    this.camera.lookAt(kx * 0.06, 0.35 + ky * 0.06, 0);
  }

  labels(ctx: CanvasRenderingContext2D, engine: KeyboardJump, at: (x: number, y: number, lift?: number) => Point) {
    for (let i = engine.ledges.length - 1; i > engine.index; i--) {
      const ledge = engine.ledges[i];
      const sy = engine.screenY(ledge.y);
      if (sy < -40 || sy > engine.view.h + 40) continue;
      const active = i === engine.index + 1;
      const pt = at(engine.screenX(ledge.x), sy, 1.4);
      drawLabel(ctx, engine.view.w, ledge.text, active ? engine.typed : 0, pt.x, pt.y, {
        active,
        bg: ledge.spring && !active ? "#fef3c7" : undefined,
        border: ledge.spring ? "#f59e0b" : undefined,
        shake: active ? engine.wrongFlash : 0,
        size: active ? 25 : 18,
      });
    }
  }
}
