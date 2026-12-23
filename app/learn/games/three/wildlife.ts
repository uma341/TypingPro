import * as THREE from "three";
import type { SoundName } from "../audio";
import { blink, type Kit } from "./kit";

export type Species =
  | "monkey"
  | "deer"
  | "rabbit"
  | "parrot"
  | "butterfly"
  | "squirrel"
  | "elephant"
  | "arctic-fox"
  | "snowy-owl"
  | "bg-penguin"
  | "freighter"
  | "ufo"
  | "satellite"
  | "bat"
  | "black-cat";

export type WildlifeSpawnRule = {
  species: Species;
  /** Weight for random selection. */
  weight?: number;
  /** Vertical world Y band `[min, max]`. */
  yRange: [number, number];
  /** Depth world Z band `[min, max]` (closer to +4 = foreground cameo, -16 = distant). */
  zRange: [number, number];
  /** Horizontal travel speed in 3D units/sec. */
  speed: number;
  scale?: number;
  /** Optional sound triggered softly when the creature reacts to the player. */
  sound?: SoundName;
};

type Phase = "approach" | "watch" | "react" | "exit";

type Actor = {
  rule: WildlifeSpawnRule;
  group: THREE.Group;
  phase: Phase;
  phaseTime: number;
  watchDuration: number;
  reactDuration: number;
  dir: 1 | -1;
  startX: number;
  stopX: number;
  exitX: number;
  baseY: number;
  baseZ: number;
  x: number;
  y: number;
  z: number;
  seed: number;
  moveBlend: number;
  lookBlend: number;
  reacted: boolean;
  startled: boolean;
};

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * Manages living 3D animals & world creatures with natural 6-stage behavior:
 * enter smoothly -> approach -> notice & turn head to player -> watch -> react -> move away naturally.
 */
export class WildlifeDirector {
  private root = new THREE.Group();
  private rules: WildlifeSpawnRule[] = [];
  private actors: Actor[] = [];
  private nextSpawnIn = 1.6;
  private lastClock = 0;
  private maxActors = 4;
  private rateScale = 1;
  private soundCooldown = 0;

  constructor(
    parent: THREE.Scene,
    private kit: Kit,
  ) {
    parent.add(this.root);
  }

  configure(rules: WildlifeSpawnRule[]) {
    this.clear();
    this.rules = rules;
    // Spawn one lively creature quickly so the world feels immediately alive.
    this.nextSpawnIn = 0.8;
  }

  setQuality(maxActors: number, rateScale: number) {
    this.maxActors = maxActors;
    this.rateScale = rateScale;
    while (this.actors.length > this.maxActors) {
      const removed = this.actors.pop()!;
      this.root.remove(removed.group);
    }
  }

  clear() {
    for (const actor of this.actors) this.root.remove(actor.group);
    this.actors = [];
  }

  /** Updates all living 3D creatures, reacting naturally to wind, camera, and gameplay energy. */
  update(
    clock: number,
    cameraPos: THREE.Vector3,
    wind: number,
    shake: number,
    onSound?: (name: SoundName) => void,
  ) {
    if (this.rules.length === 0) return;
    const rawDt = this.lastClock === 0 ? 0.016 : clock - this.lastClock;
    this.lastClock = clock;
    const dt = Math.min(Math.max(rawDt, 0), 0.06);
    if (dt === 0) return;

    this.soundCooldown = Math.max(this.soundCooldown - dt, 0);
    this.nextSpawnIn -= dt * this.rateScale;

    if (this.nextSpawnIn <= 0 && this.actors.length < this.maxActors) {
      this.spawnRandom();
      this.nextSpawnIn = rand(2.2, 5.2);
    }

    for (let i = this.actors.length - 1; i >= 0; i--) {
      const a = this.actors[i];
      a.phaseTime += dt;

      // Gameplay interaction: big explosions/shakes startle watching ground wildlife or excite flyers!
      if (shake > 0.45 && (a.phase === "watch" || a.phase === "react") && !a.startled) {
        a.startled = true;
        if (a.rule.species === "deer" || a.rule.species === "rabbit" || a.rule.species === "squirrel" || a.rule.species === "arctic-fox") {
          a.phase = "exit";
          a.phaseTime = 0;
        }
      }

      this.stepBehavior(a, dt, clock, wind, onSound);
      this.animateRig(a, clock, cameraPos, wind);

      // Smooth fade-scale at outer world edges so animals never pop abruptly into existence.
      const edgeDist = Math.min(Math.abs(a.x - a.startX), Math.abs(a.x - a.exitX));
      const baseScale = a.rule.scale ?? 1;
      const enterScale = Math.min(edgeDist / 2.8, 1);
      a.group.scale.setScalar(baseScale * Math.max(0.08, enterScale));

      if (a.phase === "exit" && ((a.dir === 1 && a.x >= a.exitX) || (a.dir === -1 && a.x <= a.exitX))) {
        this.root.remove(a.group);
        this.actors.splice(i, 1);
      }
    }
  }

