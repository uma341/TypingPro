import * as THREE from "three";
import { drawLabel, font, roundBox } from "../art";
import { clamp, noise, type Point } from "../engine";
import type { Sector, Ship, WordBlaster } from "../word-blaster";
import { Pool, wrap, type Vec } from "./kit";
import { Stage, UNIT } from "./stage";

const STARS = 500;
const DEPTH = 1.6;
const POWER = { slow: { color: "#38bdf8", icon: "⏳" }, repair: { color: "#f43f5e", icon: "💖" }, bomb: { color: "#fbbf24", icon: "💣" } };

/** Ships fly out of deep space towards the player, seen from behind and above. */
export class BlasterStage extends Stage<WordBlaster> {
  private ships = new Pool<Ship>(this.scene, (ship) => this.buildEnemy(ship));
  private player: THREE.Group | null = null;
  private stars = this.buildStars();
  private lasers: THREE.Mesh[] = [];
  private shields: THREE.Mesh[] = [];
  private targetReticle: THREE.Mesh;
  private rocks: THREE.Object3D[] = [];
  private planet: THREE.Object3D | null = null;
  private moon: THREE.Object3D | null = null;
  private station: THREE.Group | null = null;
  private from = new THREE.Vector3();

  constructor() {
    super();
    this.camera.fov = 48;
    this.baseFov = 48;
    this.sun.position.set(-10, 18, 10);
    this.sun.intensity = 1.35;
    this.ambient.intensity = 0.65;
    this.rim.color.set("#38bdf8");
    this.rim.intensity = 0.62;
    Object.assign(this.sun.shadow.camera, { top: 24, bottom: -20 });
    for (let i = 0; i < 6; i++) {
      const laser = this.kit.box(this.scene, [0.16, 0.16, 1], i % 2 ? "#4ade80" : "#d9f99d", [0, 0, 0], { glow: 1 });
      laser.castShadow = laser.receiveShadow = laser.visible = false;
      this.lasers.push(laser);
    }
    for (let i = 0; i < 3; i++) {
      const shield = this.kit.ring(this.scene, 2.4 + i * 0.35, 0.055, "#7dd3fc", [0, 0, 0], { glow: 1, opacity: 0.55 - i * 0.12 });
      shield.rotation.x = Math.PI / 2;
      this.shields.push(shield);
    }
    this.targetReticle = this.kit.ring(this.scene, 1.55, 0.08, "#38bdf8", [0, 0, 0], { glow: 1, opacity: 0.9 });
    this.targetReticle.rotation.x = Math.PI / 2;
    this.targetReticle.visible = false;
  }

  protected place(engine: WordBlaster, x: number, y: number): Vec {
    const { w, h } = engine.view;
    const z = ((y - (h - 60)) / UNIT) * DEPTH;
    // The formation is wider far away, so words do not crowd together in the distance.
    return [((x - w / 2) / UNIT) * (1 + clamp(-z / 17, 0, 1.2) * 0.6), 0, z];
  }

