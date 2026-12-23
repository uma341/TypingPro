import * as THREE from "three";
import { noise, type GameEngine, type Point } from "../engine";
import { QUALITY_PRESETS, type QualityPreset } from "../graphics-settings";
import { Kit, wrap, type Vec } from "./kit";
import { WildlifeDirector, type WildlifeSpawnRule } from "./wildlife";

/** Game units per 3D unit. */
export const UNIT = 40;
const MAX_PARTICLES = 720;
const MAX_RINGS = 28;
const AMBIENT_MOTES = 160;
const MAX_LEAVES = 48;

export type AtmosphereConfig = {
  colors: readonly string[];
  size?: number;
  speedY?: number;
  speedX?: number;
  spreadX?: number;
  spreadY?: number;
  spreadZ?: number;
  opacity?: number;
};

type SwayTarget = {
  root: THREE.Object3D;
  crown?: THREE.Object3D;
  amp: number;
  phase: number;
  baseZ: number;
};

/**
 * The living 3D world of one game: 3-point PBR lighting, dynamic wind gusts,
 * independent tree/branch/plant sway, falling 3D leaves, intelligent articulated
 * wildlife, ambient atmospheric motes, dual-ring shockwaves, and caustic water.
 */
export abstract class Stage<Engine extends GameEngine = GameEngine> {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 240);
  protected kit = new Kit();
  protected sun = new THREE.DirectionalLight("#ffffff", 1.38);
  protected ambient = new THREE.HemisphereLight("#ffffff", "#64748b", 0.78);
  /** Subtle backlit rim light that separates 3D silhouettes without overexposing. */
  protected rim = new THREE.DirectionalLight("#bae6fd", 0.42);
  /** Subtle dynamic point light stages position at the hero, blast, cannon, or target. */
  protected accentLight = new THREE.PointLight("#fde047", 0, 16, 1.6);
  protected baseFov = 40;
  protected wildlife: WildlifeDirector;
  protected quality: QualityPreset = QUALITY_PRESETS.high;
  private isPreview = false;
  private particles: THREE.InstancedMesh;
  private leaves: THREE.InstancedMesh;
  private leafColors: readonly string[] = [];
  private leafSpeedY = 1.05;
  private swayTargets: SwayTarget[] = [];
  private effectRings: THREE.Mesh[] = [];
  private innerRings: THREE.Mesh[] = [];
  private envMotes: THREE.Points;
  private envConfig: AtmosphereConfig = { colors: ["#ffffff"], size: 0.22, speedY: 0.5, speedX: 0.3, opacity: 0 };
  private theme: unknown = null;
  private scenery: THREE.Group | null = null;
  private helper = new THREE.Object3D();
  private tint = new THREE.Color();
  private point = new THREE.Vector3();

  constructor() {
    this.sun.position.set(-8, 16, 14);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -22, right: 22, top: 18, bottom: -14, near: 1, far: 64 });
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.radius = 2.5;

    this.rim.position.set(12, 10, -16);
    this.wildlife = new WildlifeDirector(this.scene, this.kit);

    const particleMaterial = new THREE.MeshStandardMaterial({
      roughness: 0.35,
      metalness: 0.1,
      emissive: "#ffffff",
      emissiveIntensity: 0.24,
    });
    this.particles = new THREE.InstancedMesh(
      this.kit.geometry("particle", () => new THREE.OctahedronGeometry(1, 0)),
      particleMaterial,
      MAX_PARTICLES,
    );
    this.particles.frustumCulled = false;

    // 3D fluttering falling leaves / petals / snow wisps driven by real-time wind gusts.
    const leafGeo = this.kit.geometry("leaf-3d", () => {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0.24);
      shape.quadraticCurveTo(0.16, 0.08, 0, -0.24);
      shape.quadraticCurveTo(-0.16, 0.08, 0, 0.24);
      return new THREE.ShapeGeometry(shape, 4);
    });
    const leafMat = new THREE.MeshStandardMaterial({
      roughness: 0.65,
      side: THREE.DoubleSide,
      emissive: "#ffffff",
      emissiveIntensity: 0.04,
    });
    this.leaves = new THREE.InstancedMesh(leafGeo, leafMat, MAX_LEAVES);
    this.leaves.count = 0;
    this.leaves.frustumCulled = false;

    // Floating atmospheric sprite particles.
    const moteGeo = new THREE.BufferGeometry();
    const motePos = new Float32Array(AMBIENT_MOTES * 3);
    const moteCol = new Float32Array(AMBIENT_MOTES * 3);
    moteGeo.setAttribute("position", new THREE.BufferAttribute(motePos, 3));
    moteGeo.setAttribute("color", new THREE.BufferAttribute(moteCol, 3));
    const moteMat = new THREE.PointsMaterial({
      size: 0.26,
      map: this.kit.glowSprite(),
      vertexColors: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.envMotes = new THREE.Points(moteGeo, moteMat);
    this.envMotes.frustumCulled = false;

    this.scene.add(this.sun, this.ambient, this.rim, this.accentLight, this.particles, this.leaves, this.envMotes);

    const ringGeo = this.kit.geometry("fx-ring", () => new THREE.TorusGeometry(1, 0.085, 10, 32));
    const innerGeo = this.kit.geometry("fx-ring-inner", () => new THREE.TorusGeometry(0.72, 0.045, 8, 28));
    for (let i = 0; i < MAX_RINGS; i++) {
      const outer = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: "#ffffff",
          transparent: true,
          opacity: 0.92,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      const inner = new THREE.Mesh(
        innerGeo,
        new THREE.MeshBasicMaterial({
          color: "#ffffff",
          transparent: true,
          opacity: 0.75,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      outer.castShadow = outer.receiveShadow = outer.visible = false;
      inner.castShadow = inner.receiveShadow = inner.visible = false;
      this.scene.add(outer, inner);
      this.effectRings.push(outer);
      this.innerRings.push(inner);
    }
  }

  /** Uses higher shadow resolution on active boards and lighter settings on preview cards. */
  configureQuality(high: boolean, preset?: QualityPreset) {
    this.isPreview = !high;
    this.baseFov = this.camera.fov;
    if (preset) {
      this.applyQuality(preset);
    } else {
      this.applyQuality(high ? QUALITY_PRESETS.high : QUALITY_PRESETS.low);
    }
  }

  applyQuality(preset: QualityPreset) {
    this.quality = preset;
    const useShadows = !this.isPreview && preset.shadows;
    this.sun.castShadow = useShadows;
    const size = this.isPreview ? 512 : preset.shadowMapSize;
    this.sun.shadow.mapSize.set(size, size);
    if (this.sun.shadow.map) {
      this.sun.shadow.map.dispose();
      this.sun.shadow.map = null;
    }
    const maxW = this.isPreview ? 1 : preset.maxWildlife;
    this.wildlife.setQuality(maxW, this.isPreview ? 0.5 : preset.wildlifeRate);
  }

  /** Registers a 3D tree, plant, flower, or vine for dynamic multi-layer wind sway. */
  protected registerSway(root: THREE.Object3D, crown?: THREE.Object3D, amp = 0.06, phase = 0) {
    this.swayTargets.push({ root, crown, amp, phase, baseZ: root.rotation.z });
  }

  /** Configures floating falling 3D leaves or flower petals blown by wind gusts. */
  protected configureLeaves(colors: readonly string[], speedY = 1.05) {
    this.leafColors = colors;
    this.leafSpeedY = speedY;
    for (let i = 0; i < MAX_LEAVES; i++) {
      this.leaves.setColorAt(i, this.tint.set(colors[i % colors.length] ?? "#4ade80"));
    }
    if (this.leaves.instanceColor) this.leaves.instanceColor.needsUpdate = true;
  }

  /** Configures intelligent living 3D wildlife species for this world. */
  protected configureWildlife(rules: WildlifeSpawnRule[]) {
    this.wildlife.configure(rules);
  }

  /** Dynamic multi-frequency wind gust force (changes organically over time + surges on impacts). */
  protected windAt(clock: number, shake = 0) {
    return (
      Math.sin(clock * 0.58) * 0.55 +
      Math.sin(clock * 1.45 + 1.2) * 0.28 +
      Math.sin(clock * 0.21 + 2.7) * 0.42 +
      shake * 1.35
    );
  }

  /** Configures the floating 3D atmospheric particle cloud for a game's current biome. */
  protected configureAtmosphere(config: AtmosphereConfig) {
    this.envConfig = config;
    const mat = this.envMotes.material as THREE.PointsMaterial;
    mat.size = config.size ?? 0.28;
    mat.opacity = config.opacity ?? 0.72;
    const colors = this.envMotes.geometry.getAttribute("color") as THREE.BufferAttribute;
    const c = new THREE.Color();
    for (let i = 0; i < AMBIENT_MOTES; i++) {
      c.set(config.colors[i % config.colors.length]);
      colors.setXYZ(i, c.r, c.g, c.b);
    }
    colors.needsUpdate = true;
  }

  /** Where a point of the flat game board is in the 3D world. */
  protected abstract place(engine: Engine, x: number, y: number): Vec;
  protected abstract update(engine: Engine): void;
  /** Draws the text to type over the picture. `at` gives the place on screen. */
  abstract labels(ctx: CanvasRenderingContext2D, engine: Engine, at: (x: number, y: number, lift?: number) => Point): void;

  /** Builds the scenery again when the world, area or sector changes. */
  protected useTheme<Theme>(theme: Theme, sky: readonly string[], build: (theme: Theme, scenery: THREE.Group) => void) {
    if (this.theme === theme) return;
    this.theme = theme;
    this.swayTargets = [];
    this.leafColors = [];
    if (this.scenery) this.scene.remove(this.scenery);
    this.scenery = new THREE.Group();
    this.scene.add(this.scenery);
    this.scene.background = this.kit.gradient(sky);
    build(theme, this.scenery);
  }

  sync(engine: Engine) {
    const { w, h } = engine.view;
    const targetFov = this.baseFov + Math.min(engine.combo, 35) * 0.06;
    if (this.camera.aspect !== w / h || Math.abs(this.camera.fov - targetFov) > 0.04) {
      this.camera.aspect = w / h;
      this.camera.fov += (targetFov - this.camera.fov) * 0.14;
      this.camera.updateProjectionMatrix();
    }
    this.update(engine);

    const wind = this.windAt(engine.clock, engine.shake);

    // Smooth cinematic establishing swoop during the first 1.15s of an active round.
    if (engine.time > 0 && engine.time < 1.15 && !engine.outcome) {
      const t = 1 - Math.pow(1 - engine.time / 1.15, 3);
      this.camera.position.y += (1 - t) * 2.5;
      this.camera.position.z += (1 - t) * 4.0;
    }

    if (engine.outcome === "won") {
      this.camera.position.x += Math.sin(engine.clock * 1.45) * 1.35;
      this.camera.position.y += Math.sin(engine.clock * 0.95) * 0.5;
    } else if (engine.outcome === "lost") {
      this.camera.position.z += 0.9;
    }

    if (engine.shake > 0) {
      const mag = engine.shake * 0.38;
      this.camera.position.x += Math.sin(engine.clock * 58) * mag;
      this.camera.position.y += Math.cos(engine.clock * 48) * mag * 0.72;
    }
    this.camera.updateMatrixWorld();

    // Living wind sway on registered trees, crowns/branches, bushes, flowers, and hanging props!
    for (const item of this.swayTargets) {
      const localGust = wind + Math.sin(engine.clock * 1.8 + item.phase) * 0.45;
      item.root.rotation.z = item.baseZ + localGust * item.amp;
      if (item.crown) {
        // Independent branch/leaf crown movement with natural phase lag & flutter!
        item.crown.rotation.z = Math.sin(engine.clock * 2.5 + item.phase - 0.7) * item.amp * 1.65 + wind * item.amp * 0.9;
        item.crown.rotation.x = Math.cos(engine.clock * 2.1 + item.phase) * item.amp * 0.85;
      }
    }

    // Update living 3D articulated wildlife & creatures!
    const soundHook = this.isPreview ? undefined : (sound: Parameters<GameEngine["onSound"]>[0]) => engine.onSound(sound);
    this.wildlife.update(engine.clock, this.camera.position, wind, engine.shake, soundHook);

    // Falling fluttering 3D leaves / flower petals drifting on dynamic wind!
    const activeLeaves =
      this.leafColors.length === 0 ? 0 : Math.min(this.isPreview ? 8 : this.quality.leafCount, MAX_LEAVES);
    this.leaves.count = activeLeaves;
    if (activeLeaves > 0) {
      const { helper } = this;
      for (let i = 0; i < activeLeaves; i++) {
        const cycle = (noise(i + 50) * 16 + engine.clock * this.leafSpeedY * (0.7 + noise(i + 12) * 0.6)) % 16;
        const y = 9.5 - cycle;
        const lifeScale = Math.min(cycle * 1.5, 1) * Math.min((16 - cycle) * 0.7, 1);
        const x = wrap(noise(i + 3) * 36 + engine.clock * (0.9 + wind * 0.7) + Math.sin(engine.clock * 2.2 + i) * 1.1, 36);
        const z = 2.5 - noise(i + 91) * 16 + Math.cos(engine.clock * 1.7 + i) * 0.5;
        helper.position.set(x, y, z);
        helper.rotation.set(engine.clock * 1.8 + i, engine.clock * 2.4 + i * 2, Math.sin(engine.clock * 3 + i) * 1.4);
        helper.scale.setScalar((0.75 + noise(i + 7) * 0.6) * Math.max(lifeScale, 0.01));
        helper.updateMatrix();
        this.leaves.setMatrixAt(i, helper.matrix);
      }
      this.leaves.instanceMatrix.needsUpdate = true;
    }

    // Update ambient floating atmospheric particles (scaled by quality preset).
    const moteMat = this.envMotes.material as THREE.PointsMaterial;
    if (moteMat.opacity > 0.01) {
      const count = Math.round(AMBIENT_MOTES * (this.isPreview ? 0.35 : this.quality.moteRatio));
      this.envMotes.geometry.setDrawRange(0, count);
      const pos = this.envMotes.geometry.getAttribute("position") as THREE.BufferAttribute;
      const sx = this.envConfig.spreadX ?? 34;
      const sy = this.envConfig.spreadY ?? 18;
      const sz = this.envConfig.spreadZ ?? 18;
      const vx = (this.envConfig.speedX ?? 0.35) + wind * 0.25;
      const vy = this.envConfig.speedY ?? 0.5;
      for (let i = 0; i < count; i++) {
        const px = wrap(noise(i + 11) * sx + engine.clock * vx * (0.6 + noise(i + 3) * 0.8) + Math.sin(engine.clock * 0.9 + i) * 0.6, sx);
        const py = wrap(noise(i + 47) * sy + engine.clock * vy * (0.6 + noise(i + 5) * 0.8) + Math.cos(engine.clock * 0.7 + i * 1.4) * 0.4, sy);
        const pz = 4 - noise(i + 83) * sz;
        pos.setXYZ(i, px, py, pz);
      }
      pos.needsUpdate = true;
    }

    // Additive dual-ring glowing shockwaves!
    this.effectRings.forEach((mesh, i) => {
      const inner = this.innerRings[i];
      const r = engine.rings[i];
      mesh.visible = inner.visible = r !== undefined;
      if (!r) return;
      const [x, y, z] = this.place(engine, r.x, r.y);
      mesh.position.set(x, y, z);
      inner.position.set(x, y, z);
      mesh.rotation.x = inner.rotation.x = r.flat ? Math.PI / 2 : 0;
      const s = 0.25 + r.t * r.maxScale;
      mesh.scale.setScalar(s);
      inner.scale.setScalar(s * 0.78);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      const imat = inner.material as THREE.MeshBasicMaterial;
      mat.color.set(r.color);
      imat.color.set("#ffffff");
      mat.opacity = Math.max(1 - r.t, 0) * 0.9;
      imat.opacity = Math.max(1 - r.t * 1.25, 0) * 0.75;
    });

    const { helper, particles } = this;
    particles.count = Math.min(engine.particles.length, MAX_PARTICLES);
    for (let i = 0; i < particles.count; i++) {
      const p = engine.particles[i];
      const [x, y, z] = this.place(engine, p.x, p.y);
      helper.position.set(x, y, z + Math.sin(i * 12.9) * 1.2);
      helper.rotation.set(p.x * 0.14 + engine.clock * 3.5, p.y * 0.14 + i, engine.clock * 2.5);
      helper.scale.setScalar((p.size / UNIT) * 1.65 * Math.min(p.life * 3, 1));
      helper.updateMatrix();
      particles.setMatrixAt(i, helper.matrix);
      particles.setColorAt(i, this.tint.set(p.color));
    }
    particles.instanceMatrix.needsUpdate = true;
    if (particles.instanceColor) particles.instanceColor.needsUpdate = true;
  }

  /** The screen position, in game units, of a point on the board. */
  project(engine: Engine, x: number, y: number, lift = 0): Point {
    const [px, py, pz] = this.place(engine, x, y);
    this.point.set(px, py + lift, pz).project(this.camera);
    return { x: ((this.point.x + 1) / 2) * engine.view.w, y: ((1 - this.point.y) / 2) * engine.view.h };
  }

  /** Animated shimmering wave grid with smooth normals + scrolling caustics for realistic water glints. */
  protected ripple(water: THREE.Mesh, clock: number, height: number, offset = 0) {
    const position = water.geometry.getAttribute("position");
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i) + offset;
      const z = position.getZ(i);
      position.setY(
        i,
        (Math.sin(x * 0.72 + clock * 1.9) + Math.cos(z * 0.92 + clock * 1.4 + x * 0.32)) * height,
      );
    }
    position.needsUpdate = true;
    water.geometry.computeVertexNormals();
    const mat = water.material as THREE.MeshStandardMaterial;
    if (mat.map) {
      mat.map.offset.set(clock * 0.04 + offset * 0.02, clock * 0.025);
    }
  }

  protected waterGrid(parent: THREE.Object3D, color: string, width: number, depth: number, at: Vec, opacity = 0.88) {
    const geometry = this.kit.geometry(`water ${width} ${depth}`, () =>
      new THREE.PlaneGeometry(width, depth, 44, 20).rotateX(-Math.PI / 2),
    );
    const water = this.kit.mesh(parent, geometry, color, at, {
      opacity,
      glow: 0.06,
      shiny: true,
      smooth: true,
      clearcoat: 0.85,
      rough: 0.14,
      metal: 0.12,
      tex: "water",
      repeat: 6,
    });
    water.castShadow = false;
    return water;
  }

  dispose() {
    this.wildlife.dispose();
    this.kit.dispose();
    this.particles.dispose();
    (this.particles.material as THREE.Material).dispose();
    this.leaves.dispose();
    (this.leaves.material as THREE.Material).dispose();
    this.envMotes.geometry.dispose();
    (this.envMotes.material as THREE.Material).dispose();
    for (const mesh of this.effectRings) (mesh.material as THREE.Material).dispose();
    for (const mesh of this.innerRings) (mesh.material as THREE.Material).dispose();
    this.sun.shadow.map?.dispose();
  }
}