  private pickRule(): WildlifeSpawnRule {
    const total = this.rules.reduce((sum, r) => sum + (r.weight ?? 1), 0);
    let roll = Math.random() * total;
    for (const r of this.rules) {
      roll -= r.weight ?? 1;
      if (roll <= 0) return r;
    }
    return this.rules[0];
  }

  private spawnRandom() {
    const rule = this.pickRule();
    const dir: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
    const baseZ = rand(rule.zRange[0], rule.zRange[1]);
    const baseY = rand(rule.yRange[0], rule.yRange[1]);
    // Span widens slightly for deeper Z layers so animals always enter cleanly off-screen.
    const span = 18 + Math.max(-baseZ, 0) * 0.55;
    const startX = -dir * span;
    const exitX = dir * span;
    // Stop somewhere visible in the left, center-side, or right viewing zone without blocking center text.
    const stopX = rand(-span * 0.42, span * 0.42);
    const group = this.buildRig(rule.species);
    group.position.set(startX, baseY, baseZ);
    this.root.add(group);

    this.actors.push({
      rule,
      group,
      phase: "approach",
      phaseTime: 0,
      watchDuration: rand(1.3, 2.6),
      reactDuration: rand(1.1, 1.8),
      dir,
      startX,
      stopX,
      exitX,
      baseY,
      baseZ,
      x: startX,
      y: baseY,
      z: baseZ,
      seed: Math.random() * 100,
      moveBlend: 1,
      lookBlend: 0,
      reacted: false,
      startled: false,
    });
  }

