import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { ArcadeGameKind } from "../../data";
import { VIEW_HEIGHT, type GameEngine, type View } from "../engine";
import {
  getGraphicsQuality,
  QUALITY_PRESETS,
  subscribeGraphicsQuality,
  type GraphicsQuality,
  type QualityPreset,
} from "../graphics-settings";
import { BalloonStage } from "./balloon-stage";
import { BlasterStage } from "./blaster-stage";
import { JungleStage } from "./jungle-stage";
import { KeyboardJumpStage } from "./keyboard-jump-stage";
import { PenguinStage } from "./penguin-stage";
import type { Stage } from "./stage";
import { TommyStage } from "./tommy-stage";
import { TossStage } from "./toss-stage";

const stages: Record<ArcadeGameKind, new () => Stage> = {
  "jungle-jump": JungleStage as unknown as new () => Stage,
  "word-blaster": BlasterStage as unknown as new () => Stage,
  "penguin-trek": PenguinStage as unknown as new () => Stage,
  "letter-balloons": BalloonStage as unknown as new () => Stage,
  "keyboard-jump": KeyboardJumpStage as unknown as new () => Stage,
  "type-toss": TossStage as unknown as new () => Stage,
  "tommy-q": TommyStage as unknown as new () => Stage,
};

/**
 * Generates a vibrant procedural HDR studio/sky environment map so glossy,
 * metallic, crystal, balloon, and water 3D surfaces catch realistic multi-tone reflections.
 */
function buildProceduralEnv(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#243658");

  const panelGeo = new THREE.PlaneGeometry(18, 12);
  const addPanel = (color: string, pos: [number, number, number], rot: [number, number, number], intensity = 1.1) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // Balanced soft sky/studio reflections that keep colors rich and never blow out highlights.
  addPanel("#fff7ed", [0, 12, 0], [Math.PI / 2, 0, 0], 1.15);
  addPanel("#bae6fd", [-13, 5, 9], [0, Math.PI / 3, 0], 0.95);
  addPanel("#fde68a", [13, 6, 9], [0, -Math.PI / 3, 0], 0.9);
  addPanel("#a78bfa", [0, 5, -14], [0, 0, 0], 0.7);
  addPanel("#34d399", [-10, -4, -10], [0, Math.PI / 4, 0], 0.5);
  addPanel("#1e293b", [0, -10, 0], [-Math.PI / 2, 0, 0], 0.45);

  const rt = pmrem.fromScene(envScene, 0.04);
  panelGeo.dispose();
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) (obj.material as THREE.Material).dispose();
  });
  pmrem.dispose();
  return rt;
}

/**
 * Shows a running game inside an element: a living 3D PBR scene with HDR reflections,
 * dynamic Low/Medium/High/Ultra quality scaling, calibrated Unreal Bloom, and sharp HUD text.
 */
export class Display {
  private host: HTMLElement;
  private showLabels: boolean;
  private allowFullQuality: boolean;
  private overlay = document.createElement("canvas");
  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private stage: Stage | null = null;
  private preset: QualityPreset;
  private unsubscribeQuality: (() => void) | null = null;

  constructor(host: HTMLElement, kind: ArcadeGameKind, { labels = true, shadows = true } = {}) {
    this.host = host;
    this.showLabels = labels;
    this.allowFullQuality = shadows;
    this.preset = shadows ? QUALITY_PRESETS[getGraphicsQuality()] : QUALITY_PRESETS.low;

    try {
      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.94;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = shadows && this.preset.shadows;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer = renderer;
      this.stage = new stages[kind]();
      this.stage.configureQuality(shadows, this.preset);
      this.envTarget = buildProceduralEnv(renderer);
      this.stage.scene.environment = this.envTarget.texture;

      if (shadows) {
        const w = Math.max(host.clientWidth, 320);
        const h = Math.max(host.clientHeight, 240);
        const composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(this.stage.scene, this.stage.camera));
        const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), this.preset.bloomStrength || 0.14, 0.32, 0.98);
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
        this.composer = composer;
        this.bloomPass = bloom;
        this.unsubscribeQuality = subscribeGraphicsQuality(() => this.applyQuality(getGraphicsQuality()));
      }

      renderer.domElement.className = "zg-canvas";
      host.append(renderer.domElement);
    } catch {
      this.renderer = null; // No WebGL here: use the flat fallback.
    }
    this.overlay.className = "zg-canvas";
    host.append(this.overlay);
  }

  applyQuality(quality: GraphicsQuality) {
    if (!this.allowFullQuality || !this.renderer || !this.stage) return;
    this.preset = QUALITY_PRESETS[quality];
    this.renderer.shadowMap.enabled = this.preset.shadows;
    this.renderer.shadowMap.needsUpdate = true;
    this.stage.applyQuality(this.preset);
    if (this.bloomPass) {
      this.bloomPass.strength = this.preset.bloomStrength;
    }
    // Force pixel ratio & canvas resize on next render frame.
    this.overlay.width = 0;
  }

  get view(): View {
    const { clientWidth, clientHeight } = this.host;
    return { w: (clientWidth / Math.max(clientHeight, 1)) * VIEW_HEIGHT, h: VIEW_HEIGHT };
  }

  render(engine: GameEngine) {
    const { clientWidth, clientHeight } = this.host;
    if (clientWidth === 0 || clientHeight === 0) return;
    const { overlay, renderer, stage, composer, bloomPass, preset } = this;
    const ratio = Math.min(window.devicePixelRatio || 1, preset.maxDpr);
    const width = Math.round(clientWidth * ratio);
    const height = Math.round(clientHeight * ratio);
    if (overlay.width !== width || overlay.height !== height) {
      overlay.width = width;
      overlay.height = height;
      renderer?.setPixelRatio(ratio);
      renderer?.setSize(clientWidth, clientHeight, false);
      composer?.setPixelRatio(ratio);
      composer?.setSize(clientWidth, clientHeight);
      bloomPass?.resolution.set(clientWidth, clientHeight);
    }
    engine.view = this.view;
    const ctx = overlay.getContext("2d");
    if (!ctx) return;
    const scale = height / VIEW_HEIGHT;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (!renderer || !stage) {
      engine.draw(ctx);
      return;
    }
    stage.sync(engine);
    if (composer && preset.bloom) {
      composer.render();
    } else {
      renderer.render(stage.scene, stage.camera);
    }
    ctx.clearRect(0, 0, engine.view.w, engine.view.h);
    if (!this.showLabels) return;
    const at = (x: number, y: number, lift?: number) => stage.project(engine, x, y, lift);
    stage.labels(ctx, engine, at);
    engine.drawMessages(ctx, at);
  }

  dispose() {
    this.unsubscribeQuality?.();
    this.stage?.dispose();
    this.bloomPass?.dispose();
    this.composer?.dispose();
    this.envTarget?.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.host.replaceChildren();
  }
}
