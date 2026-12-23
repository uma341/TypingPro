import * as THREE from "three";

export type Vec = [x: number, y: number, z: number];
export type SurfaceTex = "grass" | "bark" | "stone" | "snow" | "ice" | "metal" | "water" | "wood" | "carnival" | "asphalt";

export type Look = {
  /** Light the surface gives off itself, 0–1.5 of its own colour (values > 0.8 bloom!). */
  glow?: number;
  opacity?: number;
  /** Smooth and reflective with physical clearcoat sheen. */
  shiny?: boolean;
  /** Round shading instead of visible facets. */
  smooth?: boolean;
  /** Metallic reflectance (0–1). */
  metal?: number;
  /** Explicit roughness override (0–1). */
  rough?: number;
  /** Clearcoat glossy layer strength (0–1). */
  clearcoat?: number;
  /** Procedural PBR surface texture + bump map. */
  tex?: SurfaceTex;
  /** UV repeat factor for procedural textures. */
  repeat?: number;
};

function hash2(x: number, y: number, seed: number) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/**
 * Builds rich, textured 3D models out of reusable geometries, procedural PBR textures,
 * ambient occlusion discs, volumetric light shafts, and physical materials.
 */
export class Kit {
  private geometries = new Map<string, THREE.BufferGeometry>();
  private materials = new Map<string, THREE.MeshStandardMaterial>();
  private textures = new Set<THREE.Texture>();
  private surfaceMaps = new Map<string, { map: THREE.CanvasTexture; bump: THREE.CanvasTexture }>();
  private softGlowTex: THREE.CanvasTexture | null = null;
  private aoTex: THREE.CanvasTexture | null = null;
  private shaftTex: THREE.CanvasTexture | null = null;