  private stepBehavior(a: Actor, dt: number, clock: number, wind: number, onSound?: (name: SoundName) => void) {
    const sp = a.rule.species;
    const isFlyer = sp === "parrot" || sp === "butterfly" || sp === "snowy-owl" || sp === "bat" || sp === "freighter" || sp === "ufo" || sp === "satellite";
    const isHopper = sp === "rabbit" || sp === "monkey" || sp === "squirrel";

    if (a.phase === "approach") {
      const dist = Math.abs(a.stopX - a.x);
      // Smooth deceleration as the creature approaches its watching spot.
      const ease = Math.min(dist / 3.2, 1);
      const step = a.rule.speed * Math.max(ease, 0.25) * dt;
      a.x += a.dir * step;
      a.moveBlend += (1 - a.moveBlend) * Math.min(dt * 6, 1);
      a.lookBlend += (0 - a.lookBlend) * Math.min(dt * 4, 1);

      if ((a.dir === 1 && a.x >= a.stopX) || (a.dir === -1 && a.x <= a.stopX)) {
        a.phase = "watch";
        a.phaseTime = 0;
      }
    } else if (a.phase === "watch") {
      // Flyers gently hover/circle; freighters glide slowly; ground animals pause attentively.
      if (sp === "freighter" || sp === "satellite") {
        a.x += a.dir * a.rule.speed * 0.65 * dt;
      } else if (sp === "butterfly") {
        a.x += Math.sin(clock * 2.2 + a.seed) * 1.4 * dt;
      }
      a.moveBlend += ((isFlyer ? 0.45 : 0) - a.moveBlend) * Math.min(dt * 5, 1);
      a.lookBlend += (1 - a.lookBlend) * Math.min(dt * 4.5, 1);

      if (a.phaseTime >= a.watchDuration) {
        a.phase = "react";
        a.phaseTime = 0;
      }
    } else if (a.phase === "react") {
      a.lookBlend += (1 - a.lookBlend) * Math.min(dt * 6, 1);
      if (!a.reacted) {
        a.reacted = true;
        if (onSound && a.rule.sound && this.soundCooldown <= 0) {
          onSound(a.rule.sound);
          this.soundCooldown = 3.2;
        }
      }
      if (a.phaseTime >= a.reactDuration) {
        a.phase = "exit";
        a.phaseTime = 0;
      }
    } else {
      // Exit: natural brisk trot, hop, climb, or soar back into the world!
      const boost = a.startled ? 1.85 : sp === "deer" || sp === "rabbit" || sp === "arctic-fox" ? 1.45 : 1.18;
      a.x += a.dir * a.rule.speed * boost * dt;
      a.moveBlend += (1 - a.moveBlend) * Math.min(dt * 6, 1);
      a.lookBlend += (0 - a.lookBlend) * Math.min(dt * 5, 1);
    }

    // Natural elevation & depth curves (hopping arcs, graceful bird swoops, butterfly meandering, subtle wind drift).
    if (isFlyer) {
      const wave = sp === "butterfly" ? Math.sin(clock * 4.5 + a.seed) * 0.75 : Math.sin(clock * 2.2 + a.seed) * 0.55;
      const swoop = a.phase === "watch" || a.phase === "react" ? 0.55 : 0;
      a.y = a.baseY + wave + (a.phase === "exit" ? a.phaseTime * 0.6 : 0);
      a.z = a.baseZ + swoop * 1.6 + Math.cos(clock * 1.4 + a.seed) * (sp === "butterfly" ? 0.9 : 0.4) + wind * 0.12;
    } else if (isHopper) {
      const hopRate = sp === "rabbit" ? 7.5 : sp === "squirrel" ? 9.5 : 6.2;
      const moveHop = Math.abs(Math.sin(clock * hopRate + a.seed)) * (sp === "monkey" ? 0.85 : 0.52) * a.moveBlend;
      const reactHop = a.phase === "react" ? Math.abs(Math.sin(a.phaseTime * 8.5)) * 0.58 : 0;
      a.y = a.baseY + moveHop + reactHop;
      a.z = a.baseZ;
    } else if (sp === "bg-penguin") {
      // Penguin alternates between cute waddling and joyful belly-sliding during exit!
      const slide = a.phase === "exit";
      a.y = a.baseY + (slide ? -0.15 : Math.abs(Math.sin(clock * 6 + a.seed)) * 0.08 * a.moveBlend);
      a.z = a.baseZ;
    } else {
      const strideBob = Math.abs(Math.sin(clock * (sp === "elephant" ? 3.2 : 6.8) + a.seed)) * 0.1 * a.moveBlend;
      a.y = a.baseY + strideBob;
      a.z = a.baseZ;
    }

    a.group.position.set(a.x, a.y, a.z);
  }

