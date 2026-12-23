import * as THREE from "three";
import { drawLabel } from "../art";
import { mix, type Point } from "../engine";
import { TOSS_COLORS, type CarnivalBooth, type TossBall, type TossTarget, type TypeToss } from "../type-toss";
import { Pool, type Vec } from "./kit";
import { Stage, UNIT } from "./stage";

const LANE_Z = [-4.6, -1.4, 1.8] as const;
const LANE_Y = [2.4, 0.55, -1.25] as const;

/** Colorful 3D carnival dunk-tank toss booth with animated water, chasing marquee lights, and ZERO red! */
export class TossStage extends Stage<TypeToss> {
  private targets = new Pool<TossTarget>(this.scene, (target) => this.buildTarget(target));
  private balls = new Pool<TossBall>(this.scene, (ball) => this.buildBall(ball));
  private launcher = this.buildLauncher();
  private targetRing: THREE.Mesh;
  private ferrisWheel: THREE.Group | null = null;
  private water: THREE.Mesh | null = null;
  private lights: THREE.Mesh[] = [];
  private flags: THREE.Mesh[] = [];
  private gears: THREE.Object3D[] = [];
  private beachSkin: THREE.MeshStandardMaterial | null = null;

  constructor() {
    super();
    this.camera.fov = 45;
    this.baseFov = 45;
    this.sun.position.set(-6, 17, 16);
    this.sun.intensity = 1.35;
    this.ambient.intensity = 0.85;
    this.rim.color.set("#22d3ee");
    this.rim.intensity = 0.45;
    this.targetRing = this.kit.ring(this.scene, 1.05, 0.075, "#22d3ee", [0, 0, 0], { glow: 1, opacity: 0.9 });
    this.targetRing.visible = false;
  }

  protected place(engine: TypeToss, x: number, y: number): Vec {
    const lane = y < 206 ? 0 : y < 290 ? 1 : 2;
    const spread = lane === 0 ? 1.2 : lane === 1 ? 1.04 : 0.92;
    return [((x - engine.view.w / 2) / UNIT) * spread, LANE_Y[lane], LANE_Z[lane]];
  }