  /** Generates & caches crisp procedural diffuse + bump maps for tactile 3D surfaces. */
  surface(kind: SurfaceTex, repeat = 1) {
    const key = `${kind}:${repeat}`;
    const cached = this.surfaceMaps.get(key);
    if (cached) return cached;

    const size = 128;
    const diffCanvas = document.createElement("canvas");
    const bumpCanvas = document.createElement("canvas");
    diffCanvas.width = diffCanvas.height = size;
    bumpCanvas.width = bumpCanvas.height = size;
    const dc = diffCanvas.getContext("2d")!;
    const bc = bumpCanvas.getContext("2d")!;

    dc.fillStyle = "#e8e8e8";
    dc.fillRect(0, 0, size, size);
    bc.fillStyle = "#808080";
    bc.fillRect(0, 0, size, size);

    if (kind === "grass") {
      for (let i = 0; i < 620; i++) {
        const x = hash2(i, 1, 1) * size;
        const y = hash2(i, 2, 1) * size;
        const h = 4 + hash2(i, 3, 1) * 10;
        const bright = hash2(i, 4, 1) > 0.48;
        dc.fillStyle = bright ? "rgba(255,255,255,0.22)" : "rgba(40,65,30,0.18)";
        dc.fillRect(x, y, 2, h);
        bc.fillStyle = bright ? "rgba(255,255,255,0.35)" : "rgba(20,20,20,0.3)";
        bc.fillRect(x, y, 2, h);
      }
    } else if (kind === "bark" || kind === "wood") {
      const planks = kind === "wood";
      for (let i = 0; i < 42; i++) {
        const y = (i / 42) * size;
        const v = hash2(i, 5, 2);
        dc.fillStyle = v > 0.5 ? "rgba(255,250,240,0.16)" : "rgba(45,25,10,0.2)";
        dc.fillRect(0, y, size, 2 + v * 3);
        bc.fillStyle = v > 0.5 ? "rgba(235,235,235,0.32)" : "rgba(35,35,35,0.35)";
        bc.fillRect(0, y, size, 2);
      }
      if (planks) {
        dc.fillStyle = "rgba(35,20,10,0.28)";
        bc.fillStyle = "rgba(0,0,0,0.65)";
        for (let p = 0; p < 4; p++) {
          const py = p * (size / 4);
          dc.fillRect(0, py, size, 2);
          bc.fillRect(0, py, size, 2);
        }
      }
    } else if (kind === "stone") {
      for (let i = 0; i < 220; i++) {
        const x = hash2(i, 1, 3) * size;
        const y = hash2(i, 2, 3) * size;
        const r = 2 + hash2(i, 3, 3) * 9;
        const light = hash2(i, 4, 3) > 0.5;
        dc.fillStyle = light ? "rgba(255,255,255,0.17)" : "rgba(25,28,38,0.2)";
        dc.beginPath();
        dc.arc(x, y, r, 0, Math.PI * 2);
        dc.fill();
        bc.fillStyle = light ? "rgba(240,240,240,0.32)" : "rgba(30,30,30,0.38)";
        bc.beginPath();
        bc.arc(x, y, r, 0, Math.PI * 2);
        bc.fill();
      }
    } else if (kind === "snow" || kind === "ice") {
      dc.fillStyle = "#f5faff";
      dc.fillRect(0, 0, size, size);
      for (let i = 0; i < 240; i++) {
        const x = hash2(i, 1, 4) * size;
        const y = hash2(i, 2, 4) * size;
        const r = kind === "ice" ? 3 + hash2(i, 3, 4) * 10 : 1.5 + hash2(i, 3, 4) * 4;
        dc.fillStyle = hash2(i, 4, 4) > 0.45 ? "rgba(255,255,255,0.45)" : "rgba(125,211,252,0.18)";
        dc.beginPath();
        dc.arc(x, y, r, 0, Math.PI * 2);
        dc.fill();
        bc.fillStyle = hash2(i, 4, 4) > 0.5 ? "rgba(255,255,255,0.38)" : "rgba(90,90,90,0.25)";
        bc.fillRect(x, y, r, 1.5);
      }
      if (kind === "ice") {
        dc.strokeStyle = "rgba(255,255,255,0.48)";
        dc.lineWidth = 1.5;
        for (let i = 0; i < 14; i++) {
          dc.beginPath();
          dc.moveTo(hash2(i, 6, 4) * size, hash2(i, 7, 4) * size);
          dc.lineTo(hash2(i, 8, 4) * size, hash2(i, 9, 4) * size);
          dc.stroke();
        }
      }
    } else if (kind === "metal") {
      dc.fillStyle = "#ededf2";
      dc.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 2) {
        dc.fillStyle = y % 4 === 0 ? "rgba(255,255,255,0.1)" : "rgba(20,30,50,0.06)";
        dc.fillRect(0, y, size, 1);
      }
      dc.strokeStyle = "rgba(15,23,42,0.26)";
      dc.lineWidth = 2;
      dc.strokeRect(4, 4, size - 8, size - 8);
      dc.beginPath();
      dc.moveTo(0, size / 2);
      dc.lineTo(size, size / 2);
      dc.moveTo(size / 2, 0);
      dc.lineTo(size / 2, size);
      dc.stroke();
      bc.strokeStyle = "rgba(10,10,10,0.7)";
      bc.lineWidth = 2;
      bc.strokeRect(4, 4, size - 8, size - 8);
      for (const [rx, ry] of [[12, 12], [size - 12, 12], [12, size - 12], [size - 12, size - 12]]) {
        dc.fillStyle = "rgba(255,255,255,0.65)";
        dc.beginPath();
        dc.arc(rx, ry, 2.5, 0, Math.PI * 2);
        dc.fill();
        bc.fillStyle = "#ffffff";
        bc.beginPath();
        bc.arc(rx, ry, 2.5, 0, Math.PI * 2);
        bc.fill();
      }
    } else if (kind === "water") {
      dc.fillStyle = "#d8f4ff";
      dc.fillRect(0, 0, size, size);
      dc.strokeStyle = "rgba(255,255,255,0.52)";
      bc.strokeStyle = "rgba(255,255,255,0.45)";
      for (let i = 0; i < 28; i++) {
        const cx = hash2(i, 1, 6) * size;
        const cy = hash2(i, 2, 6) * size;
        const r = 10 + hash2(i, 3, 6) * 20;
        dc.lineWidth = 2;
        dc.beginPath();
        dc.arc(cx, cy, r, 0, Math.PI * 2);
        dc.stroke();
        bc.lineWidth = 3;
        bc.beginPath();
        bc.arc(cx, cy, r, 0, Math.PI * 2);
        bc.stroke();
      }
    } else if (kind === "carnival") {
      for (let i = 0; i < 8; i++) {
        dc.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.22)" : "rgba(15,23,42,0.08)";
        dc.fillRect((i * size) / 8, 0, size / 8, size);
        bc.fillStyle = i % 2 === 0 ? "#c8c8c8" : "#646464";
        bc.fillRect((i * size) / 8, 0, size / 8, size);
      }
    } else if (kind === "asphalt") {
      for (let i = 0; i < 700; i++) {
        const x = hash2(i, 1, 8) * size;
        const y = hash2(i, 2, 8) * size;
        const bright = hash2(i, 3, 8) > 0.5;
        dc.fillStyle = bright ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.22)";
        dc.fillRect(x, y, 2, 2);
        bc.fillStyle = bright ? "rgba(220,220,220,0.4)" : "rgba(25,25,25,0.4)";
        bc.fillRect(x, y, 2, 2);
      }
    }

    const map = this.texture(diffCanvas);
    const bump = this.texture(bumpCanvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeat, repeat);
    bump.repeat.set(repeat, repeat);

    const pair = { map, bump };
    this.surfaceMaps.set(key, pair);
    return pair;
  }

  /** Soft glowing sprite texture for sparkling atmospheric motes, dust, fireflies & embers. */
  glowSprite() {
    if (this.softGlowTex) return this.softGlowTex;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.32, "rgba(255,255,255,0.85)");
    g.addColorStop(0.7, "rgba(255,255,255,0.22)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    this.softGlowTex = this.texture(canvas);
    return this.softGlowTex;
  }

  /** Soft contact Ambient Occlusion shadow disc under characters, platforms, and trees. */
  aoDisc(parent: THREE.Object3D, radius: number, at: Vec, opacity = 0.34) {
    if (!this.aoTex) {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 64;
      const ctx = canvas.getContext("2d")!;
      const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
      g.addColorStop(0, "rgba(10,15,30,0.85)");
      g.addColorStop(0.55, "rgba(10,15,30,0.38)");
      g.addColorStop(1, "rgba(10,15,30,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
      this.aoTex = this.texture(canvas);
    }
    const geo = this.geometry("ao-plane", () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
    const mat = new THREE.MeshBasicMaterial({
      map: this.aoTex,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    this.materials.set(`ao:${opacity}:${Math.random()}`, mat as unknown as THREE.MeshStandardMaterial);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...at);
    mesh.scale.setScalar(radius);
    mesh.castShadow = mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }

  /** Soft volumetric god-ray / light-shaft plane using additive blending. */
  lightShaft(parent: THREE.Object3D, width: number, height: number, color: string, at: Vec, opacity = 0.16) {
    if (!this.shaftTex) {
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 128;
      const ctx = canvas.getContext("2d")!;
      const g = ctx.createLinearGradient(0, 0, 0, 128);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.22, "rgba(255,255,255,0.95)");
      g.addColorStop(0.75, "rgba(255,255,255,0.35)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 128);
      const hGrad = ctx.createLinearGradient(0, 0, 64, 0);
      hGrad.addColorStop(0, "rgba(0,0,0,1)");
      hGrad.addColorStop(0.35, "rgba(0,0,0,0)");
      hGrad.addColorStop(0.65, "rgba(0,0,0,0)");
      hGrad.addColorStop(1, "rgba(0,0,0,1)");
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, 0, 64, 128);
      this.shaftTex = this.texture(canvas);
    }
    const geo = this.geometry("shaft-plane", () => new THREE.PlaneGeometry(1, 1));
    const mat = new THREE.MeshBasicMaterial({
      color,
      map: this.shaftTex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.materials.set(`shaft:${color}:${opacity}:${Math.random()}`, mat as unknown as THREE.MeshStandardMaterial);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...at);
    mesh.scale.set(width, height, 1);
    mesh.castShadow = mesh.receiveShadow = false;
    parent.add(mesh);
    return mesh;
  }

  material(color: string, look: Look = {}) {
    const key = color + JSON.stringify(look);
    let material = this.materials.get(key);
    if (!material) {
      const { glow = 0, opacity = 1, shiny = false, smooth = false, metal, rough, clearcoat, tex, repeat = 1 } = look;
      const maps = tex ? this.surface(tex, repeat) : null;
      const usePhysical = shiny || (clearcoat ?? 0) > 0;
      if (usePhysical) {
        material = new THREE.MeshPhysicalMaterial({
          color,
          map: maps?.map ?? null,
          bumpMap: maps?.bump ?? null,
          bumpScale: maps ? 0.08 : 0,
          roughness: rough ?? 0.18,
          metalness: metal ?? 0.14,
          clearcoat: clearcoat ?? 0.78,
          clearcoatRoughness: 0.12,
          envMapIntensity: 0.75,
          emissive: color,
          emissiveIntensity: glow * 0.65,
          flatShading: false,
          transparent: opacity < 1,
          depthWrite: opacity === 1,
          opacity,
        });
      } else {
        material = new THREE.MeshStandardMaterial({
          color,
          map: maps?.map ?? null,
          bumpMap: maps?.bump ?? null,
          bumpScale: maps ? 0.12 : 0,
          roughness: rough ?? (smooth ? 0.58 : 0.78),
          metalness: metal ?? 0.05,
          envMapIntensity: 0.32,
          emissive: color,
          emissiveIntensity: glow * 0.65,
          flatShading: !smooth && !maps,
          transparent: opacity < 1,
          depthWrite: opacity === 1,
          opacity,
        });
      }
      this.materials.set(key, material);
    }
    return material;
  }

  geometry(key: string, create: () => THREE.BufferGeometry) {
    let geometry = this.geometries.get(key);
    if (!geometry) {
      geometry = create();
      this.geometries.set(key, geometry);
    }
    return geometry;
  }

  mesh(parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: string, at: Vec, look?: Look) {
    const mesh = new THREE.Mesh(geometry, this.material(color, look));
    mesh.position.set(...at);
    mesh.castShadow = (look?.opacity ?? 1) === 1;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  /** A ball, or an egg shape when `size` has three numbers. */
  ball(parent: THREE.Object3D, size: number | Vec, color: string, at: Vec, look?: Look) {
    const round = look?.smooth || look?.shiny;
    const geometry = round
      ? this.geometry("sphere", () => new THREE.SphereGeometry(1, 32, 22))
      : this.geometry("ball", () => new THREE.IcosahedronGeometry(1, 2));
    const mesh = this.mesh(parent, geometry, color, at, look);
    if (typeof size === "number") mesh.scale.setScalar(size);
    else mesh.scale.set(...size);
    return mesh;
  }

  /** Subtle soft atmospheric halo (no glare or haze). */
  halo(parent: THREE.Object3D, size: number | Vec, color: string, at: Vec, opacity = 0.08) {
    const mesh = this.ball(parent, size, color, at, { glow: 0.5, opacity: Math.min(opacity, 0.09), smooth: true });
    mesh.castShadow = mesh.receiveShadow = false;
    return mesh;
  }

  rock(parent: THREE.Object3D, size: number | Vec, color: string, at: Vec, look?: Look) {
    const mesh = this.mesh(parent, this.geometry("rock", () => new THREE.DodecahedronGeometry(1)), color, at, { tex: "stone", ...look });
    if (typeof size === "number") mesh.scale.setScalar(size);
    else mesh.scale.set(...size);
    return mesh;
  }

  /** Faceted glowing crystal shard. */
  crystal(parent: THREE.Object3D, size: Vec, color: string, at: Vec, glow = 0.65) {
    const geo = this.geometry("crystal", () => new THREE.OctahedronGeometry(1, 0));
    const mesh = this.mesh(parent, geo, color, at, { shiny: true, glow, metal: 0.28, rough: 0.1, clearcoat: 1 });
    mesh.scale.set(...size);
    return mesh;
  }

  box(parent: THREE.Object3D, size: Vec, color: string, at: Vec, look?: Look) {
    const mesh = this.mesh(parent, this.geometry("box", () => new THREE.BoxGeometry(1, 1, 1)), color, at, look);
    mesh.scale.set(...size);
    return mesh;
  }

  /** A cylinder, or a cone when one radius is 0. */
  tube(parent: THREE.Object3D, top: number, bottom: number, height: number, color: string, at: Vec, look?: Look, sides = 12) {
    const geometry = this.geometry(`tube ${top} ${bottom} ${height} ${sides}`, () => new THREE.CylinderGeometry(top, bottom, height, sides));
    return this.mesh(parent, geometry, color, at, look);
  }

  ring(parent: THREE.Object3D, radius: number, thickness: number, color: string, at: Vec, look?: Look, arc = Math.PI * 2) {
    const geometry = this.geometry(`ring ${radius} ${thickness} ${arc}`, () => new THREE.TorusGeometry(radius, thickness, 10, 36, arc));
    return this.mesh(parent, geometry, color, at, look);
  }

  private shape(parent: THREE.Object3D, key: string, draw: (shape: THREE.Shape) => void, color: string, at: Vec, size: number, look?: Look) {
    const geometry = this.geometry(key, () => {
      const shape = new THREE.Shape();
      draw(shape);
      const result = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
      return result.center();
    });
    const mesh = this.mesh(parent, geometry, color, at, { glow: 0.22, shiny: true, metal: 0.28, clearcoat: 0.8, ...look });
    mesh.scale.setScalar(size);
    return mesh;
  }

  star(parent: THREE.Object3D, size: number, color: string, at: Vec) {
    return this.shape(parent, "star", (shape) => {
      for (let i = 0; i < 10; i++) {
        const radius = i % 2 ? 0.45 : 1;
        const angle = Math.PI / 2 + (i * Math.PI) / 5;
        if (i === 0) shape.moveTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
        else shape.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      }
      shape.closePath();
    }, color, at, size);
  }

  heart(parent: THREE.Object3D, size: number, at: Vec, color = "#f43f5e") {
    return this.shape(parent, "heart", (shape) => {
      shape.moveTo(0, -1);
      shape.bezierCurveTo(-1.6, 0.1, -0.8, 1.2, 0, 0.35);
      shape.bezierCurveTo(0.8, 1.2, 1.6, 0.1, 0, -1);
    }, color, at, size, { metal: 0.14 });
  }

  coin(parent: THREE.Object3D, size: number, at: Vec) {
    const group = new THREE.Group();
    group.position.set(...at);
    const outer = this.tube(group, 1, 1, 0.26, "#f59e0b", [0, 0, 0], { glow: 0.14, shiny: true, metal: 0.55 }, 24);
    const inner = this.tube(group, 0.72, 0.72, 0.32, "#fde047", [0, 0, 0], { glow: 0.22, shiny: true, metal: 0.45 }, 24);
    outer.rotation.x = inner.rotation.x = Math.PI / 2;
    group.scale.setScalar(size);
    parent.add(group);
    return group;
  }

  flag(parent: THREE.Object3D, height: number, color: string, at: Vec) {
    const group = new THREE.Group();
    group.position.set(...at);
    this.tube(group, 0.06, 0.06, 1, "#cbd5e1", [0, 0.5, 0], { shiny: true, metal: 0.65 }).scale.set(1, height, 1);
    group.children[0].position.y = height / 2;
    const cloth = this.tube(group, 0, 1, 1, color, [height * 0.24, height * 0.8, 0], { glow: 0.32 }, 3);
    cloth.scale.set(height * 0.22, height * 0.48, 0.06);
    cloth.rotation.z = -Math.PI / 2;
    cloth.name = "cloth";
    this.ball(group, 0.13, "#fde047", [0, height, 0], { shiny: true, metal: 0.5, glow: 0.55 });
    parent.add(group);
    return group;
  }

  cloud(parent: THREE.Object3D, size: number, at: Vec, color = "#ffffff") {
    const group = new THREE.Group();
    group.position.set(...at);
    for (const [x, y, r] of [[0, 0, 1], [-1, -0.2, 0.75], [1.05, -0.2, 0.8], [0.4, 0.45, 0.75], [-1.7, -0.4, 0.45], [1.8, -0.4, 0.5]]) {
      this.ball(group, [r, r * 0.8, r * 0.8], color, [x, y, 0], { glow: 0.08, smooth: true, rough: 0.9 }).castShadow = false;
    }
    group.scale.setScalar(size);
    parent.add(group);
    return group;
  }

  /** Two expressive glossy eyes on a head looking along +z. */
  eyes(parent: THREE.Object3D, spread: number, y: number, z: number, size: number) {
    return [-1, 1].map((side) => {
      const eye = this.ball(parent, [size, size * 1.25, size * 0.6], "#171717", [side * spread, y, z], { shiny: true, clearcoat: 1 });
      const shine = this.ball(eye, 0.32, "#ffffff", [0.25, 0.35, 0.8], { glow: 1.1 });
      shine.castShadow = false;
      return eye;
    });
  }

  /** A vertical colour gradient, for skies and waterfalls. */
  gradient(colors: readonly string[]) {
    const canvas = document.createElement("canvas");
    canvas.width = 4;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    const gradient = ctx.createLinearGradient(0, 0, 0, 256);
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 4, 256);
    return this.texture(canvas);
  }

  /** Hard-edged stripes from top to bottom. */
  stripes(colors: readonly string[]) {
    const canvas = document.createElement("canvas");
    canvas.width = 4;
    canvas.height = colors.length * 16;
    const ctx = canvas.getContext("2d")!;
    colors.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, i * 16, 4, 16);
    });
    return this.texture(canvas);
  }

  private texture(canvas: HTMLCanvasElement) {
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    this.textures.add(texture);
    return texture;
  }

  dispose() {
    for (const item of [...this.geometries.values(), ...this.materials.values(), ...this.textures]) item.dispose();
  }
}

/** Keeps one 3D model for every object in a list: new ones are built, missing ones removed. */
export class Pool<Item extends object, Model extends THREE.Object3D = THREE.Group> {
  private models = new Map<Item, Model>();

  constructor(
    private parent: THREE.Object3D,
    private build: (item: Item) => Model,
  ) {}

  sync(items: Iterable<Item>, update: (model: Model, item: Item) => void) {
    const missing = new Set(this.models.keys());
    for (const item of items) {
      missing.delete(item);
      let model = this.models.get(item);
      if (!model) {
        model = this.build(item);
        this.models.set(item, model);
        this.parent.add(model);
      }
      update(model, item);
    }
    for (const item of missing) {
      this.parent.remove(this.models.get(item)!);
      this.models.delete(item);
    }
  }
}

/** Repeats a position so scenery that leaves on one side comes back on the other. */
export function wrap(value: number, span: number) {
  return ((((value + span / 2) % span) + span) % span) - span / 2;
}

/** How open the eyes are right now; closes for a moment every few seconds. */
export const blink = (clock: number) => Math.min(Math.abs(Math.sin(clock * 0.9)) * 12, 1) || 0.1;