  private animateRig(a: Actor, clock: number, cameraPos: THREE.Vector3, wind: number) {
    const { group, dir, moveBlend, lookBlend, phase, phaseTime, seed } = a;
    const sp = a.rule.species;

    // Smooth body yaw: face travel direction when moving, angle slightly toward player when watching/reacting.
    const travelYaw = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    const toCamYaw = Math.atan2(cameraPos.x - a.x, Math.max(cameraPos.z - a.z, 2));
    const bodyYaw = travelYaw + (toCamYaw - travelYaw) * lookBlend * (sp === "freighter" || sp === "satellite" || sp === "ufo" ? 0 : 0.65);
    group.rotation.y = bodyYaw;

    // Articulated head turns directly toward the player & tilts curiously!
    const head = group.getObjectByName("head");
    if (head) {
      const headLookYaw = (toCamYaw - bodyYaw) * lookBlend;
      const curiousTilt = phase === "watch" ? Math.sin(phaseTime * 2.6) * 0.16 : 0;
      const reactNod = phase === "react" ? Math.sin(phaseTime * 8) * 0.22 : 0;
      head.rotation.y = Math.max(-1.1, Math.min(1.1, headLookYaw));
      head.rotation.z = curiousTilt;
      head.rotation.x = reactNod;
    }

    // Blink eyes naturally
    const b = blink(clock + seed);
    group.traverse((part) => {
      if (part.name === "eye") part.scale.y = (part.userData.baseY ??= part.scale.y) * b;
    });

    // Limb, wing, ear, trunk, and tail skeletal-style animations
    const gaitFreq = sp === "elephant" ? 3.4 : sp === "deer" ? 7.2 : sp === "black-cat" ? 7.8 : 8.5;
    const swing = Math.sin(clock * gaitFreq + seed) * moveBlend;

    const legFL = group.getObjectByName("legFL");
    const legFR = group.getObjectByName("legFR");
    const legBL = group.getObjectByName("legBL");
    const legBR = group.getObjectByName("legBR");
    if (legFL && legFR && legBL && legBR) {
      legFL.rotation.x = swing * 0.55;
      legBR.rotation.x = swing * 0.55;
      legFR.rotation.x = -swing * 0.55;
      legBL.rotation.x = -swing * 0.55;
    }

    const wingL = group.getObjectByName("wingL");
    const wingR = group.getObjectByName("wingR");
    if (wingL && wingR) {
      const flapFreq = sp === "butterfly" ? 15 : sp === "bat" ? 13 : 10.5;
      const flapAmp = sp === "butterfly" ? 0.95 : 0.78;
      const flap = Math.sin(clock * flapFreq + seed) * flapAmp;
      wingL.rotation.z = flap;
      wingR.rotation.z = -flap;
    }

    const armL = group.getObjectByName("armL");
    const armR = group.getObjectByName("armR");
    if (armL && armR) {
      if (phase === "react" && (sp === "monkey" || sp === "bg-penguin")) {
        // Friendly wave directly at the player!
        armR.rotation.z = 2.4 + Math.sin(phaseTime * 16) * 0.42;
        armL.rotation.z = -0.35;
      } else {
        armL.rotation.z = -0.35 - swing * 0.45;
        armR.rotation.z = 0.35 + swing * 0.45;
      }
    }

    const tail = group.getObjectByName("tail");
    if (tail) {
      tail.rotation.y = Math.sin(clock * (phase === "react" ? 11 : 4.2) + seed) * 0.35;
      tail.rotation.x = Math.sin(clock * 3.1 + seed) * 0.14 + wind * 0.08;
    }

    const trunk = group.getObjectByName("trunk");
    if (trunk) {
      // Elephant lifts its trunk in a warm salute when reacting!
      trunk.rotation.x = phase === "react" ? -0.95 + Math.sin(phaseTime * 5) * 0.25 : Math.sin(clock * 2.2 + seed) * 0.18;
    }

    const earL = group.getObjectByName("earL");
    const earR = group.getObjectByName("earR");
    if (earL && earR) {
      const twitch = phase === "watch" || phase === "react" ? Math.sin(clock * 10 + seed) * 0.22 : Math.sin(clock * 3 + seed) * 0.08;
      earL.rotation.z = 0.2 + twitch;
      earR.rotation.z = -0.2 - twitch;
    }

    // Penguin joyful belly-slide posture on exit!
    if (sp === "bg-penguin") {
      const targetPitch = phase === "exit" ? 1.25 : 0;
      group.rotation.x += (targetPitch - group.rotation.x) * 0.14;
    } else if (sp === "rabbit" || sp === "squirrel") {
      // Sit upright attentively while watching/reacting
      const pitch = phase === "watch" || phase === "react" ? -0.32 : 0;
      group.rotation.x += (pitch - group.rotation.x) * 0.14;
    } else if (sp === "ufo") {
      const disc = group.getObjectByName("disc");
      if (disc) disc.rotation.y = clock * 3.8;
      group.rotation.z = Math.sin(clock * 2.4 + seed) * 0.14;
      const beam = group.getObjectByName("beam");
      if (beam) beam.visible = phase === "watch" || phase === "react";
    } else if (sp === "satellite") {
      group.rotation.z = clock * 0.45;
      group.rotation.x = Math.sin(clock * 0.9 + seed) * 0.25;
    }
  }

  // ==================== ARTICULATED 3D ANIMAL RIGS ====================