  private buildScenery(booth: CarnivalBooth, scenery: THREE.Group) {
    const { kit } = this;
    this.lights = [];
    this.flags = [];
    this.gears = [];
    this.ferrisWheel = null;
    this.scene.fog = new THREE.Fog(booth.sky[booth.sky.length - 1], 65, 180);

    // Spinning glowing 3D carnival Ferris wheel rising above the booth (ZERO red!)
    const wheel = new THREE.Group();
    wheel.position.set(10.5, 4.2, -13.5);
    kit.ring(wheel, 5.2, 0.16, "#22d3ee", [0, 0, 0], { glow: 0.75 });
    kit.ring(wheel, 4.3, 0.1, "#a855f7", [0, 0, 0], { glow: 0.65 });
    for (let s = 0; s < 10; s++) {
      const a = (s / 10) * Math.PI * 2;
      const spoke = kit.box(wheel, [0.1, 10.2, 0.1], "#fde047", [0, 0, 0], { glow: 0.45 });
      spoke.rotation.z = a;
      const podCol = booth.lights[s % booth.lights.length];
      kit.ball(wheel, 0.42, podCol, [Math.cos(a) * 5.2, Math.sin(a) * 5.2, 0.2], { glow: 0.85, shiny: true });
    }
    scenery.add(wheel);
    this.ferrisWheel = wheel;

    // Animated rippling 3D dunk-tank water pool underneath all 3 lanes!
    this.water = this.waterGrid(scenery, booth.water, 30, 14, [0, -2.55, -0.5], 0.88);

    // Colorful striped carnival booth backdrop wall (zero red!)
    kit.box(scenery, [32, 16, 0.5], booth.wall, [0, 1.8, -7.8]);
    for (let i = -8; i <= 8; i++) {
      const col = booth.awning[Math.abs(i) % booth.awning.length];
      kit.box(scenery, [1.7, 15, 0.16], col, [i * 1.9, 1.8, -7.45], { opacity: 0.42 });
    }

    // Scalloped 3-color striped carnival tent canopy above
    for (let i = -8; i <= 8; i++) {
      const col = booth.awning[Math.abs(i) % booth.awning.length];
      const slat = kit.box(scenery, [1.55, 0.48, 5.6], col, [i * 1.55, 6.45, -2.6]);
      slat.rotation.x = 0.25;
      kit.ball(scenery, [0.76, 0.44, 0.44], col, [i * 1.55, 5.68, 0.05], { smooth: true });
    }

    // Side booth columns + chasing column bulbs
    for (const side of [-1, 1]) {
      kit.tube(scenery, 0.44, 0.48, 12.5, booth.trim, [side * 12.2, 0.6, 0.8], {}, 12);
      kit.ball(scenery, 0.68, booth.awning[0], [side * 12.2, 6.8, 0.8], { glow: 0.3, smooth: true });
      for (let j = 0; j < 5; j++) {
        const col = booth.lights[j % booth.lights.length];
        const b = kit.ball(scenery, 0.19, col, [side * 11.7, -1.6 + j * 1.7, 1.2], { glow: 1, smooth: true });
        b.castShadow = false;
        this.lights.push(b);
      }
    }

    // Chasing marquee bulbs along top fascia
    for (let i = -7; i <= 7; i++) {
      const col = booth.lights[Math.abs(i) % booth.lights.length];
      const bulb = kit.ball(scenery, 0.23, col, [i * 1.55, 5.18, 0.4], { glow: 1, smooth: true });
      bulb.castShadow = false;
      this.lights.push(bulb);
    }

    // Waving colorful pennant bunting across the booth
    for (let i = -6; i <= 6; i++) {
      const col = booth.lights[(Math.abs(i) + 1) % booth.lights.length];
      const flag = kit.tube(
        scenery,
        0,
        0.48,
        0.74,
        col,
        [i * 1.65, 4.7 - Math.cos(i * 0.28) * 0.36, -3.3],
        { glow: 0.25 },
        3,
      );
      flag.rotation.z = Math.PI;
      this.flags.push(flag);
    }

    // 3 Tiered mechanical conveyor belts with spinning end gears!
    for (let lane = 0; lane < 3; lane++) {
      const y = LANE_Y[lane] - 0.65;
      const z = LANE_Z[lane];
      kit.box(scenery, [26, 0.48, 1.1], booth.rail, [0, y, z]);
      kit.box(scenery, [26, 0.15, 1.25], booth.trim, [0, y + 0.28, z], { glow: 0.18 });
      // Water trough rim just below each conveyor
      kit.box(scenery, [26, 0.22, 0.3], "#67e8f9", [0, y - 0.3, z + 0.62], { glow: 0.3, opacity: 0.7 });
      for (const side of [-1, 1]) {
        const gear = kit.ring(scenery, 0.42, 0.12, booth.trim, [side * 11.2, y, z + 0.55], { glow: 0.2 });
        this.gears.push(gear);
      }
    }

    // Front dunk-booth counter ledge
    kit.box(scenery, [28, 2.3, 2.2], booth.wall, [0, -4.45, 5.0]);
    kit.box(scenery, [28, 0.32, 2.5], booth.trim, [0, -3.2, 5.0], { glow: 0.18 });

    // Drifting colorful confetti petals & lively carnival wildlife (strictly ZERO red!)
    this.configureLeaves(["#22d3ee", "#a855f7", "#fbbf24", "#34d399", "#f472b6"], 0.82);
    this.configureWildlife([
      { species: "parrot", weight: 2.4, yRange: [2.2, 5.0], zRange: [-4.0, 3.8], speed: 4.7, scale: 1.0, sound: "chirp" },
      { species: "butterfly", weight: 2.6, yRange: [-1.5, 3.8], zRange: [-1.5, 4.5], speed: 2.3, scale: 0.95 },
      { species: "rabbit", weight: 1.6, yRange: [-3.04, -3.02], zRange: [4.2, 4.8], speed: 3.1, scale: 0.85, sound: "rustle" },
    ]);
  }