  private buildStars() {
    const positions = new Float32Array(STARS * 3);
    for (let i = 0; i < STARS; i++) {
      positions[i * 3] = (noise(i) - 0.5) * 110;
      positions[i * 3 + 1] = -6 - noise(i + 1000) * 34;
      positions[i * 3 + 2] = (noise(i + 2000) - 0.5) * 110;
    }
    const geometry = this.kit.geometry("stars", () => new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(positions, 3)));
    const stars = new THREE.Points(geometry, new THREE.PointsMaterial({ color: "#ffffff", size: 0.2, transparent: true, opacity: 0.9 }));
    stars.frustumCulled = false;
    this.scene.add(stars);
    return stars;
  }

  private buildScenery(sector: Sector, scenery: THREE.Group) {
    const { kit } = this;
    const planet = new THREE.Group();
    kit.ball(planet, 3.4, sector.planet, [0, 0, 0], { glow: 0.16, shiny: true, rough: 0.35 });
    kit.halo(planet, 4.4, sector.ring, [0, 0, 0], 0.14);
    for (let i = 0; i < 6; i++) {
      const angle = i * 1.9;
      const crater = kit.ball(planet, [0.8, 0.8, 0.3], sector.ring, [Math.cos(angle) * 2.6, Math.sin(angle * 1.4) * 2, 2.1]);
      crater.lookAt(0, 0, 0);
    }
    for (const [radius, thickness] of [[4.9, 0.2], [5.5, 0.12]]) {
      const ring = kit.ring(planet, radius, thickness, sector.ring, [0, 0, 0], { glow: 0.45 });
      ring.rotation.x = 1.25;
    }
    planet.position.set(12, -3, -26);
    scenery.add(planet);
    this.planet = planet;
    this.moon = kit.ball(scenery, 0.85, "#e2e8f0", [12, -1, -26], { shiny: true, rough: 0.45 });

    // Distant rotating 3D Orbital Space Station with counter-rotating habitat rings & beacons!
    const station = new THREE.Group();
    station.position.set(-15, -3.5, -30);
    kit.tube(station, 0.42, 0.42, 6.2, "#cbd5e1", [0, 0, 0], { shiny: true, metal: 0.7, tex: "metal" }, 12);
    const ringA = kit.ring(station, 2.7, 0.22, "#38bdf8", [0, 0.6, 0], { glow: 0.55, shiny: true, metal: 0.6 });
    ringA.rotation.x = Math.PI / 2;
    ringA.name = "ringA";
    const ringB = kit.ring(station, 1.9, 0.16, "#a855f7", [0, -0.9, 0], { glow: 0.65, shiny: true, metal: 0.6 });
    ringB.rotation.x = Math.PI / 2;
    ringB.name = "ringB";
    for (const s of [-1, 1]) {
      kit.box(station, [3.2, 0.08, 0.9], "#0ea5e9", [s * 2.2, 2.1, 0], { glow: 0.35, shiny: true });
      kit.ball(station, 0.18, s < 0 ? "#4ade80" : "#fbbf24", [0, s * 3.2, 0], { glow: 1.4 });
    }
    station.rotation.z = 0.28;
    scenery.add(station);
    this.station = station;

    // Pure sci-fi deep-space traffic: passing starship freighters, spinning alien UFOs & satellites (zero birds!)
    this.configureWildlife([
      { species: "freighter", weight: 2.2, yRange: [-5.5, -1.8], zRange: [-22, -10], speed: 4.6, scale: 1.15, sound: "flyby" },
      { species: "ufo", weight: 2.0, yRange: [-4.5, -1.6], zRange: [-18, -7], speed: 3.4, scale: 1.05, sound: "flyby" },
      { species: "satellite", weight: 1.6, yRange: [-5.2, -2.0], zRange: [-24, -12], speed: 2.8, scale: 1.0 },
    ]);

    // Very subtle distant nebula color wash (clear deep space with zero haze)
    kit.halo(scenery, [16, 8, 12], sector.planet, [-16, -9, -32], 0.045);
    kit.halo(scenery, [14, 7, 10], sector.ring, [14, -10, -20], 0.04);

    // Subtle holographic horizon grid far below the flight deck
    const grid = new THREE.GridHelper(90, 26, sector.ring, sector.planet);
    grid.position.set(0, -10.5, -14);
    const gridMats = Array.isArray(grid.material) ? grid.material : [grid.material];
    for (const m of gridMats) {
      m.transparent = true;
      m.opacity = 0.16;
    }
    scenery.add(grid);

    this.rocks = Array.from({ length: 22 }, (_, i) => {
      const size = 0.4 + noise(i) * 1.3;
      const rock = kit.rock(scenery, [size, size * 0.75, size * 0.9], i % 3 ? "#57534e" : sector.ring, [0, 0, 0]);
      rock.position.x = (i % 2 ? 1 : -1) * (13 + noise(i + 7) * 14);
      rock.position.y = -4 - noise(i + 3) * 9;
      return rock;
    });
  }

  /** Every ship is built nose-first along +z, towards the player. */
  private buildEnemy(ship: Ship) {
    if (ship.kind === "boss") return this.buildBoss(ship);
    const { kit } = this;
    const group = new THREE.Group();
    if (ship.kind === "missile") {
      kit.tube(group, 0.26, 0.26, 1, "#e2e8f0", [0, 0, -0.5]).rotation.x = Math.PI / 2;
      kit.tube(group, 0, 0.26, 0.5, "#f43f5e", [0, 0, 0.25], { glow: 0.5 }).rotation.x = Math.PI / 2;
      for (let i = 0; i < 4; i++) kit.box(group, i % 2 ? [0.06, 0.8, 0.3] : [0.8, 0.06, 0.3], "#f43f5e", [0, 0, -0.9]);
      kit.ball(group, [0.2, 0.2, 0.6], "#fde047", [0, 0, -1.3], { glow: 1 }).name = "flame";
      return group;
    }
    kit.ball(group, [0.42, 0.32, 1.05], "#e2e8f0", [0, 0, 0], { shiny: true, metal: 0.45, rough: 0.22 });
    kit.ball(group, [0.26, 0.26, 0.4], "#0ea5e9", [0, 0.22, 0.25], { shiny: true, glow: 0.35, clearcoat: 1 });
    for (const side of [-1, 1]) {
      const wing = kit.box(group, [1.25, 0.1, 0.65], ship.color, [side * 0.85, 0, -0.25]);
      wing.rotation.y = side * 0.4;
      wing.rotation.z = side * 0.12;
      kit.box(group, [0.1, 0.5, 0.6], ship.color, [side * 1.4, 0.15, -0.5]);
      kit.tube(group, 0.07, 0.07, 0.7, "#475569", [side * 0.75, -0.05, 0.3]).rotation.x = Math.PI / 2;
      kit.ball(group, [0.14, 0.14, 0.5], "#fb923c", [side * 0.28, 0, -1.15], { glow: 1 }).name = "flame";
    }
    if (ship.power) {
      const aura = kit.ball(group, 1.5, POWER[ship.power].color, [0, 0, 0], { opacity: 0.25, glow: 0.8, smooth: true });
      aura.name = "aura";
    }
    group.scale.setScalar(0.95 + Math.min(ship.word.length, 9) * 0.05);
    return group;
  }

  private buildBoss(ship: Ship) {
    const { kit } = this;
    const boss = new THREE.Group();
    const hull = kit.ball(boss, [2.2, 0.75, 1.7], "#cbd5e1", [0, 0, 0]);
    hull.castShadow = true;
    kit.ball(boss, [1.6, 0.8, 1.2], ship.color, [0, 0.4, 0]);
    for (const side of [-1, 1]) {
      const wing = kit.box(boss, [2.6, 0.25, 1.4], ship.color, [side * 2.8, 0, -0.4]);
      wing.rotation.y = side * 0.35;
      kit.tube(boss, 0, 0.35, 2.4, "#e2e8f0", [side * 3.9, 0, 0.7], { glow: 0.15 }, 6).rotation.x = Math.PI / 2;
      kit.tube(boss, 0.4, 0.5, 1.1, "#475569", [side * 1.6, 0, -1.6]).rotation.x = Math.PI / 2;
      kit.ball(boss, [0.32, 0.32, 1], "#fb923c", [side * 1.6, 0, -2.5], { glow: 1 }).name = "flame";
      // Glowing eyes under heavy brows
      kit.ball(boss, [0.42, 0.34, 0.25], "#fef08a", [side * 0.62, 0.62, 1.02], { glow: 1 });
      kit.ball(boss, [0.15, 0.22, 0.2], "#171717", [side * 0.55, 0.64, 1.22]);
      kit.box(boss, [0.95, 0.2, 0.3], "#1e1b4b", [side * 0.66, 1.02, 1]).rotation.z = side * 0.4;
    }
    for (let i = 0; i < 7; i++) {
      const angle = (i / 7) * Math.PI * 2;
      kit.ball(boss, 0.14, "#f43f5e", [Math.cos(angle) * 2, 0.35, Math.sin(angle) * 1.5], { glow: 1 });
    }
    boss.scale.setScalar(1.15);
    return boss;
  }

  /** The player's ship points away from the camera and shows bought upgrades. */
  private buildPlayer(upgrades: Record<string, number>) {
    const { kit } = this;
    const { hull = 0, laser = 0 } = upgrades;
    const ship = new THREE.Group();
    kit.ball(ship, [0.42, 0.34, 1.3], "#f8fafc", [0, 0, 0], { shiny: true, metal: 0.4, rough: 0.2 });
    kit.tube(ship, 0, 0.3, 0.8, "#d9ff67", [0, 0, -1.45], { glow: 0.35, shiny: true }).rotation.x = -Math.PI / 2;
    kit.ball(ship, [0.26, 0.26, 0.5], "#0ea5e9", [0, 0.25, -0.25], { shiny: true, glow: 0.4, clearcoat: 1 });
    for (const side of [-1, 1]) {
      const wing = kit.box(ship, [1.5, 0.1, 0.85], "#84cc16", [side * 1, -0.05, 0.35]);
      wing.rotation.y = side * -0.45;
      kit.box(ship, [0.1, 0.6, 0.7], "#65a30d", [side * 1.6, 0.18, 0.75]);
      for (let i = 0; i <= laser; i++) {
        kit.tube(ship, 0.06, 0.08, 1, "#fbbf24", [side * (0.6 + i * 0.28), 0.05, -0.15 + i * 0.18], { glow: 0.3 }).rotation.x = Math.PI / 2;
      }
      kit.tube(ship, 0.17, 0.22, 0.4, "#475569", [side * 0.28, 0, 1.2]).rotation.x = Math.PI / 2;
      kit.ball(ship, [0.15, 0.15, 0.7], "#38bdf8", [side * 0.28, 0, 1.7], { glow: 1 }).name = "flame";
    }
    for (let i = 0; i < hull; i++) kit.box(ship, [0.95, 0.12, 0.2], "#94a3b8", [0, 0.2, 0.35 + i * 0.28]);
    this.scene.add(ship);
    return ship;
  }

  protected update(engine: WordBlaster) {
    const { clock, sector, view } = engine;
    this.useTheme(sector, sector.sky, (theme, scenery) => this.buildScenery(theme, scenery));
    const warpSpeed = 6 + Math.min(engine.combo, 30) * 0.25;
    const positions = this.stars.geometry.getAttribute("position");
    for (let i = 0; i < positions.count; i++) positions.setZ(i, wrap(noise(i + 2000) * 110 + clock * warpSpeed, 110));
    positions.needsUpdate = true;
    if (this.planet) this.planet.rotation.y = clock * 0.06;
    if (this.moon) {
      this.moon.position.set(12 + Math.cos(clock * 0.35) * 6.8, -2.2 + Math.sin(clock * 0.35) * 1.4, -26 + Math.sin(clock * 0.35) * 6.8);
    }
    if (this.station) {
      this.station.rotation.y = clock * 0.12;
      const rA = this.station.getObjectByName("ringA");
      const rB = this.station.getObjectByName("ringB");
      if (rA) rA.rotation.z = clock * 0.75;
      if (rB) rB.rotation.z = -clock * 1.05;
    }
    this.rocks.forEach((rock, i) => {
      rock.position.z = wrap(noise(i + 11) * 70 + clock * (2 + noise(i) * 2), 70) - 18;
      rock.rotation.set(clock * 0.3 + i, clock * 0.2, 0);
    });

    const flicker = 0.8 + noise(Math.floor(clock * 24)) * 0.5;
    const animate = (part: THREE.Object3D) => {
      if (part.name === "flame") part.scale.z = flicker * (part.userData.length ??= part.scale.z);
      if (part.name === "aura") part.scale.setScalar(1.45 + Math.sin(clock * 6) * 0.12);
    };
    this.ships.sync(engine.ships, (model, ship) => {
      model.position.set(...this.place(engine, ship.x, ship.y));
      model.position.y = Math.sin(clock * 2 + ship.speed) * 0.12;
      model.rotation.z = ship.kind === "missile" ? clock * 5 : Math.sin(clock * 1.6 + ship.speed) * (ship.kind === "boss" ? 0.07 : 0.16);
      // Bosses lean back so their face is easy to see.
      if (ship.kind === "boss") model.rotation.x = 0.35;
      model.children.forEach(animate);
    });

    this.player ??= this.buildPlayer(engine.options.upgrades);
    const { player } = this;
    const [x, , z] = this.place(engine, engine.playerX, view.h - 46);
    player.position.set(x, Math.sin(clock * 3) * 0.08, z);
    const { target } = engine;
    const lean = target ? clamp((target.x - engine.playerX) / 300, -0.45, 0.45) : 0;
    player.rotation.set(0, -lean * 0.5, -lean);
    player.children.forEach(animate);
    this.shields.forEach((shield, i) => {
      shield.visible = i < engine.lives;
      shield.position.copy(player.position);
      shield.scale.setScalar(1 + Math.sin(clock * 3 + i) * 0.03);
    });

    this.lasers.forEach((beam, i) => {
      const laser = engine.lasers[Math.floor(i / 2)];
      beam.visible = laser !== undefined;
      if (!laser) return;
      const side = i % 2 ? 0.6 : -0.6;
      this.from.set(player.position.x + side, 0.1, player.position.z - 0.6);
      const [tx, ty, tz] = this.place(engine, laser.x, laser.y);
      beam.position.set((this.from.x + tx) / 2, (0.1 + ty) / 2, (this.from.z + tz) / 2);
      beam.lookAt(tx, ty, tz);
      beam.scale.z = this.from.distanceTo(beam.position) * 2;
    });

    // 3D Holographic target lock reticle spinning around the locked enemy ship
    this.targetReticle.visible = target !== null;
    if (target) {
      const [rx, ry, rz] = this.place(engine, target.x, target.y);
      this.targetReticle.position.set(rx, ry, rz);
      this.targetReticle.rotation.z = clock * 4.5;
      const rScale = (target.kind === "boss" ? 2.4 : 1) * (1 + Math.sin(clock * 8) * 0.08);
      this.targetReticle.scale.setScalar(rScale);
    }

    // Subtle laser accent light when firing (no overexposure)
    this.accentLight.color.set(engine.lasers.length > 0 ? "#4ade80" : "#38bdf8");
    this.accentLight.intensity = engine.lasers.length > 0 ? 1.8 : 0.45;
    this.accentLight.position.set(player.position.x, 1.5, player.position.z - 1.2);

    this.camera.position.set(x * 0.18 + Math.sin(clock * 0.2) * 0.45, 14, 9.5);
    this.camera.lookAt(x * 0.08, 0, -5.4);
  }

  labels(ctx: CanvasRenderingContext2D, engine: WordBlaster, at: (x: number, y: number, lift?: number) => Point) {
    const label = (ship: Ship) => {
      const point = at(ship.x, ship.y);
      const below = ship.kind === "boss" ? 66 : 34;
      drawLabel(ctx, engine.view.w, ship.word, ship.typed, point.x, point.y + below, {
        active: ship === engine.target,
        danger: ship.kind === "missile",
        size: ship.kind === "boss" ? 24 : 19,
      });
      if (!ship.power) return;
      ctx.font = font(20, "display");
      ctx.textAlign = "center";
      ctx.fillText(POWER[ship.power].icon, point.x + 34, point.y - 16);
    };
    // The locked word is drawn last so nothing covers it.
    for (const ship of engine.ships) if (ship !== engine.target) label(ship);
    if (engine.target) label(engine.target);
    if (!engine.ships.some((ship) => ship.kind === "boss")) return;
    const width = Math.min(220, engine.view.w * 0.5);
    const left = engine.view.w / 2 - width / 2;
    roundBox(ctx, left, 12, width, 12, 6, "rgba(0, 0, 0, 0.5)");
    roundBox(ctx, left, 12, Math.max(width * (1 - engine.bossHits / engine.bossMax), 12), 12, 6, "#f43f5e");
  }

  dispose() {
    (this.stars.material as THREE.Material).dispose();
    super.dispose();
  }
}