  private joint(parent: THREE.Object3D, name: string, at: [number, number, number]) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(...at);
    parent.add(g);
    return g;
  }

  private buildRig(species: Species): THREE.Group {
    const { kit } = this;
    const g = new THREE.Group();

    if (species === "monkey") {
      const fur = "#9a4a16";
      const skin = "#fde0b8";
      kit.ball(g, [0.36, 0.44, 0.34], fur, [0, 0.62, 0], { smooth: true });
      kit.ball(g, [0.22, 0.3, 0.16], skin, [0, 0.6, 0.22], { smooth: true });
      const head = this.joint(g, "head", [0, 1.24, 0.04]);
      kit.ball(head, 0.38, fur, [0, 0, 0], { smooth: true });
      kit.ball(head, [0.3, 0.26, 0.18], skin, [0, -0.05, 0.28], { smooth: true });
      kit.eyes(head, 0.13, 0.07, 0.39, 0.06).forEach((e) => (e.name = "eye"));
      for (const s of [-1, 1]) {
        kit.ball(head, 0.15, fur, [s * 0.4, 0, 0], { smooth: true });
        const arm = this.joint(g, s < 0 ? "armL" : "armR", [s * 0.34, 0.88, 0]);
        kit.tube(arm, 0.09, 0.08, 0.52, fur, [0, -0.24, 0]);
        kit.ball(arm, 0.11, skin, [0, -0.52, 0], { smooth: true });
        const leg = this.joint(g, s < 0 ? "legBL" : "legBR", [s * 0.18, 0.32, 0]);
        kit.tube(leg, 0.1, 0.09, 0.34, fur, [0, -0.16, 0]);
      }
      const tail = this.joint(g, "tail", [0, 0.42, -0.28]);
      kit.ring(tail, 0.3, 0.055, fur, [0, 0.24, -0.2], {}, 4.2).rotation.y = Math.PI / 2;
      kit.aoDisc(g, 0.6, [0, 0.02, 0], 0.24);
      return g;
    }

    if (species === "deer") {
      const coat = "#c27c3e";
      const belly = "#fef3c7";
      kit.ball(g, [0.42, 0.45, 0.85], coat, [0, 1.12, 0], { smooth: true });
      kit.ball(g, [0.32, 0.3, 0.65], belly, [0, 0.96, 0], { smooth: true });
      const head = this.joint(g, "head", [0, 1.55, 0.62]);
      kit.tube(head, 0.15, 0.2, 0.62, coat, [0, -0.05, 0], { smooth: true });
      kit.ball(head, [0.24, 0.24, 0.38], coat, [0, 0.32, 0.18], { smooth: true });
      kit.ball(head, 0.06, "#1f2937", [0, 0.26, 0.52], { shiny: true });
      kit.eyes(head, 0.14, 0.36, 0.34, 0.055).forEach((e) => (e.name = "eye"));
      for (const s of [-1, 1]) {
        const ear = this.joint(head, s < 0 ? "earL" : "earR", [s * 0.2, 0.48, 0.06]);
        kit.ball(ear, [0.08, 0.2, 0.06], coat, [0, 0.12, 0], { smooth: true });
        // Branching 3D antlers
        const antler = kit.tube(head, 0.025, 0.04, 0.55, "#fde68a", [s * 0.14, 0.72, 0.08]);
        antler.rotation.z = -s * 0.4;
        kit.tube(head, 0.02, 0.03, 0.28, "#fde68a", [s * 0.28, 0.84, 0.12]).rotation.z = -s * 0.85;
      }
      for (const [name, sx, sz] of [["legFL", -0.22, 0.52], ["legFR", 0.22, 0.52], ["legBL", -0.22, -0.52], ["legBR", 0.22, -0.52]] as const) {
        const leg = this.joint(g, name, [sx, 0.92, sz]);
        kit.tube(leg, 0.08, 0.055, 0.92, coat, [0, -0.46, 0]);
        kit.box(leg, [0.1, 0.08, 0.12], "#292524", [0, -0.92, 0.02]);
      }
      const tail = this.joint(g, "tail", [0, 1.24, -0.82]);
      kit.ball(tail, [0.12, 0.18, 0.12], "#ffffff", [0, 0.05, -0.08], { smooth: true });
      kit.aoDisc(g, 0.95, [0, 0.02, 0], 0.26);
      return g;
    }

    if (species === "rabbit") {
      const fur = "#f5f5f4";
      kit.ball(g, [0.3, 0.32, 0.42], fur, [0, 0.34, 0], { smooth: true });
      const head = this.joint(g, "head", [0, 0.62, 0.28]);
      kit.ball(head, 0.24, fur, [0, 0, 0], { smooth: true });
      kit.ball(head, 0.05, "#f9a8d4", [0, -0.02, 0.24], { smooth: true });
      kit.eyes(head, 0.1, 0.04, 0.2, 0.045).forEach((e) => (e.name = "eye"));
      for (const s of [-1, 1]) {
        const ear = this.joint(head, s < 0 ? "earL" : "earR", [s * 0.1, 0.18, -0.02]);
        kit.ball(ear, [0.06, 0.26, 0.05], fur, [0, 0.18, 0], { smooth: true });
        kit.ball(ear, [0.035, 0.18, 0.03], "#fbcfe8", [0, 0.18, 0.03], { smooth: true });
      }
      const tail = this.joint(g, "tail", [0, 0.32, -0.4]);
      kit.ball(tail, 0.13, "#ffffff", [0, 0, -0.06], { smooth: true });
      kit.aoDisc(g, 0.45, [0, 0.02, 0], 0.22);
      return g;
    }

    if (species === "parrot" || species === "snowy-owl") {
      const isOwl = species === "snowy-owl";
      const bodyCol = isOwl ? "#f8fafc" : "#10b981";
      const wingCol = isOwl ? "#e2e8f0" : "#06b6d4";
      const accentCol = isOwl ? "#f59e0b" : "#fbbf24";
      kit.ball(g, [0.24, 0.26, 0.45], bodyCol, [0, 0, 0], { smooth: true });
      const head = this.joint(g, "head", [0, 0.18, 0.36]);
      kit.ball(head, isOwl ? 0.24 : 0.2, isOwl ? "#ffffff" : accentCol, [0, 0, 0], { smooth: true });
      kit.eyes(head, 0.1, 0.04, 0.17, 0.048).forEach((e) => (e.name = "eye"));
      kit.tube(head, 0, 0.08, 0.22, accentCol, [0, -0.04, 0.26], {}, 6).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) {
        const wing = this.joint(g, s < 0 ? "wingL" : "wingR", [s * 0.2, 0.06, 0]);
        kit.ball(wing, [0.68, 0.06, 0.32], wingCol, [s * 0.56, 0, -0.04], { smooth: true, shiny: true });
        if (!isOwl) kit.ball(wing, [0.38, 0.05, 0.22], "#a855f7", [s * 0.92, 0, -0.08], { smooth: true });
      }
      const tail = this.joint(g, "tail", [0, -0.02, -0.44]);
      kit.box(tail, [0.28, 0.05, 0.46], wingCol, [0, 0, -0.22]);
      return g;
    }

    if (species === "butterfly") {
      const palettes = [
        ["#38bdf8", "#a855f7"],
        ["#fbbf24", "#f472b6"],
        ["#34d399", "#22d3ee"],
        ["#c084fc", "#fde047"],
      ];
      const [c1, c2] = palettes[Math.floor(Math.random() * palettes.length)];
      kit.tube(g, 0.03, 0.03, 0.34, "#1e293b", [0, 0, 0]).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) {
        const wing = this.joint(g, s < 0 ? "wingL" : "wingR", [s * 0.03, 0, 0]);
        kit.ball(wing, [0.34, 0.02, 0.26], c1, [s * 0.28, 0, 0.08], { glow: 0.22, shiny: true });
        kit.ball(wing, [0.22, 0.02, 0.18], c2, [s * 0.22, 0, -0.14], { glow: 0.28, shiny: true });
      }
      return g;
    }

    if (species === "squirrel") {
      const fur = "#b45309";
      kit.ball(g, [0.22, 0.24, 0.36], fur, [0, 0.24, 0], { smooth: true });
      const head = this.joint(g, "head", [0, 0.44, 0.24]);
      kit.ball(head, 0.18, fur, [0, 0, 0], { smooth: true });
      kit.eyes(head, 0.08, 0.03, 0.16, 0.038).forEach((e) => (e.name = "eye"));
      const tail = this.joint(g, "tail", [0, 0.3, -0.3]);
      kit.ball(tail, [0.16, 0.38, 0.2], "#d97706", [0, 0.28, -0.1], { smooth: true });
      kit.aoDisc(g, 0.38, [0, 0.02, 0], 0.2);
      return g;
    }

    if (species === "elephant") {
      const skin = "#64748b";
      kit.ball(g, [1.05, 1.0, 1.45], skin, [0, 1.65, 0], { smooth: true, tex: "stone" });
      const head = this.joint(g, "head", [0, 2.05, 1.28]);
      kit.ball(head, 0.72, skin, [0, 0, 0], { smooth: true });
      kit.eyes(head, 0.35, 0.16, 0.54, 0.08).forEach((e) => (e.name = "eye"));
      for (const s of [-1, 1]) {
        const ear = this.joint(head, s < 0 ? "earL" : "earR", [s * 0.62, 0.1, -0.1]);
        kit.ball(ear, [0.46, 0.62, 0.1], "#94a3b8", [s * 0.24, -0.05, 0], { smooth: true });
        kit.tube(head, 0.02, 0.08, 0.7, "#fef9c3", [s * 0.28, -0.25, 0.62], { shiny: true }).rotation.x = 1.1;
      }
      const trunk = this.joint(head, "trunk", [0, -0.15, 0.62]);
      kit.tube(trunk, 0.14, 0.22, 1.15, skin, [0, -0.52, 0.12], { smooth: true });
      for (const [name, sx, sz] of [["legFL", -0.52, 0.85], ["legFR", 0.52, 0.85], ["legBL", -0.52, -0.85], ["legBR", 0.52, -0.85]] as const) {
        const leg = this.joint(g, name, [sx, 1.2, sz]);
        kit.tube(leg, 0.24, 0.26, 1.2, skin, [0, -0.6, 0], { smooth: true });
      }
      kit.aoDisc(g, 1.9, [0, 0.03, 0], 0.3);
      return g;
    }

    if (species === "arctic-fox" || species === "black-cat") {
      const isCat = species === "black-cat";
      const fur = isCat ? "#1e1b4b" : "#f8fafc";
      const accent = isCat ? "#4ade80" : "#bae6fd";
      kit.ball(g, [0.28, 0.3, 0.6], fur, [0, 0.52, 0], { smooth: true });
      const head = this.joint(g, "head", [0, 0.78, 0.48]);
      kit.ball(head, [0.24, 0.22, 0.3], fur, [0, 0, 0], { smooth: true });
      if (isCat) {
        for (const s of [-1, 1]) kit.ball(head, 0.06, accent, [s * 0.1, 0.04, 0.24], { glow: 1.3 });
      } else {
        kit.eyes(head, 0.1, 0.04, 0.24, 0.045).forEach((e) => (e.name = "eye"));
        kit.ball(head, 0.05, "#171717", [0, -0.04, 0.31]);
      }
      for (const s of [-1, 1]) {
        const ear = this.joint(head, s < 0 ? "earL" : "earR", [s * 0.14, 0.2, 0]);
        kit.tube(ear, 0, 0.09, 0.2, fur, [0, 0.08, 0], {}, 4);
      }
      for (const [name, sx, sz] of [["legFL", -0.14, 0.34], ["legFR", 0.14, 0.34], ["legBL", -0.14, -0.34], ["legBR", 0.14, -0.34]] as const) {
        const leg = this.joint(g, name, [sx, 0.42, sz]);
        kit.tube(leg, 0.06, 0.05, 0.42, fur, [0, -0.21, 0]);
      }
      const tail = this.joint(g, "tail", [0, 0.58, -0.54]);
      kit.ball(tail, [0.14, 0.16, 0.46], isCat ? fur : "#ffffff", [0, 0.14, -0.26], { smooth: true });
      kit.aoDisc(g, 0.65, [0, 0.02, 0], 0.26);
      return g;
    }

    if (species === "bg-penguin") {
      kit.ball(g, [0.36, 0.48, 0.34], "#1e293b", [0, 0.52, 0], { smooth: true });
      kit.ball(g, [0.26, 0.36, 0.22], "#ffffff", [0, 0.5, 0.16], { smooth: true });
      const head = this.joint(g, "head", [0, 1.06, 0]);
      kit.ball(head, 0.3, "#1e293b", [0, 0, 0], { smooth: true });
      kit.eyes(head, 0.11, 0.04, 0.26, 0.048).forEach((e) => (e.name = "eye"));
      kit.tube(head, 0, 0.09, 0.22, "#f97316", [0, -0.06, 0.34], {}, 6).rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) {
        const arm = this.joint(g, s < 0 ? "armL" : "armR", [s * 0.32, 0.72, 0]);
        kit.ball(arm, [0.08, 0.28, 0.14], "#0f172a", [s * 0.04, -0.22, 0], { smooth: true });
      }
      kit.aoDisc(g, 0.55, [0, 0.02, 0], 0.24);
      return g;
    }

    if (species === "freighter") {
      kit.box(g, [0.7, 0.45, 2.2], "#94a3b8", [0, 0, 0], { shiny: true, metal: 0.65, tex: "metal" });
      kit.box(g, [1.5, 0.16, 0.85], "#38bdf8", [0, 0, -0.2], { shiny: true, metal: 0.5 });
      kit.ball(g, [0.24, 0.2, 0.45], "#7dd3fc", [0, 0.24, 0.65], { glow: 0.9, shiny: true });
      for (const s of [-1, 1]) {
        kit.ball(g, [0.16, 0.16, 0.55], "#38bdf8", [s * 0.32, 0, -1.3], { glow: 0.85 });
        kit.ball(g, 0.09, s < 0 ? "#4ade80" : "#fbbf24", [s * 0.78, 0.1, -0.2], { glow: 0.9 });
      }
      return g;
    }

    if (species === "ufo") {
      const disc = this.joint(g, "disc", [0, 0, 0]);
      kit.tube(disc, 0.85, 1.35, 0.28, "#cbd5e1", [0, 0, 0], { shiny: true, metal: 0.7, tex: "metal" }, 18);
      kit.tube(disc, 1.35, 0.65, 0.22, "#475569", [0, -0.22, 0], { shiny: true, metal: 0.6 }, 18);
      kit.ball(disc, [0.58, 0.42, 0.58], "#38bdf8", [0, 0.24, 0], { shiny: true, clearcoat: 1, glow: 0.65, opacity: 0.85 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        kit.ball(disc, 0.1, i % 2 ? "#a855f7" : "#4ade80", [Math.cos(a) * 1.24, -0.02, Math.sin(a) * 1.24], { glow: 0.9 });
      }
      const beam = kit.tube(g, 0.35, 1.25, 2.2, "#38bdf8", [0, -1.35, 0], { glow: 0.65, opacity: 0.16 }, 14);
      beam.castShadow = beam.receiveShadow = false;
      beam.name = "beam";
      beam.visible = false;
      return g;
    }

    if (species === "satellite") {
      kit.box(g, [0.62, 0.62, 0.9], "#e2e8f0", [0, 0, 0], { shiny: true, metal: 0.7, tex: "metal" });
      kit.tube(g, 0.45, 0.12, 0.28, "#cbd5e1", [0, 0, 0.56], { shiny: true, metal: 0.6 }, 14).rotation.x = Math.PI / 2;
      kit.ball(g, 0.08, "#4ade80", [0, 0.42, 0], { glow: 1.4 });
      for (const s of [-1, 1]) {
        kit.box(g, [1.55, 0.05, 0.58], "#0284c7", [s * 1.15, 0, 0], { shiny: true, glow: 0.35, metal: 0.4 });
      }
      return g;
    }

    // "bat"
    kit.ball(g, [0.2, 0.24, 0.26], "#312e81", [0, 0, 0], { smooth: true });
    const head = this.joint(g, "head", [0, 0.12, 0.18]);
    kit.ball(head, 0.16, "#312e81", [0, 0, 0], { smooth: true });
    for (const s of [-1, 1]) {
      kit.ball(head, 0.045, "#bef264", [s * 0.07, 0.03, 0.13], { glow: 1.4 });
      kit.tube(head, 0, 0.05, 0.14, "#312e81", [s * 0.09, 0.18, 0], {}, 4);
      const wing = this.joint(g, s < 0 ? "wingL" : "wingR", [s * 0.14, 0.04, 0]);
      kit.box(wing, [0.78, 0.03, 0.36], "#4c1d95", [s * 0.42, 0, -0.04], { glow: 0.2 });
    }
    return g;
  }

  dispose() {
    this.clear();
  }
}