  private buildLauncher() {
    const { kit } = this;
    const g = new THREE.Group();
    kit.tube(g, 0.76, 0.9, 0.48, "#06b6d4", [0, -0.22, 0], { shiny: true }, 16);
    const cannon = new THREE.Group();
    cannon.name = "cannon";
    const barrel = kit.tube(cannon, 0.4, 0.54, 1.25, "#8b5cf6", [0, 0.45, -0.35], { shiny: true }, 16);
    barrel.rotation.x = -0.55;
    kit.ring(cannon, 0.46, 0.09, "#fde047", [0, 0.88, -0.82], { glow: 0.6 }).rotation.x = -0.55;
    kit.ball(cannon, 0.36, "#38bdf8", [0, 0.94, -0.88], { shiny: true, glow: 0.3 });
    g.add(cannon);
    this.scene.add(g);
    return g;
  }

  private buildTarget(target: TossTarget) {
    const { kit } = this;
    const group = new THREE.Group();
    // Hinged dunk-tank paddle board
    kit.box(group, [1.1, 0.18, 0.68], "#fef9c3", [0, -0.22, 0]);

    const body = new THREE.Group();
    body.name = "body";
    if (target.kind === "duck") {
      kit.ball(body, [0.66, 0.46, 0.48], target.color, [0, 0.36, 0], { smooth: true });
      kit.ball(body, 0.38, target.color, [target.dir * 0.42, 0.88, 0], { smooth: true });
      kit.tube(body, 0, 0.17, 0.38, "#f59e0b", [target.dir * 0.82, 0.82, 0], {}, 6).rotation.z =
        (-target.dir * Math.PI) / 2;
      const wing = kit.ball(body, [0.38, 0.24, 0.14], target.accent, [0, 0.4, 0.45], { smooth: true });
      wing.name = "wing";
      kit.ball(body, 0.075, "#0f172a", [target.dir * 0.54, 0.98, 0.3], { smooth: true });
    } else if (target.kind === "panda") {
      kit.ball(body, [0.56, 0.58, 0.46], "#ffffff", [0, 0.48, 0], { smooth: true });
      kit.ball(body, 0.45, "#ffffff", [0, 1.12, 0], { smooth: true });
      for (const s of [-1, 1]) {
        kit.ball(body, 0.17, "#312e81", [s * 0.38, 1.48, 0], { smooth: true });
        kit.ball(body, [0.14, 0.17, 0.08], "#312e81", [s * 0.17, 1.16, 0.4], { smooth: true });
        kit.ball(body, 0.055, "#ffffff", [s * 0.17, 1.18, 0.46], { glow: 0.8 });
        const paw = kit.ball(body, [0.16, 0.32, 0.16], "#312e81", [s * 0.56, 0.65, 0.12], { smooth: true });
        paw.name = s < 0 ? "pawL" : "pawR";
      }
      kit.box(body, [0.54, 0.19, 0.14], target.color, [0, 0.74, 0.45], { glow: 0.25 });
      kit.ball(body, 0.11, target.accent, [0, 0.74, 0.52], { glow: 0.35 });
    } else if (target.kind === "jester") {
      // Playful colorful purple/cyan/gold carnival jester (ZERO red!)
      kit.ball(body, [0.5, 0.52, 0.42], target.color, [0, 0.44, 0], { smooth: true });
      kit.ring(body, 0.46, 0.1, "#fde047", [0, 0.82, 0], { glow: 0.2 }).rotation.x = Math.PI / 2;
      kit.ball(body, 0.42, "#fef9c3", [0, 1.15, 0], { smooth: true });
      kit.ball(body, 0.11, "#a855f7", [0, 1.12, 0.42], { shiny: true, glow: 0.3 });
      for (const s of [-1, 1]) {
        kit.ball(body, 0.06, "#1e1b4b", [s * 0.16, 1.24, 0.38]);
        const horn = kit.tube(body, 0.05, 0.22, 0.7, s < 0 ? "#8b5cf6" : "#06b6d4", [s * 0.35, 1.62, 0], {}, 8);
        horn.rotation.z = -s * 0.65;
        kit.ball(body, 0.14, "#fde047", [s * 0.58, 1.88, 0], { glow: 0.5, smooth: true });
      }
    } else if (target.kind === "star") {
      const s = kit.star(body, 0.76, "#fbbf24", [0, 0.82, 0]);
      s.name = "spin";
      kit.star(body, 0.38, "#a855f7", [0, 0.82, 0.2]);
    } else {
      kit.box(body, [0.98, 0.98, 0.86], target.color, [0, 0.52, 0]);
      kit.box(body, [0.22, 1.0, 0.92], target.accent, [0, 0.52, 0], { glow: 0.25 });
      kit.box(body, [1.0, 0.22, 0.92], target.accent, [0, 0.52, 0], { glow: 0.25 });
      kit.ball(body, 0.22, "#fde047", [-0.24, 1.12, 0], { glow: 0.35, smooth: true });
      kit.ball(body, 0.22, "#fde047", [0.24, 1.12, 0], { glow: 0.35, smooth: true });
    }
    group.add(body);
    return group;
  }

