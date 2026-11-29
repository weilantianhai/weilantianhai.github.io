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
import { buildMuseumEnvironment } from './environment';
import { createPavilionRuntime } from './exhibits';
import { createArchitecturalTextures } from './textures';
import { MUSEUM_PALETTES } from './theme-palettes';
import type { ExhibitRuntime, MuseumOptions, MuseumThemePalette } from './types';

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

  private targetPalette: MuseumThemePalette;
  private activeIndex = 0;
  private mode: 'walk' | 'focus' = 'walk';
  private diveMode = false;
  private hoveredIndex: number | null = null;
  private focusFactor = 0;
  private overlaysBlocked = false;
  private sunHour = 10.5;
  private autoTourEnabled = false;
  private autoTourTimer = 0;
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
  private camPos = new THREE.Vector3(1.05, 2.42, 6.45);
  private lookAtPos = new THREE.Vector3(0.92, 1.66, 0);
  private anchorWorld = new THREE.Vector3();
  private targetWorld = new THREE.Vector3();
  private anchorProjected = new THREE.Vector3();
  private targetProjected = new THREE.Vector3();

  private smoothAnchorX = 0;
  private smoothAnchorY = 0;
  private smoothTargetX = 0;
  private smoothTargetY = 0;
  private hasInitialAnchor = false;

  private wheelAccumulator = 0;
  private lastWheelSwitch = 0;
  private rafId = 0;
  private disposed = false;
  private lastTime = performance.now();
  private elapsed = 0;

  private readonly stopThemeListener: () => void;
  private readonly stopAccentListener: () => void;

  constructor(private readonly options: MuseumOptions) {
    const { canvas, pavilions, initialTheme, initialSunHour } = options;
    this.targetPalette = MUSEUM_PALETTES[initialTheme];
    if (typeof initialSunHour === 'number') {
      this.sunHour = Math.max(8, Math.min(18, initialSunHour));
    }

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.targetPalette.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.targetPalette.backgroundHex);
    this.fog = new THREE.FogExp2(this.targetPalette.fogHex, this.targetPalette.fogDensity);
    this.scene.fog = this.fog;

    // Bake realistic studio IBL environment map
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envMap = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    pmrem.dispose();
    this.scene.environment = this.envMap;
    this.scene.environmentIntensity = this.targetPalette.envIntensity;

    this.camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 120);
    this.camera.position.copy(this.camPos);

    this.hemiLight = new THREE.HemisphereLight(
      this.targetPalette.hemiSkyHex,
      this.targetPalette.hemiGroundHex,
      this.targetPalette.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.skylight = new THREE.DirectionalLight(
      this.targetPalette.skylightColorHex,
      this.targetPalette.skylightIntensity
    );
    this.skylight.castShadow = true;
    this.skylight.shadow.mapSize.set(2048, 2048);
    this.skylight.shadow.camera.near = 1;
    this.skylight.shadow.camera.far = 36;
    this.skylight.shadow.camera.left = -8;
    this.skylight.shadow.camera.right = 8;
    this.skylight.shadow.camera.top = 8;
    this.skylight.shadow.camera.bottom = -8;
    this.skylight.shadow.bias = -0.0004;
    this.skylight.shadow.normalBias = 0.025;
    this.skylight.shadow.radius = 3.2;
    this.scene.add(this.skylight);
    this.scene.add(this.skylight.target);

    this.rimLight = new THREE.DirectionalLight(
      this.targetPalette.rimLightHex,
      this.targetPalette.rimIntensity
    );
    this.rimLight.position.set(10, 7, -8);
    this.scene.add(this.rimLight);

    this.textures = createArchitecturalTextures();
    this.env = buildMuseumEnvironment(this.scene, pavilions, this.textures, this.targetPalette);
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
      anchor.position.set(bay.x, bay.exhibitAnchorY, bay.z);
      anchor.add(runtime.group);
      this.scene.add(anchor);
      this.pavilionAnchors.push(anchor);
      this.pavilionRuntimes.push(runtime);
      this.userSpinY.push(0);
      this.userSpinX.push(0);
    });

    this.applySunHourToScene();

    // Selective post-processing bloom with MSAA render target
    try {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rt = new THREE.WebGLRenderTarget(
        Math.max(1, Math.floor(window.innerWidth * dpr)),
        Math.max(1, Math.floor(window.innerHeight * dpr)),
        { samples: 4, type: THREE.HalfFloatType }
      );
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        this.targetPalette.bloomStrength,
        0.35,
        this.targetPalette.bloomThreshold
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } catch {
      this.composer = null;
      this.bloomPass = null;
    }

    this.fpsGuard = new FpsGuard(() => {
      if (!this.disposed) {
        this.dispose();
        this.options.onDegradeTo2D();
      }
    });

    this.stopThemeListener = onThemeChange((theme: ThemeMode) => {
      this.targetPalette = MUSEUM_PALETTES[theme];
      this.env.setPlaqueTheme(theme === 'blueprint-dark');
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
    this.sunHour = Math.max(8, Math.min(18, hour));
    this.applySunHourToScene();
  }

  private applySunHourToScene(): void {
    const bay = this.env.bays[this.activeIndex];
    const cx = bay ? bay.x : 0;
    const cz = bay ? bay.z : 0;

    // Normalize 08:00..18:00 to -1..1
    const norm = (this.sunHour - 13) / 5;
    const sunOffsetX = norm * 10.5;
    const sunHeight = 14.5 - Math.abs(norm) * 3.8;
    const sunOffsetZ = 5.5 + (1 - Math.abs(norm)) * 2.5;

    this.skylight.position.set(cx + sunOffsetX, sunHeight, cz + sunOffsetZ);
    this.skylight.target.position.set(cx, 1.3, cz);
    this.skylight.target.updateMatrixWorld();

    // Synchronize volumetric light shaft tilt
    this.env.setShaftTilt(-norm * 0.42);
  }

  private moveToExhibit(index: number): void {
    const max = Math.max(0, this.env.bays.length - 1);
    const clamped = Math.max(0, Math.min(max, index));
    if (clamped === this.activeIndex) return;
    this.activeIndex = clamped;
    this.applySunHourToScene();
    this.emitState();
  }

  private stopAutoTourFromInteraction(): void {
    if (!this.autoTourEnabled) return;
    this.autoTourEnabled = false;
    this.autoTourTimer = 0;
    this.options.onAutoTourStop?.();
  }

  public setAutoTour(enabled: boolean): void {
    this.autoTourEnabled = enabled;
    this.autoTourTimer = 0;
  }

  public setActiveIndex(index: number): void {
    this.stopAutoTourFromInteraction();
    this.moveToExhibit(index);
  }

  public nextExhibit(): void {
    const total = this.env.bays.length;
    if (total === 0) return;
    this.stopAutoTourFromInteraction();
    this.moveToExhibit((this.activeIndex + 1) % total);
  }

  public prevExhibit(): void {
    const total = this.env.bays.length;
    if (total === 0) return;
    this.stopAutoTourFromInteraction();
    this.moveToExhibit((this.activeIndex - 1 + total) % total);
  }

  public focusExhibit(index?: number): void {
    this.stopAutoTourFromInteraction();
    if (typeof index === 'number') {
      const max = Math.max(0, this.env.bays.length - 1);
      this.activeIndex = Math.max(0, Math.min(max, index));
      this.applySunHourToScene();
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
    return new Promise((resolve) => {
      window.setTimeout(resolve, 260);
    });
  }

  public resetPortalState(): void {
    this.diveMode = false;
    this.mode = 'walk';
    this.focusFactor = 0;
    this.overlaysBlocked = false;
    const bay = this.env.bays[this.activeIndex];
    if (bay) {
      this.camPos.set(bay.x + 1.05, 2.42, bay.z + 6.45);
      this.lookAtPos.set(bay.x + 0.92, 1.66, bay.z);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.lookAtPos);
    }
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
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.composer?.setSize(width, height);
    this.bloomPass?.resolution.set(width, height);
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
    if (now - this.lastWheelSwitch < 360) return;

    const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    this.wheelAccumulator += delta;

    if (Math.abs(this.wheelAccumulator) > 48) {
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

    if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
      e.preventDefault();
      this.nextExhibit();
    } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
      e.preventDefault();
      this.prevExhibit();
    } else if (e.key === 'Enter') {
      this.focusExhibit(this.activeIndex);
    }
  };

  private lerpPalette(delta: number): void {
    const t = 1 - Math.exp(-5.0 * delta);
    const p = this.targetPalette;

    (this.scene.background as THREE.Color).lerp(new THREE.Color(p.backgroundHex), t);
    this.fog.color.lerp(new THREE.Color(p.fogHex), t);
    this.fog.density += (p.fogDensity - this.fog.density) * t;
    this.scene.environmentIntensity += (p.envIntensity - this.scene.environmentIntensity) * t;
    this.renderer.toneMappingExposure += (p.exposure - this.renderer.toneMappingExposure) * t;

    if (this.bloomPass) {
      this.bloomPass.strength += (p.bloomStrength - this.bloomPass.strength) * t;
      this.bloomPass.threshold += (p.bloomThreshold - this.bloomPass.threshold) * t;
    }

    this.env.floorMat.color.lerp(new THREE.Color(p.floorHex), t);
    this.env.floorMat.opacity += (p.floorOpacity - this.env.floorMat.opacity) * t;
    this.env.wallMat.color.lerp(new THREE.Color(p.wallHex), t);
    this.env.columnMat.color.lerp(new THREE.Color(p.columnHex), t);
    this.env.pedestalMat.color.lerp(new THREE.Color(p.pedestalHex), t);
    this.env.metalMat.color.lerp(new THREE.Color(p.metalHex), t);
    this.env.baseboardMat.color.lerp(
      new THREE.Color(p.mode === 'blueprint-dark' ? '#2d3640' : '#bcb6ab'),
      t
    );
    this.env.ledMat.color.lerp(new THREE.Color(p.ledStripHex), t);
    this.env.ledMat.emissive.lerp(new THREE.Color(p.ledStripHex), t);

    (this.env.shaftMat.uniforms.uColor.value as THREE.Color).lerp(new THREE.Color(p.shaftHex), t);
    this.env.shaftMat.uniforms.uOpacity.value +=
      (p.shaftOpacity - this.env.shaftMat.uniforms.uOpacity.value) * t;

    this.env.dustMat.color.lerp(new THREE.Color(p.dustHex), t);
    this.env.dustMat.opacity += (p.dustOpacity - this.env.dustMat.opacity) * t;

    this.hemiLight.color.lerp(new THREE.Color(p.hemiSkyHex), t);
    this.hemiLight.groundColor.lerp(new THREE.Color(p.hemiGroundHex), t);
    this.hemiLight.intensity += (p.hemiIntensity - this.hemiLight.intensity) * t;

    this.skylight.color.lerp(new THREE.Color(p.skylightColorHex), t);
    this.skylight.intensity += (p.skylightIntensity - this.skylight.intensity) * t;

    this.rimLight.color.lerp(new THREE.Color(p.rimLightHex), t);
    this.rimLight.intensity += (p.rimIntensity - this.rimLight.intensity) * t;

    this.env.bays.forEach((bay, idx) => {
      const boost = idx === this.activeIndex || idx === this.hoveredIndex ? 1.25 : 0.88;
      const targetSpot = p.spotIntensity * boost;
      bay.spotLight.color.lerp(new THREE.Color(p.skylightColorHex), t);
      bay.spotLight.intensity += (targetSpot - bay.spotLight.intensity) * t;
    });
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
    const bay = this.env.bays[this.activeIndex];
    if (!bay) return;

    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 800;

    // Right edge of the 3D sculpture on open plinth
    this.targetWorld.set(bay.x + 0.72, 2.02, bay.z + 0.25);
    this.targetProjected.copy(this.targetWorld).project(this.camera);

    // Anchor where the frosted glass plaque sits snugly next to the model
    this.anchorWorld.set(bay.x + 1.15, 2.22, bay.z + 0.25);
    this.anchorProjected.copy(this.anchorWorld).project(this.camera);

    const rawTargetX = (this.targetProjected.x * 0.5 + 0.5) * width;
    const rawTargetY = (-this.targetProjected.y * 0.5 + 0.5) * height;

    const cardWidth = 360;
    const rawAnchorX = Math.max(
      rawTargetX + 42,
      Math.min(width - cardWidth - 28, rawTargetX + 54)
    );
    const rawAnchorY = Math.max(
      84,
      Math.min(height - 420, rawTargetY - 114)
    );

    if (!this.hasInitialAnchor) {
      this.smoothAnchorX = rawAnchorX;
      this.smoothAnchorY = rawAnchorY;
      this.smoothTargetX = rawTargetX;
      this.smoothTargetY = rawTargetY;
      this.hasInitialAnchor = true;
    } else {
      const k = 1 - Math.exp(-12 * delta);
      this.smoothAnchorX += (rawAnchorX - this.smoothAnchorX) * k;
      this.smoothAnchorY += (rawAnchorY - this.smoothAnchorY) * k;
      this.smoothTargetX += (rawTargetX - this.smoothTargetX) * k;
      this.smoothTargetY += (rawTargetY - this.smoothTargetY) * k;
    }

    this.options.onAnchorFrame({
      anchorX: this.smoothAnchorX,
      anchorY: this.smoothAnchorY,
      targetX: this.smoothTargetX,
      targetY: this.smoothTargetY,
      visible: this.mode === 'walk' && !this.diveMode && !this.overlaysBlocked,
    });
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const now = performance.now();
    const delta = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += delta;

    this.fpsGuard.tick(delta);
    this.lerpPalette(delta);
    this.env.update(this.elapsed);

    if (
      this.autoTourEnabled &&
      this.mode === 'walk' &&
      !this.diveMode &&
      !this.overlaysBlocked &&
      !this.isDragging &&
      this.env.bays.length > 0
    ) {
      this.autoTourTimer += delta;
      if (this.autoTourTimer >= 7.5) {
        this.autoTourTimer = 0;
        this.moveToExhibit((this.activeIndex + 1) % this.env.bays.length);
      }
    }

    if (this.options.onTelemetryFrame) {
      this.telemetryTimer += delta;
      if (this.telemetryTimer >= 0.15) {
        this.telemetryTimer = 0;
        this.options.onTelemetryFrame({
          activeIndex: this.activeIndex,
          cameraX: this.camPos.x,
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

    const bay = this.env.bays[this.activeIndex];
    if (bay) {
      const camDamp = 1 - Math.exp(-(this.diveMode ? 10 : 5.5) * delta);

      // Frame sculpture cleanly left-of-center (~36% viewport X) so frosted card sits snugly on its right
      const walkX = bay.x + 1.05 + this.pointerX * 0.22;
      const walkY = 2.42 - this.pointerY * 0.1;
      const walkZ = bay.z + 6.45;

      const focusX = bay.x - 1.35;
      const focusY = 2.08;
      const focusZ = bay.z + 3.85;

      let goalX = THREE.MathUtils.lerp(walkX, focusX, this.focusFactor);
      let goalY = THREE.MathUtils.lerp(walkY, focusY, this.focusFactor);
      let goalZ = THREE.MathUtils.lerp(walkZ, focusZ, this.focusFactor);

      let goalLookX = THREE.MathUtils.lerp(bay.x + 0.92, bay.x + 0.72, this.focusFactor);
      let goalLookY = THREE.MathUtils.lerp(1.66, 1.82, this.focusFactor);

      if (this.diveMode) {
        goalX = bay.x;
        goalY = 2.02;
        goalZ = bay.z + 1.35;
        goalLookX = bay.x;
        goalLookY = 2.02;
      }

      this.camPos.x += (goalX - this.camPos.x) * camDamp;
      this.camPos.y += (goalY - this.camPos.y) * camDamp;
      this.camPos.z += (goalZ - this.camPos.z) * camDamp;
      this.camera.position.copy(this.camPos);

      this.lookAtPos.x += (goalLookX - this.lookAtPos.x) * camDamp;
      this.lookAtPos.y += (goalLookY - this.lookAtPos.y) * camDamp;
      this.lookAtPos.z += (bay.z - this.lookAtPos.z) * camDamp;
      this.camera.lookAt(this.lookAtPos);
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

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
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
