import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { getAccentHex, onAccentChange } from '@/lib/accent';
import { onThemeChange } from '@/lib/theme';
import type { ThemeMode } from '@/types/index';
import { FpsGuard } from './capabilities';
import { buildMuseumEnvironment, CORRIDOR_BAY_SPAN_Z } from './environment';
import { createPavilionRuntime } from './exhibits';
import { computeMuseumLighting } from './lighting';
import { createArchitecturalTextures } from './textures';
import { MUSEUM_PALETTES } from './theme-palettes';
import type { AnchorFrameData, ExhibitRuntime, MuseumOptions } from './types';

const DUST_CORE_DAY = new THREE.Color('#fffdf7');
const DUST_CORE_NIGHT = new THREE.Color('#ffefc8');

export class MuseumScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly envMap: THREE.Texture;
  private readonly composer: EffectComposer | null = null;
  private readonly bloomPass: UnrealBloomPass | null = null;
  private readonly textures: ReturnType<typeof createArchitecturalTextures>;
  private readonly env: ReturnType<typeof buildMuseumEnvironment>;
  private readonly pavilionAnchors: THREE.Group[] = [];
  private readonly pavilionRuntimes: ExhibitRuntime[] = [];
  private readonly skylight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fog: THREE.FogExp2;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNDC = new THREE.Vector2(0, 0);
  private readonly fpsGuard: FpsGuard;
  private readonly targetSunPos = new THREE.Vector3();

  private currentTheme: ThemeMode;
  private isDarkPlaque: boolean;
  private activeIndex = 0;
  private targetPhase = 0;
  private smoothPhase = 0;
  private mode: 'walk' | 'focus' = 'walk';
  private diveMode = false;
  private hoveredIndex: number | null = null;
  private focusFactor = 0;
  private overlaysBlocked = false;
  private sunHour = 10.5;
  private autoTourEnabled = false;
  private telemetryTimer = 0;

  // 360° Drag-to-Inspect inertia state per pavilion
  private userSpinY: number[] = [];
  private userSpinX: number[] = [];
  private spinVelY = 0;
  private spinVelX = 0;
  private isDragging = false;
  private dragMoved = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastDragX = 0;
  private lastDragY = 0;
  private hasTriggeredDragHint = false;

  private pointerX = 0;
  private pointerY = 0;
  private camPos = new THREE.Vector3(0, -0.22, 5.55);
  private lookAtPos = new THREE.Vector3(0, -0.24, -22);
  private targetWorld = new THREE.Vector3();
  private targetProjected = new THREE.Vector3();
  private readonly tempAnchorWorld = new THREE.Vector3();
  private readonly tempAnchorProjected = new THREE.Vector3();
  private readonly tempViewPos = new THREE.Vector3();

  private bayAnchorStates: Array<{
    anchorX: number;
    anchorY: number;
    targetX: number;
    targetY: number;
    scale: number;
    opacity: number;
    prevDepth: number;
    initialized: boolean;
  }> = [];
  private manualBiasFactor = 1;
  private maxMobileDpr = 2.0;
  private adaptiveDprElapsed = 0;
  private adaptiveDprFrames = 0;
  private shadowThrottleTick = 0;
  private lastShadowSunHour = -1;
  private lastShadowTheme: ThemeMode | null = null;

  private wheelAccumulator = 0;
  private lastWheelSwitch = 0;
  private rafId = 0;
  private disposed = false;
  private hasRenderedFirstFrame = false;
  private isPageHidden = false;
  private lastTime = performance.now();
  private elapsed = 0;

  private readonly stopThemeListener: () => void;
  private readonly stopAccentListener: () => void;

  private isCompactViewport(): boolean {
    return typeof window !== 'undefined' && window.innerWidth < 900;
  }

  private applyPixelRatio(width: number, height: number): number {
    const compact = this.isCompactViewport();
    const dprCap = compact ? this.maxMobileDpr : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(width, height);
    }
    if (this.env) {
      this.env.dustMat.uniforms.uPixelRatio.value = dpr;
    }
    return dpr;
  }

  constructor(private readonly options: MuseumOptions) {
    const { canvas, pavilions, initialTheme, initialSunHour } = options;
    this.currentTheme = initialTheme;
    const initialPalette = MUSEUM_PALETTES[initialTheme];
    if (typeof initialSunHour === 'number') {
      this.sunHour = Math.max(0, Math.min(24, initialSunHour));
    }
    const initialLighting = computeMuseumLighting(this.sunHour, this.currentTheme);
    this.isDarkPlaque = initialTheme === 'blueprint-dark';

    const compact = this.isCompactViewport();
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    const dpr = this.applyPixelRatio(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = initialLighting.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = !compact;
    if (compact) {
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.scene = new THREE.Scene();
    this.scene.background = initialLighting.backgroundColor.clone();
    this.fog = new THREE.FogExp2(initialLighting.fogColor.getHex(), initialLighting.fogDensity);
    this.scene.fog = this.fog;

    // Bake realistic studio IBL environment map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envMap = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();
    this.scene.environment = this.envMap;
    this.scene.environmentIntensity = initialLighting.envIntensity;

    this.camera = new THREE.PerspectiveCamera(
      compact ? 50 : 46,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      180
    );
    if (compact) {
      this.camPos.set(0, -0.32, 6.55);
      this.lookAtPos.set(0, -0.46, -22);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.lookAtPos);

    this.hemiLight = new THREE.HemisphereLight(
      initialLighting.hemiSkyColor.getHex(),
      initialLighting.hemiGroundColor.getHex(),
      initialLighting.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.skylight = new THREE.DirectionalLight(
      initialLighting.skylightColor.getHex(),
      initialLighting.skylightIntensity
    );
    this.skylight.castShadow = true;
    const shadowSize = compact ? 1024 : 2048;
    const shadowFrustum = compact ? 8.5 : 11;
    this.skylight.shadow.mapSize.set(shadowSize, shadowSize);
    this.skylight.shadow.camera.near = 1;
    this.skylight.shadow.camera.far = 48;
    this.skylight.shadow.camera.left = -shadowFrustum;
    this.skylight.shadow.camera.right = shadowFrustum;
    this.skylight.shadow.camera.top = shadowFrustum;
    this.skylight.shadow.camera.bottom = -shadowFrustum;
    this.skylight.shadow.bias = -0.0003;
    this.skylight.shadow.normalBias = 0.018;
    this.skylight.shadow.radius = compact ? 1.6 : 1.8;
    this.skylight.target.position.set(0, -0.35, -6.0);
    this.scene.add(this.skylight);
    this.scene.add(this.skylight.target);

    this.rimLight = new THREE.DirectionalLight(
      initialLighting.rimColor.getHex(),
      initialLighting.rimIntensity
    );
    this.rimLight.position.set(0, 4, -18);
    this.scene.add(this.rimLight);

    this.textures = createArchitecturalTextures();
    this.env = buildMuseumEnvironment(this.scene, pavilions, this.textures, initialPalette, compact);
    const initialAccentHex = getAccentHex(undefined, initialTheme);
    this.env.cobaltMat.color.set(initialAccentHex);

    pavilions.forEach((pav, idx) => {
      const bay = this.env.bays[idx];
      const runtime = createPavilionRuntime(
        pav.id,
        initialAccentHex,
        this.textures,
        options.avatarUrl
      );
      const anchor = new THREE.Group();
      anchor.add(runtime.group);
      bay.exhibitMount.add(anchor);
      this.pavilionAnchors.push(anchor);
      this.pavilionRuntimes.push(runtime);
      this.userSpinY.push(0);
      this.userSpinX.push(0);
      this.bayAnchorStates.push({
        anchorX: 0,
        anchorY: 0,
        targetX: 0,
        targetY: 0,
        scale: 1,
        opacity: 0,
        prevDepth: 0,
        initialized: false,
      });
    });

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    if (maxAniso > 1) {
      const applyAniso = (tex: THREE.Texture | null | undefined) => {
        if (!tex || tex.anisotropy >= maxAniso) return;
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
      };
      this.scene.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((mat) => {
          if (!mat) return;
          if ('map' in mat) applyAniso(mat.map);
          if ('normalMap' in mat) applyAniso(mat.normalMap);
          if ('bumpMap' in mat) applyAniso(mat.bumpMap);
          if ('roughnessMap' in mat) applyAniso(mat.roughnessMap);
        });
      });
      this.env.bays.forEach((bay) => {
        applyAniso(bay.lightTex);
        applyAniso(bay.darkTex);
      });
    }

    // Selective post-processing bloom with MSAA render target (desktop only for mobile smoothness)
    if (!compact) {
      try {
        const rt = new THREE.WebGLRenderTarget(
          Math.max(1, Math.floor(window.innerWidth * dpr)),
          Math.max(1, Math.floor(window.innerHeight * dpr)),
          { samples: 4, type: THREE.HalfFloatType }
        );
        this.composer = new EffectComposer(this.renderer, rt);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloomPass = new UnrealBloomPass(
          new THREE.Vector2(window.innerWidth, window.innerHeight),
          initialLighting.bloomStrength,
          0.35,
          initialLighting.bloomThreshold
        );
        this.composer.addPass(this.bloomPass);
        this.composer.addPass(new OutputPass());
      } catch {
        this.composer = null;
        this.bloomPass = null;
      }
    }

    this.env.setPlaqueTheme(this.isDarkPlaque);
    this.env.dustMat.uniforms.uPixelRatio.value = this.renderer.getPixelRatio();
    this.env.updateCorridor(this.smoothPhase, 0);
    this.lerpLighting(1, true);

    this.fpsGuard = new FpsGuard(() => {
      if (!this.disposed) {
        this.dispose();
        this.options.onDegradeTo2D();
      }
    });

    this.stopThemeListener = onThemeChange((theme: ThemeMode) => {
      this.currentTheme = theme;
    });

    this.stopAccentListener = onAccentChange(({ hex }) => {
      this.env.cobaltMat.color.set(hex);
      this.pavilionRuntimes.forEach((rt) => rt.setAccentColor?.(hex));
    });

    this.bindEvents();
    this.emitState();
    this.animate();
  }

  public setSunHour(hour: number): void {
    this.sunHour = Math.max(0, Math.min(24, hour));
  }

  private syncActiveIndex(): void {
    const total = Math.max(1, this.env.bays.length);
    const phase = this.autoTourEnabled ? this.smoothPhase : this.targetPhase;
    const leadOffset = this.autoTourEnabled ? 0.65 : 0.5;
    const rawSlot = Math.floor(phase + leadOffset);
    const nextIdx = ((rawSlot % total) + total) % total;
    if (nextIdx !== this.activeIndex) {
      this.activeIndex = nextIdx;
      this.emitState();
    }
  }

  private stopAutoTourFromInteraction(): void {
    if (!this.autoTourEnabled) return;
    this.autoTourEnabled = false;
    this.targetPhase = Math.round(this.smoothPhase);
    this.syncActiveIndex();
    this.options.onAutoTourStop?.();
  }

  public setAutoTour(enabled: boolean): void {
    this.autoTourEnabled = enabled;
    if (!enabled) {
      this.targetPhase = Math.round(this.smoothPhase);
      this.syncActiveIndex();
    }
  }

  public setActiveIndex(index: number): void {
    this.stopAutoTourFromInteraction();
    const total = Math.max(1, this.env.bays.length);
    const clamped = Math.max(0, Math.min(total - 1, index));
    const basePhase = Math.round(this.targetPhase);
    const curMod = ((basePhase % total) + total) % total;
    let delta = clamped - curMod;
    if (delta <= -total * 0.5) delta += total;
    if (delta > total * 0.5) delta -= total;
    this.targetPhase = basePhase + delta;
    this.syncActiveIndex();
  }

  public nextExhibit(): void {
    if (this.env.bays.length === 0) return;
    this.stopAutoTourFromInteraction();
    this.targetPhase = Math.round(this.targetPhase) + 1;
    this.syncActiveIndex();
  }

  public prevExhibit(): void {
    if (this.env.bays.length === 0) return;
    this.stopAutoTourFromInteraction();
    this.targetPhase = Math.round(this.targetPhase) - 1;
    this.syncActiveIndex();
  }

  public focusExhibit(index?: number): void {
    this.stopAutoTourFromInteraction();
    if (typeof index === 'number') {
      this.setActiveIndex(index);
    }
    this.mode = 'focus';
    this.emitState();
    this.options.onInspect(this.activeIndex);
  }

  public exitFocus(): void {
    if (this.mode === 'walk') return;
    this.mode = 'walk';
    this.emitState();
  }

  public setOverlaysBlocked(blocked: boolean): void {
    this.overlaysBlocked = blocked;
  }

  public triggerPortalDive(): Promise<void> {
    this.diveMode = true;
    this.targetPhase += 0.75;
    return new Promise((resolve) => {
      window.setTimeout(resolve, 260);
    });
  }

  public resetPortalState(): void {
    this.diveMode = false;
    this.mode = 'walk';
    this.focusFactor = 0;
    this.overlaysBlocked = false;
    this.targetPhase = Math.round(this.targetPhase);
    this.smoothPhase = this.targetPhase;
    this.bayAnchorStates.forEach((s) => {
      s.initialized = false;
    });
    this.syncActiveIndex();
    const compact = this.isCompactViewport();
    if (compact) {
      this.camPos.set(0, -0.32, 6.55);
      this.lookAtPos.set(0, -0.46, -22);
    } else {
      this.camPos.set(0, -0.22, 5.55);
      this.lookAtPos.set(0, -0.24, -22);
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.lookAtPos);
    this.env.updateCorridor(this.smoothPhase, this.elapsed);
    this.emitState();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    this.options.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.options.canvas.addEventListener('click', this.onClick);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private onVisibilityChange = (): void => {
    if (this.disposed) return;
    if (document.hidden) {
      this.isPageHidden = true;
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    } else {
      this.isPageHidden = false;
      this.lastTime = performance.now();
      if (!this.rafId) {
        this.animate();
      }
    }
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const compact = this.isCompactViewport();
    this.camera.fov = compact ? 50 : 46;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.applyPixelRatio(width, height);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.target !== this.options.canvas || this.overlaysBlocked || e.button !== 0) return;
    this.isDragging = true;
    this.dragMoved = false;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    this.options.canvas.style.cursor = 'grabbing';
  };

  private onPointerMove = (e: PointerEvent): void => {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    this.pointerX = (e.clientX / width) * 2 - 1;
    this.pointerY = (e.clientY / height) * 2 - 1;
    this.pointerNDC.set(this.pointerX, -this.pointerY);

    if (this.isDragging) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      if (Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) > 5) {
        this.dragMoved = true;
        this.stopAutoTourFromInteraction();
        if (!this.hasTriggeredDragHint) {
          this.hasTriggeredDragHint = true;
          this.options.onDragInteract?.();
        }
      }
      this.spinVelY = dx * 0.011;
      this.spinVelX = dy * 0.008;
      this.userSpinY[this.activeIndex] += this.spinVelY;
      this.userSpinX[this.activeIndex] = THREE.MathUtils.clamp(
        this.userSpinX[this.activeIndex] + this.spinVelX,
        -0.45,
        0.45
      );
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      return;
    }

    if (this.mode === 'focus' || this.overlaysBlocked) {
      this.options.canvas.style.cursor = 'default';
      return;
    }

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.env.bays.map((b) => b.hitMesh),
      false
    );

    const nextHover = hits.length > 0 ? (hits[0].object.userData.exhibitIndex as number) : null;
    if (nextHover !== this.hoveredIndex) {
      this.hoveredIndex = nextHover;
      this.options.canvas.style.cursor = nextHover !== null ? 'pointer' : 'grab';
      this.emitState();
    }
  };

  private onPointerUp = (): void => {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.options.canvas.style.cursor = this.hoveredIndex !== null ? 'pointer' : 'grab';
  };

  private onClick = (e: MouseEvent): void => {
    if (e.target !== this.options.canvas) return;
    if (this.dragMoved) {
      this.dragMoved = false;
      return;
    }
    if (this.mode === 'focus' || this.overlaysBlocked) return;
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    this.pointerNDC.set((e.clientX / width) * 2 - 1, -(e.clientY / height) * 2 + 1);

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.env.bays.map((b) => b.hitMesh),
      false
    );

    if (hits.length === 0) return;
    const clickedIdx = hits[0].object.userData.exhibitIndex as number;
    if (clickedIdx === this.activeIndex) {
      this.focusExhibit(clickedIdx);
    } else {
      this.setActiveIndex(clickedIdx);
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.mode === 'focus' || this.overlaysBlocked) return;
    const now = performance.now();
    if (now - this.lastWheelSwitch < 320) return;

    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    this.wheelAccumulator += delta;

    if (Math.abs(this.wheelAccumulator) > 42) {
      if (this.wheelAccumulator > 0) this.nextExhibit();
      else this.prevExhibit();
      this.wheelAccumulator = 0;
      this.lastWheelSwitch = now;
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }
    if (this.overlaysBlocked && e.key !== 'Escape') return;

    if (e.key === 'Escape' && this.mode === 'focus') {
      this.exitFocus();
      return;
    }

    if (this.mode === 'focus') return;

    if (e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'd' || e.key.toLowerCase() === 'w') {
      e.preventDefault();
      this.nextExhibit();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key.toLowerCase() === 'a' || e.key.toLowerCase() === 's') {
      e.preventDefault();
      this.prevExhibit();
    } else if (e.key === 'Enter') {
      this.focusExhibit(this.activeIndex);
    }
  };

  private lerpLighting(delta: number, immediate = false): void {
    const t = immediate ? 1 : 1 - Math.exp(-5.0 * delta);
    const l = computeMuseumLighting(this.sunHour, this.currentTheme);

    const nextDarkPlaque = this.currentTheme === 'blueprint-dark';
    if (nextDarkPlaque !== this.isDarkPlaque) {
      this.isDarkPlaque = nextDarkPlaque;
      this.env.setPlaqueTheme(nextDarkPlaque);
    }

    this.targetSunPos.set(l.sunPosOffset[0], l.sunPosOffset[1], -6.0 + l.sunPosOffset[2]);
    this.skylight.position.lerp(this.targetSunPos, t);
    this.skylight.target.position.set(0, -0.35, -6.0);
    this.skylight.target.updateMatrixWorld();

    this.env.setShaftTilt(l.shaftTilt);

    (this.scene.background as THREE.Color).lerp(l.backgroundColor, t);
    this.fog.color.lerp(l.fogColor, t);
    this.fog.density += (l.fogDensity - this.fog.density) * t;
    this.scene.environmentIntensity += (l.envIntensity - this.scene.environmentIntensity) * t;
    this.renderer.toneMappingExposure += (l.exposure - this.renderer.toneMappingExposure) * t;

    if (this.bloomPass) {
      this.bloomPass.strength += (l.bloomStrength - this.bloomPass.strength) * t;
      this.bloomPass.threshold += (l.bloomThreshold - this.bloomPass.threshold) * t;
    }

    this.env.floorMat.color.lerp(l.floorColor, t);
    this.env.wallMat.color.lerp(l.wallColor, t);
    this.env.columnMat.color.lerp(l.columnColor, t);
    this.env.pedestalMat.color.lerp(l.pedestalColor, t);
    this.env.metalMat.color.lerp(l.metalColor, t);
    this.env.baseboardMat.color.lerp(l.baseboardColor, t);

    this.env.ledMat.color.lerp(l.ledColor, t);
    this.env.ledMat.emissive.lerp(l.ledEmissiveColor, t);
    this.env.ledMat.emissiveIntensity +=
      (l.ledEmissiveIntensity - this.env.ledMat.emissiveIntensity) * t;

    (this.env.shaftMat.uniforms.uColor.value as THREE.Color).lerp(l.shaftColor, t);
    this.env.shaftMat.uniforms.uOpacity.value +=
      (l.shaftOpacity - this.env.shaftMat.uniforms.uOpacity.value) * t;

    (this.env.dustMat.uniforms.uColorHalo.value as THREE.Color).lerp(l.dustColor, t);
    (this.env.dustMat.uniforms.uColorCore.value as THREE.Color).lerpColors(
      DUST_CORE_DAY,
      DUST_CORE_NIGHT,
      l.nightBlend
    );
    this.env.dustMat.uniforms.uOpacity.value +=
      (l.dustOpacity - this.env.dustMat.uniforms.uOpacity.value) * t;
    this.env.dustMat.uniforms.uFogDensity.value = this.fog.density;
    (this.env.dustMat.uniforms.uFogColor.value as THREE.Color).copy(this.fog.color);
    this.env.dustMat.uniforms.uNightBlend.value +=
      (l.nightBlend - this.env.dustMat.uniforms.uNightBlend.value) * t;

    this.hemiLight.color.lerp(l.hemiSkyColor, t);
    this.hemiLight.groundColor.lerp(l.hemiGroundColor, t);
    this.hemiLight.intensity += (l.hemiIntensity - this.hemiLight.intensity) * t;

    this.skylight.color.lerp(l.skylightColor, t);
    this.skylight.intensity += (l.skylightIntensity - this.skylight.intensity) * t;

    this.rimLight.color.lerp(l.rimColor, t);
    this.rimLight.intensity += (l.rimIntensity - this.rimLight.intensity) * t;

    this.env.corridorDepthLights.forEach((light, idx) => {
      const scale = idx === 0 ? 1.0 : 0.85;
      light.color.lerp(l.pictureLampColor, t);
      light.intensity += (l.corridorBounceIntensity * scale - light.intensity) * t;
    });

    this.env.bays.forEach((bay, idx) => {
      const boost = idx === this.activeIndex || idx === this.hoveredIndex ? 1.25 : 0.85;
      if (bay.spotLight) {
        const targetSpot = l.spotIntensity * boost;
        bay.spotLight.color.lerp(l.spotColor, t);
        bay.spotLight.intensity += (targetSpot - bay.spotLight.intensity) * t;
      }

      if (bay.pictureLight) {
        const lampBoost = idx === this.activeIndex || idx === this.hoveredIndex ? 1.15 : 0.9;
        bay.pictureLight.color.lerp(l.pictureLampColor, t);
        bay.pictureLight.intensity +=
          (l.pictureLampIntensity * lampBoost - bay.pictureLight.intensity) * t;
      }
    });

    if (this.env.sharedSpotLight || this.env.sharedPictureLight) {
      const activeBay = this.env.bays[this.activeIndex];
      if (activeBay) {
        activeBay.bayGroup.updateMatrixWorld(true);
        const s = activeBay.side;
        if (this.env.sharedSpotLight) {
          this.env.sharedSpotLight.color.lerp(l.spotColor, t);
          this.env.sharedSpotLight.intensity +=
            (l.spotIntensity * 1.2 - this.env.sharedSpotLight.intensity) * t;
          this.tempViewPos.set(-s * 1.6, 2.55, 1.85).applyMatrix4(activeBay.bayGroup.matrixWorld);
          this.env.sharedSpotLight.position.copy(this.tempViewPos);
          this.tempViewPos.set(s * 2.15, -0.35, 0.08).applyMatrix4(activeBay.bayGroup.matrixWorld);
          this.env.sharedSpotLight.target.position.copy(this.tempViewPos);
          this.env.sharedSpotLight.target.updateMatrixWorld();
        }
        if (this.env.sharedPictureLight) {
          this.env.sharedPictureLight.color.lerp(l.pictureLampColor, t);
          this.env.sharedPictureLight.intensity +=
            (l.pictureLampIntensity * 1.15 - this.env.sharedPictureLight.intensity) * t;
          this.tempViewPos.set(s * 2.55, 1.28, 0.05).applyMatrix4(activeBay.bayGroup.matrixWorld);
          this.env.sharedPictureLight.position.copy(this.tempViewPos);
        }
      }
    }
  }

  private emitState(): void {
    this.options.onStateChange({
      activeIndex: this.activeIndex,
      mode: this.mode,
      hoveredIndex: this.hoveredIndex,
    });
  }

  private updateAnchorProjection(delta: number): void {
    if (!this.options.onAnchorFrame) return;

    this.camera.updateMatrixWorld();

    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 800;
    const hudVisible =
      !this.isCompactViewport() &&
      this.mode === 'walk' &&
      !this.diveMode &&
      !this.overlaysBlocked;

    const farStart = this.autoTourEnabled ? 20.4 : 17.3;
    const farFull = this.autoTourEnabled ? 10.6 : 9.6;
    const nearStart = 4.9;
    const nearEnd = 2.05;
    const k = 1 - Math.exp(-14 * delta);

    const frames: AnchorFrameData[] = [];

    for (let i = 0; i < this.env.bays.length; i++) {
      const bay = this.env.bays[i];
      const st = this.bayAnchorStates[i];
      if (!bay || !st) continue;

      bay.bayGroup.updateMatrixWorld(true);
      bay.exhibitMount.getWorldPosition(this.targetWorld);
      this.targetWorld.x += bay.side < 0 ? 0.34 : -0.34;
      this.targetWorld.y += 0.12;
      this.targetProjected.copy(this.targetWorld).project(this.camera);

      const depth = -this.tempViewPos
        .copy(this.targetWorld)
        .applyMatrix4(this.camera.matrixWorldInverse).z;

      const rawScale = THREE.MathUtils.clamp(
        Math.pow(5.6 / Math.max(2.0, depth), 0.62),
        0.42,
        1.25
      );
      const farFade = 1 - THREE.MathUtils.smoothstep(depth, farFull, farStart);
      const nearFade = THREE.MathUtils.smoothstep(depth, nearEnd, nearStart);
      const rawOpacity = depth <= 1.7 ? 0 : farFade * nearFade;

      const isLeftExhibit = bay.side < 0;
      this.tempAnchorWorld.set(
        THREE.MathUtils.clamp(this.targetWorld.x - bay.side * 3.35, -2.35, 2.35),
        this.targetWorld.y + 0.12,
        this.targetWorld.z
      );
      this.tempAnchorProjected.copy(this.tempAnchorWorld).project(this.camera);

      const rawTargetX = (this.targetProjected.x * 0.5 + 0.5) * width;
      const rawTargetY = (-this.targetProjected.y * 0.5 + 0.5) * height;
      const projAnchorX = (this.tempAnchorProjected.x * 0.5 + 0.5) * width;
      const projAnchorY = (-this.tempAnchorProjected.y * 0.5 + 0.5) * height;

      const cardBaseW = 360;
      const cardBaseH = 340;
      const scaledW = cardBaseW * rawScale;
      const scaledH = cardBaseH * rawScale;

      const minX = isLeftExhibit ? Math.max(width * 0.44, rawTargetX + 96) : 20;
      const maxX = isLeftExhibit
        ? Math.max(minX, width - scaledW - 84)
        : Math.max(20, Math.min(width * 0.52 - scaledW, rawTargetX - scaledW - 96));
      const rawAnchorX = THREE.MathUtils.clamp(projAnchorX - scaledW * 0.5, minX, maxX);

      const minY = isLeftExhibit ? 88 : 168;
      const maxY = Math.max(minY, height - scaledH - 86);
      const rawAnchorY = THREE.MathUtils.clamp(projAnchorY - scaledH * 0.42, minY, maxY);

      if (!st.initialized || Math.abs(depth - st.prevDepth) > 8.0) {
        st.anchorX = rawAnchorX;
        st.anchorY = rawAnchorY;
        st.targetX = rawTargetX;
        st.targetY = rawTargetY;
        st.scale = rawScale;
        st.opacity = rawOpacity;
        st.initialized = true;
      } else {
        st.anchorX += (rawAnchorX - st.anchorX) * k;
        st.anchorY += (rawAnchorY - st.anchorY) * k;
        st.targetX += (rawTargetX - st.targetX) * k;
        st.targetY += (rawTargetY - st.targetY) * k;
        st.scale += (rawScale - st.scale) * k;
        st.opacity += (rawOpacity - st.opacity) * k;
      }
      st.prevDepth = depth;

      frames.push({
        index: i,
        anchorX: st.anchorX,
        anchorY: st.anchorY,
        targetX: st.targetX,
        targetY: st.targetY,
        scale: st.scale,
        opacity: st.opacity,
        attachSide: isLeftExhibit ? 'left' : 'right',
        visible: hudVisible && st.opacity > 0.008,
      });
    }

    this.options.onAnchorFrame(frames);
  }

  private animate = (): void => {
    if (this.disposed || this.isPageHidden) return;
    this.rafId = requestAnimationFrame(this.animate);

    const now = performance.now();
    const delta = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += delta;

    this.fpsGuard.tick(delta);
    this.lerpLighting(delta);

    const compact = this.isCompactViewport();
    if (compact && this.elapsed > 3.0 && this.maxMobileDpr > 1.65 && delta < 0.25) {
      this.adaptiveDprElapsed += delta;
      this.adaptiveDprFrames += 1;
      if (this.adaptiveDprElapsed >= 2.4) {
        const fps = this.adaptiveDprFrames / this.adaptiveDprElapsed;
        this.adaptiveDprElapsed = 0;
        this.adaptiveDprFrames = 0;
        if (fps < 28) {
          this.maxMobileDpr = this.maxMobileDpr > 2.05 ? 2.0 : 1.65;
          this.applyPixelRatio(window.innerWidth, window.innerHeight);
        }
      }
    }

    const isAutoCruising =
      this.autoTourEnabled &&
      this.mode === 'walk' &&
      !this.diveMode &&
      !this.overlaysBlocked &&
      !this.isDragging &&
      this.env.bays.length > 0;

    if (isAutoCruising) {
      this.targetPhase += delta * 0.16;
    }

    // Glide seamlessly along infinite twisted corridor phase
    const phaseDamp = 1 - Math.exp(-(this.diveMode ? 8.5 : 5.2) * delta);
    this.smoothPhase += (this.targetPhase - this.smoothPhase) * phaseDamp;
    if (this.autoTourEnabled) {
      this.syncActiveIndex();
    }
    this.env.updateCorridor(this.smoothPhase, this.elapsed);

    if (this.options.onTelemetryFrame) {
      this.telemetryTimer += delta;
      if (this.telemetryTimer >= 0.15) {
        this.telemetryTimer = 0;
        this.options.onTelemetryFrame({
          activeIndex: this.activeIndex,
          cameraX: this.smoothPhase * CORRIDOR_BAY_SPAN_Z,
          sunHour: this.sunHour,
        });
      }
    }

    // 360° drag inertia decay
    if (!this.isDragging) {
      const inertiaDecay = Math.exp(-5.5 * delta);
      this.spinVelY *= inertiaDecay;
      this.spinVelX *= inertiaDecay;
      this.userSpinY[this.activeIndex] += this.spinVelY;
      this.userSpinX[this.activeIndex] = THREE.MathUtils.clamp(
        this.userSpinX[this.activeIndex] + this.spinVelX,
        -0.45,
        0.45
      );
    }

    const targetFocus = this.mode === 'focus' ? 1 : 0;
    this.focusFactor += (targetFocus - this.focusFactor) * (1 - Math.exp(-5.5 * delta));

    const targetBiasFactor = this.autoTourEnabled ? 0 : 1;
    this.manualBiasFactor += (targetBiasFactor - this.manualBiasFactor) * (1 - Math.exp(-4.5 * delta));

    const bay = this.env.bays[this.activeIndex];
    const side = bay ? bay.side : -1;
    const aspect = this.camera.aspect || 1.6;
    const narrowFactor = THREE.MathUtils.clamp((1.6 - aspect) / 1.0, 0, 1);
    const camDamp = 1 - Math.exp(-(this.diveMode ? 10 : 5.5) * delta);

    const manualCamBiasX = side * THREE.MathUtils.lerp(0.28, 1.18, narrowFactor) * this.manualBiasFactor;
    const manualLookBiasX = side * THREE.MathUtils.lerp(0.95, 3.55, narrowFactor) * this.manualBiasFactor;

    const walkX = (compact ? this.pointerX * 0.12 : this.pointerX * 0.26) + manualCamBiasX;
    const walkY = compact ? -0.32 - this.pointerY * 0.06 : -0.22 - this.pointerY * 0.14;
    const walkZ = compact ? THREE.MathUtils.lerp(5.95, 6.55, narrowFactor) : 5.55;

    const focusX = compact ? side * 1.15 : side * 0.55;
    const focusY = -0.18;
    const focusZ = compact ? 3.55 : 3.25;

    let goalX = THREE.MathUtils.lerp(walkX, focusX, this.focusFactor);
    let goalY = THREE.MathUtils.lerp(walkY, focusY, this.focusFactor);
    let goalZ = THREE.MathUtils.lerp(walkZ, focusZ, this.focusFactor);

    const walkLookX = (compact ? 0 : this.pointerX * 0.14) + manualLookBiasX;
    let goalLookX = THREE.MathUtils.lerp(
      walkLookX,
      compact ? side * 1.9 : side * 1.25,
      this.focusFactor
    );
    let goalLookY = THREE.MathUtils.lerp(compact ? -0.46 : -0.24, -0.28, this.focusFactor);
    let goalLookZ = THREE.MathUtils.lerp(-22, 0.05, this.focusFactor);

    if (this.diveMode) {
      goalX = 0;
      goalY = -0.22;
      goalZ = -3.6;
      goalLookX = 0;
      goalLookY = -0.24;
      goalLookZ = -28;
    }

    this.camPos.x += (goalX - this.camPos.x) * camDamp;
    this.camPos.y += (goalY - this.camPos.y) * camDamp;
    this.camPos.z += (goalZ - this.camPos.z) * camDamp;
    this.camera.position.copy(this.camPos);

    this.lookAtPos.x += (goalLookX - this.lookAtPos.x) * camDamp;
    this.lookAtPos.y += (goalLookY - this.lookAtPos.y) * camDamp;
    this.lookAtPos.z += (goalLookZ - this.lookAtPos.z) * camDamp;
    this.camera.lookAt(this.lookAtPos);

    // Subtle transit lean while corridor twists past, returning cleanly to level
    const transitDelta = this.targetPhase - this.smoothPhase;
    const subtleRoll = THREE.MathUtils.clamp(transitDelta * 0.032, -0.038, 0.038);
    if (Math.abs(subtleRoll) > 0.0002) {
      this.camera.rotateZ(subtleRoll);
    }

    this.pavilionRuntimes.forEach((runtime, idx) => {
      const localFocus = idx === this.activeIndex ? this.focusFactor : 0;
      const pX = idx === this.activeIndex ? this.pointerX : 0;
      const pY = idx === this.activeIndex ? this.pointerY : 0;
      runtime.update(this.elapsed, delta, localFocus, pX, pY);

      const anchor = this.pavilionAnchors[idx];
      if (anchor) {
        anchor.rotation.y = this.userSpinY[idx];
        anchor.rotation.x = this.userSpinX[idx];
      }
    });

    this.updateAnchorProjection(delta);

    if (compact) {
      this.shadowThrottleTick = (this.shadowThrottleTick + 1) % 4;
      const lightingDirty =
        this.sunHour !== this.lastShadowSunHour || this.currentTheme !== this.lastShadowTheme;
      if (
        !this.hasRenderedFirstFrame ||
        lightingDirty ||
        this.autoTourEnabled ||
        Math.abs(transitDelta) > 0.002 ||
        this.isDragging ||
        Math.abs(this.spinVelY) > 0.0005 ||
        Math.abs(this.spinVelX) > 0.0005 ||
        Math.abs(targetFocus - this.focusFactor) > 0.002 ||
        this.shadowThrottleTick === 0
      ) {
        this.renderer.shadowMap.needsUpdate = true;
        this.lastShadowSunHour = this.sunHour;
        this.lastShadowTheme = this.currentTheme;
      }
    }

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (!this.hasRenderedFirstFrame) {
      this.hasRenderedFirstFrame = true;
      this.options.onFirstFrame?.();
    }
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.stopThemeListener();
    this.stopAccentListener();

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    this.options.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.options.canvas.removeEventListener('click', this.onClick);
    window.removeEventListener('wheel', this.onWheel);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });

    this.composer?.dispose();
    this.envMap.dispose();
    this.env.dispose();
    this.textures.dispose();
    this.renderer.dispose();
  }
}