  private buildBall(ball: TossBall) {
    const { kit } = this;
    const g = new THREE.Group();
    if (!this.beachSkin) {
      this.beachSkin = kit.material("#ffffff", { shiny: true, smooth: true });
      this.beachSkin.map = this.beachSkin.emissiveMap = kit.stripes(TOSS_COLORS);
      this.beachSkin.emissiveIntensity = 0.28;
    }
    const sphere = kit.ball(g, 0.42, "#ffffff", [0, 0, 0], { shiny: true, smooth: true });
    sphere.material = this.beachSkin;
    kit.ring(g, 0.41, 0.06, ball.stripe, [0, 0, 0], { glow: 0.4 });
    return g;
  }

  protected update(engine: TypeToss) {
    const { clock, booth } = engine;
    this.useTheme(booth, booth.sky, (theme, scenery) => this.buildScenery(theme, scenery));

    if (this.water) this.ripple(this.water, clock, 0.14, clock * 0.8);
    if (this.ferrisWheel) this.ferrisWheel.rotation.z = clock * 0.22;

    // 3D Neon cyan/violet lock-on ring around targeted carnival prize (ZERO red!)
    this.targetRing.visible = engine.target !== null && engine.target.dunk === 0;
    if (engine.target && engine.target.dunk === 0) {
      const [rx, ry, rz] = this.place(engine, engine.target.x, engine.target.y);
      this.targetRing.position.set(rx, ry + 0.65, rz + 0.18);
      this.targetRing.rotation.z = clock * 3;
      this.targetRing.scale.setScalar(1 + Math.sin(clock * 7) * 0.08);
    }

    // Subtle turquoise/violet cannon launch accent light
    this.accentLight.color.set(engine.launcherRecoil > 0.2 ? "#22d3ee" : "#a855f7");
    this.accentLight.intensity = 0.55 + engine.launcherRecoil * 1.4;
    this.accentLight.position.set(((engine.launcherX - engine.view.w / 2) / UNIT) * 0.82, -1.6, 5.2);

    // Chasing carnival marquee lights!
    this.lights.forEach((bulb, i) => {
      const wave = Math.sin(clock * 7 - i * 0.55);
      bulb.scale.setScalar(0.8 + Math.max(wave, 0) * 0.42);
    });
    const wind = this.windAt(clock, engine.shake);
    this.flags.forEach((f, i) => {
      f.rotation.x = Math.sin(clock * 2.8 + i) * 0.24 + wind * 0.14;
      f.rotation.z = Math.PI + wind * 0.08;
    });
    this.gears.forEach((gear, i) => {
      gear.rotation.z = clock * (i % 4 < 2 ? -3.2 : 3.2);
    });

    this.targets.sync(engine.targets, (model, item) => {
      const [x, y, z] = this.place(engine, item.x, item.y);
      const bob = Math.sin(clock * 4.2 + item.seed) * 0.09;
      // Plunge downward into the dunk water while flipping backward!
      const dunkDrop = item.dunk * item.dunk * 2.4;
      model.position.set(x, y - 0.15 + bob - dunkDrop, z);
      const body = model.getObjectByName("body")!;
      body.rotation.x = -item.dunk * (Math.PI * 0.65);
      body.rotation.z = Math.sin(item.wobble * Math.PI * 3) * item.wobble * 0.25;
      const spin = body.getObjectByName("spin");
      if (spin) spin.rotation.z = clock * 2.8 + item.seed;
      const wing = body.getObjectByName("wing");
      if (wing) wing.rotation.x = Math.sin(clock * 7 + item.seed) * 0.25;
      const pawL = body.getObjectByName("pawL");
      const pawR = body.getObjectByName("pawR");
      if (pawL && pawR) {
        pawL.rotation.z = 0.35 + Math.sin(clock * 5 + item.seed) * 0.25;
        pawR.rotation.z = -0.35 - Math.sin(clock * 5 + item.seed) * 0.25;
      }
    });

    const lx = ((engine.launcherX - engine.view.w / 2) / UNIT) * 0.82;
    this.launcher.position.set(lx, -2.9, 4.75);
    const cannon = this.launcher.getObjectByName("cannon")!;
    cannon.position.z = engine.launcherRecoil * 0.45;
    cannon.scale.set(1 + engine.launcherRecoil * 0.12, 1 - engine.launcherRecoil * 0.14, 1);
    if (engine.target) {
      const [tx] = this.place(engine, engine.target.x, engine.target.y);
      this.launcher.rotation.y = Math.atan2(lx - tx, 8) * 0.62;
    } else {
      this.launcher.rotation.y = Math.sin(clock * 0.8) * 0.15;
    }

    this.balls.sync(engine.balls, (model, ball) => {
      const [tx, ty, tz] = this.place(engine, ball.toX, ball.toY);
      const fx = ((ball.fromX - engine.view.w / 2) / UNIT) * 0.82;
      const x = mix(fx, tx, ball.t);
      const z = mix(4.2, tz, ball.t);
      const y = mix(-2.1, ty + 0.65, ball.t) + Math.sin(ball.t * Math.PI) * 3.1;
      model.position.set(x, y, z);
      model.rotation.set(ball.t * 12, ball.t * 9, ball.t * 6);
      model.scale.setScalar(mix(1.18, 0.78, ball.t));
    });

    this.camera.position.set(Math.sin(clock * 0.25) * 0.32, 2.3, 16.4);
    this.camera.lookAt(0, 0.55, -2.4);
  }

  labels(ctx: CanvasRenderingContext2D, engine: TypeToss, at: (x: number, y: number, lift?: number) => Point) {
    const draw = (item: TossTarget) => {
      if (item.dunk > 0) return;
      const active = item === engine.target;
      const special = item.kind === "star" || item.kind === "prize" || item.kind === "jester";
      const pt = at(item.x, item.y, -0.42);
      drawLabel(ctx, engine.view.w, item.word, item.typed, pt.x, pt.y + 18, {
        active,
        bg: !active && special ? "#ede9fe" : undefined,
        border: special ? "#8b5cf6" : active ? "#06b6d4" : undefined,
        shake: active ? engine.wrongFlash : 0,
        size: active ? 24 : 18,
      });
    };
    for (const item of engine.targets) if (item !== engine.target) draw(item);
    if (engine.target) draw(engine.target);
  }
}
