import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import {
  createArtworkFrameTexture,
  createFloorPlaqueTexture,
  createWallArtworkTexture,
  type ArchitecturalTextures,
} from './textures';
import type { MuseumPavilionInput, MuseumThemePalette } from './types';

export const CORRIDOR_FRAME_STEP_Z = 1.55;
export const CORRIDOR_FRAMES_PER_BAY = 8;
export const CORRIDOR_BAY_SPAN_Z = CORRIDOR_FRAME_STEP_Z * CORRIDOR_FRAMES_PER_BAY; // 12.4m exact 90° cycle
export const CORRIDOR_STEP_ANGLE = Math.PI / 2 / CORRIDOR_FRAMES_PER_BAY; // 11.25° per frame
export const CORRIDOR_FRAME_COUNT = 84;

export interface PedestalBay {
  index: number;
  side: -1 | 1;
  bayGroup: THREE.Group;
  exhibitMount: THREE.Group;
  hitMesh: THREE.Mesh;
  spotLight: THREE.SpotLight | null;
  pictureLight: THREE.PointLight | null;
  plaqueMat: THREE.MeshStandardMaterial;
  lightTex: THREE.CanvasTexture;
  darkTex: THREE.CanvasTexture;
}

export interface MuseumEnvironment {
  floorMat: THREE.MeshPhysicalMaterial;
  reflector: Reflector | null;
  wallMat: THREE.MeshStandardMaterial;
  columnMat: THREE.MeshStandardMaterial;
  pedestalMat: THREE.MeshStandardMaterial;
  metalMat: THREE.MeshStandardMaterial;
  cobaltMat: THREE.MeshStandardMaterial;
  baseboardMat: THREE.MeshStandardMaterial;
  ledMat: THREE.MeshStandardMaterial;
  shaftMat: THREE.ShaderMaterial;
  dustMat: THREE.ShaderMaterial;
  shafts: THREE.Mesh[];
  bays: PedestalBay[];
  corridorDepthLights: THREE.PointLight[];
  sharedSpotLight: THREE.SpotLight | null;
  sharedPictureLight: THREE.PointLight | null;
  setPlaqueTheme: (isDark: boolean) => void;
  setShaftTilt: (tiltZ: number) => void;
  updateCorridor: (smoothPhase: number, elapsed: number) => void;
  dispose: () => void;
}

const SHAFT_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHAFT_FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    float horiz = exp(-pow((vUv.x - 0.5) * 3.0, 2.0));
    float topFade = smoothstep(1.0, 0.72, vUv.y);
    float bottomFade = smoothstep(0.0, 0.32, vUv.y);
    float shimmer = 0.93 + 0.07 * sin(vUv.x * 10.0 + uTime * 0.35) * cos(vUv.y * 5.0 - uTime * 0.2);
    float alpha = horiz * topFade * bottomFade * uOpacity * shimmer;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const DUST_VERTEX_SHADER = `
  attribute float aSize;
  attribute float aSeed;
  attribute float aSpeed;
  attribute float aTintMix;
  uniform float uTime;
  uniform float uTravelZ;
  uniform float uSpanZ;
  uniform float uPixelRatio;
  uniform float uFogDensity;
  varying float vAlpha;
  varying float vTwinkle;
  varying float vTintMix;
  varying float vFogFactor;

  void main() {
    float relZ = mod(position.z + uTravelZ, uSpanZ);
    float z = relZ - (uSpanZ - 7.5);
    float driftPhase = uTime * (0.28 + aSpeed * 0.24) + aSeed * 25.1327;
    float x = position.x + sin(driftPhase) * 0.22 + cos(driftPhase * 0.57 + aSeed * 9.0) * 0.1;
    float y = position.y + cos(driftPhase * 0.82 + 1.3) * 0.18 + sin(uTime * 0.22 + aSeed * 12.0) * 0.08;
    float zDrift = z + sin(driftPhase * 0.65) * 0.35;

    vec4 mvPos = modelViewMatrix * vec4(x, y, zDrift, 1.0);
    float depth = max(0.35, -mvPos.z);

    float nearFade = smoothstep(0.9, 2.8, depth);
    float fogFactor = exp(-pow(uFogDensity * depth * 1.38, 2.0));
    float farCutoff = 1.0 - smoothstep(14.0, 27.0, depth);
    vFogFactor = fogFactor;
    vAlpha = nearFade * pow(fogFactor, 1.45) * farCutoff;
    vTwinkle = 0.62 + 0.38 * sin(uTime * (0.95 + aSpeed * 0.65) + aSeed * 31.4159);
    vTintMix = aTintMix;

    gl_PointSize = clamp(aSize * uPixelRatio * 235.0 / depth, 0.8, 19.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const DUST_FRAGMENT_SHADER = `
  uniform vec3 uColorHalo;
  uniform vec3 uColorCore;
  uniform vec3 uFogColor;
  uniform float uOpacity;
  uniform float uNightBlend;
  varying float vAlpha;
  varying float vTwinkle;
  varying float vTintMix;
  varying float vFogFactor;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float halo = smoothstep(0.5, 0.1, d);
    float core = smoothstep(0.28, 0.0, d);
    float glint = smoothstep(0.56, 0.92, vTintMix);

    vec3 dayRim = mix(uColorHalo, vec3(0.78, 0.64, 0.44), glint * 0.72);
    vec3 dayInner = mix(uColorHalo * 1.25 + vec3(0.14), uColorCore, 0.35 + glint * 0.65);
    vec3 dayColor = mix(dayRim, dayInner, core * (0.55 + 0.42 * glint));

    vec3 nightColor = mix(uColorHalo, uColorCore, core * (0.55 + 0.38 * vTintMix));
    vec3 color = mix(dayColor, nightColor, clamp(uNightBlend, 0.0, 1.0));
    color = mix(uFogColor, color, clamp(vFogFactor * 1.15, 0.0, 1.0));

    float alpha = (halo * 0.66 + core * 0.56) * uOpacity * vAlpha * vTwinkle;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 0.88));
  }
`;

function createSquareRingGeometry(
  outerHalf: number,
  innerHalf: number,
  depth: number,
  bevelSize: number,
  uvScale = 0.24,
  bevelSegments = 2
): THREE.ExtrudeGeometry {
  const outer = new THREE.Shape();
  outer.moveTo(-outerHalf, -outerHalf);
  outer.lineTo(outerHalf, -outerHalf);
  outer.lineTo(outerHalf, outerHalf);
  outer.lineTo(-outerHalf, outerHalf);
  outer.closePath();

  const inner = new THREE.Path();
  inner.moveTo(-innerHalf, -innerHalf);
  inner.lineTo(-innerHalf, innerHalf);
  inner.lineTo(innerHalf, innerHalf);
  inner.lineTo(innerHalf, -innerHalf);
  inner.closePath();
  outer.holes.push(inner);

  const hasBevel = bevelSize > 0.001;
  const geom = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: hasBevel,
    bevelThickness: hasBevel ? bevelSize : 0,
    bevelSize: hasBevel ? bevelSize : 0,
    bevelSegments: hasBevel ? bevelSegments : 0,
    curveSegments: 1,
  });
  geom.translate(0, 0, -depth * 0.5);

  const uv = geom.getAttribute('uv');
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * uvScale, uv.getY(i) * uvScale);
    }
    uv.needsUpdate = true;
  }
  geom.computeVertexNormals();
  return geom;
}

export function buildMuseumEnvironment(
  scene: THREE.Scene,
  pavilions: MuseumPavilionInput[],
  textures: ArchitecturalTextures,
  palette: MuseumThemePalette,
  compact = false
): MuseumEnvironment {
  // Architectural surface materials
  const floorMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(palette.floorHex),
    map: textures.terrazzoColorMap,
    normalMap: textures.terrazzoNormalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    roughnessMap: textures.terrazzoRoughnessMap,
    roughness: 0.34,
    metalness: 0.02,
    clearcoat: 0.36,
    clearcoatRoughness: 0.26,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.wallHex),
    map: textures.concreteColorMap,
    bumpMap: textures.concreteBumpMap,
    bumpScale: 0.009,
    roughness: 0.88,
    metalness: 0.02,
  });

  const columnMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.columnHex),
    bumpMap: textures.concreteBumpMap,
    bumpScale: 0.01,
    roughness: 0.84,
    metalness: 0.02,
  });

  const pedestalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.pedestalHex),
    bumpMap: textures.concreteBumpMap,
    bumpScale: 0.006,
    roughness: 0.76,
    metalness: 0.04,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.metalHex),
    bumpMap: textures.brushedMetalBumpMap,
    bumpScale: 0.004,
    roughnessMap: textures.brushedMetalRoughnessMap,
    roughness: 0.3,
    metalness: 0.85,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b4046'),
    roughness: 0.54,
    metalness: 0.28,
  });

  const baseboardMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.mode === 'blueprint-dark' ? '#2d3640' : '#bcb6ab'),
    roughness: 0.72,
    metalness: 0.08,
  });

  const oakMat = new THREE.MeshStandardMaterial({
    map: textures.woodGrainMap,
    roughness: 0.55,
    metalness: 0.04,
  });

  const cobaltMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.cobaltHex),
    roughness: 0.34,
    metalness: 0.35,
  });

  const ledMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.ledStripHex),
    emissive: new THREE.Color('#ffd292'),
    emissiveIntensity: 0.9,
    roughness: 0.22,
  });

  const aoMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
  });

  // 1. Endless Twisting Square Portal Corridor
  const frameCount = compact ? 58 : CORRIDOR_FRAME_COUNT;
  const bevelSegs = compact ? 1 : 2;
  const portalGeom = createSquareRingGeometry(4.25, 3.15, 0.72, 0.045, 0.22, bevelSegs);
  const trimGeom = createSquareRingGeometry(3.2, 3.145, 0.06, 0, 0.25, 0);
  const coveGeom = createSquareRingGeometry(3.15, 3.1, 0.045, 0, 0.25, 0);

  const portalInstanced = new THREE.InstancedMesh(portalGeom, wallMat, frameCount);
  portalInstanced.castShadow = true;
  portalInstanced.receiveShadow = true;
  portalInstanced.frustumCulled = false;
  portalInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(portalInstanced);

  const trimInstanced = new THREE.InstancedMesh(trimGeom, metalMat, frameCount);
  trimInstanced.receiveShadow = !compact;
  trimInstanced.frustumCulled = false;
  trimInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(trimInstanced);

  const coveInstanced = new THREE.InstancedMesh(coveGeom, ledMat, frameCount);
  coveInstanced.frustumCulled = false;
  coveInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(coveInstanced);

  // 2. Depth Warm Architectural Bounce Lights down the tunnel
  const depthLightNear = new THREE.PointLight(0xffd292, 0, compact ? 32 : 28, compact ? 1.3 : 1.35);
  depthLightNear.position.set(0, 1.4, compact ? -12.5 : -11.0);
  const corridorDepthLights: THREE.PointLight[] = [depthLightNear];
  scene.add(depthLightNear);
  if (!compact) {
    const depthLightFar = new THREE.PointLight(0xffd292, 0, 34, 1.35);
    depthLightFar.position.set(0, 1.4, -26.5);
    scene.add(depthLightFar);
    corridorDepthLights.push(depthLightFar);
  }

  let sharedSpotLight: THREE.SpotLight | null = null;
  let sharedPictureLight: THREE.PointLight | null = null;
  if (compact) {
    sharedSpotLight = new THREE.SpotLight(
      palette.skylightColorHex,
      palette.spotIntensity,
      14,
      Math.PI / 4.6,
      0.62,
      1.2
    );
    sharedSpotLight.position.set(1.6, 2.55, 1.85);
    sharedSpotLight.target.position.set(-2.15, -0.35, 0.08);
    scene.add(sharedSpotLight, sharedSpotLight.target);

    sharedPictureLight = new THREE.PointLight(0xffcf8c, 0, 6.8, 1.5);
    sharedPictureLight.position.set(-2.55, 1.28, 0.05);
    scene.add(sharedPictureLight);
  }

  // 3. Cantilevered Side Exhibit Consoles (alternating Left / Right walls along corridor spiral)
  const consoleSlabGeom = new RoundedBoxGeometry(1.86, 0.14, 1.38, 3, 0.018);
  const consoleMetalRevealGeom = new RoundedBoxGeometry(1.78, 0.024, 1.32, 2, 0.005);
  const consoleBracketGeom = new RoundedBoxGeometry(1.42, 0.26, 0.92, 2, 0.014);
  const wallAnchorPlateGeom = new RoundedBoxGeometry(0.16, 2.55, 0.68, 2, 0.014);
  const artFrameGeom = new RoundedBoxGeometry(0.62, 1.32, 0.048, 2, 0.01);
  const artPlaneGeom = new THREE.PlaneGeometry(0.54, 1.24);
  const plaquePlateGeom = new RoundedBoxGeometry(0.56, 0.24, 0.018, 2, 0.005);
  const plaqueFootGeom = new RoundedBoxGeometry(0.46, 0.016, 0.11, 2, 0.004);
  const hitGeom = new THREE.BoxGeometry(1.8, 2.35, 1.8);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  const miniVesselMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9aa8a0'),
    roughness: 0.78,
    metalness: 0.03,
  });
  const miniVesselProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.055, 0),
    new THREE.Vector2(0.072, 0.11),
    new THREE.Vector2(0.06, 0.22),
    new THREE.Vector2(0.025, 0.29),
    new THREE.Vector2(0.032, 0.34),
    new THREE.Vector2(0.024, 0.34),
  ];
  const miniVesselGeom = new THREE.LatheGeometry(miniVesselProfile, 24);

  const isInitDark = palette.mode === 'blueprint-dark';
  const bays: PedestalBay[] = [];

  pavilions.forEach((pav, i) => {
    const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
    const bayGroup = new THREE.Group();
    scene.add(bayGroup);

    // Structural architectural wall pier anchor flush inside rotated Frame k
    const wallAnchor = new THREE.Mesh(wallAnchorPlateGeom, columnMat);
    wallAnchor.position.set(side * 3.09, -0.18, 0);
    wallAnchor.castShadow = true;
    wallAnchor.receiveShadow = true;
    bayGroup.add(wallAnchor);

    // Cantilevered honed-stone exhibit slab extending inward from wall (leaves center 2.64m clear!)
    const consoleSlab = new THREE.Mesh(consoleSlabGeom, pedestalMat);
    consoleSlab.position.set(side * 2.25, -1.12, 0.08);
    consoleSlab.castShadow = true;
    consoleSlab.receiveShadow = true;
    bayGroup.add(consoleSlab);

    const consoleReveal = new THREE.Mesh(consoleMetalRevealGeom, metalMat);
    consoleReveal.position.set(side * 2.26, -1.2, 0.08);
    bayGroup.add(consoleReveal);

    const consoleUnderBracket = new THREE.Mesh(consoleBracketGeom, pedestalMat);
    consoleUnderBracket.position.set(side * 2.44, -1.34, 0.08);
    consoleUnderBracket.castShadow = true;
    consoleUnderBracket.receiveShadow = true;
    bayGroup.add(consoleUnderBracket);

    // Tilted structural architectural corbel brace back to lower wall corner
    const corbelBrace = new THREE.Mesh(
      new RoundedBoxGeometry(1.24, 0.16, 0.56, 2, 0.012),
      columnMat
    );
    corbelBrace.position.set(side * 2.62, -1.68, 0.08);
    corbelBrace.rotation.z = side * 0.56;
    corbelBrace.castShadow = true;
    corbelBrace.receiveShadow = true;
    bayGroup.add(corbelBrace);

    // Contact AO shadow under sculpture base on slab top (y = -1.049)
    const consoleAo = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), aoMat);
    consoleAo.rotation.x = -Math.PI / 2;
    consoleAo.position.set(side * 2.15, -1.048, 0.08);
    bayGroup.add(consoleAo);

    // Sculptural Morandi vessel accent nestled on outer console corner
    const miniVessel = new THREE.Mesh(miniVesselGeom, miniVesselMat);
    miniVessel.position.set(side * 2.84, -1.05, -0.36);
    miniVessel.castShadow = true;
    bayGroup.add(miniVessel);

    // Exhibit mount centered on cantilevered console (bases at y = -0.895 * 0.76 = -0.68 -> sits flush at y = -1.05)
    const exhibitMount = new THREE.Group();
    exhibitMount.position.set(side * 2.15, -0.37, 0.08);
    exhibitMount.rotation.y = -side * 0.24;
    exhibitMount.scale.setScalar(0.76);
    bayGroup.add(exhibitMount);

    // Portrait Wall Artwork Pier + Champagne Picture Lamp fitted cleanly inside the 0.72m pier depth
    const artGroup = new THREE.Group();
    artGroup.position.set(side * 3.0, 0.76, 0);
    artGroup.rotation.y = -side * (Math.PI / 2);

    const artFrame = new THREE.Mesh(artFrameGeom, oakMat);
    artFrame.castShadow = true;
    const artPlane = new THREE.Mesh(
      artPlaneGeom,
      new THREE.MeshStandardMaterial({
        map: pav.id === 'gallery' ? createArtworkFrameTexture(1) : createWallArtworkTexture(pav.id),
        roughness: 0.74,
      })
    );
    artPlane.position.z = 0.026;

    // Compact brass picture lamp bar right above the side artwork
    const lampArmGeom = new RoundedBoxGeometry(0.015, 0.015, 0.22, 2, 0.003);
    [-0.14, 0.14].forEach((lx) => {
      const arm = new THREE.Mesh(lampArmGeom, metalMat);
      arm.position.set(lx, 0.72, 0.11);
      artGroup.add(arm);
    });
    const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 14), metalMat);
    lampShade.rotation.z = Math.PI / 2;
    lampShade.position.set(0, 0.72, 0.21);
    const lampDiffuser = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.008, 0.014), ledMat);
    lampDiffuser.position.set(0, 0.705, 0.21);

    artGroup.add(artFrame, artPlane, lampShade, lampDiffuser);
    bayGroup.add(artGroup);

    // Physical Caption Plaque tucked on the front-inner corner of the console
    const lightTex = createFloorPlaqueTexture(pav.indexNo, pav.code, pav.title, false);
    const darkTex = createFloorPlaqueTexture(pav.indexNo, pav.code, pav.title, true);
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: isInitDark ? darkTex : lightTex,
      roughness: 0.9,
      metalness: 0.01,
      envMapIntensity: 0.16,
    });

    const plaqueGroup = new THREE.Group();
    plaqueGroup.position.set(side * 1.66, -1.05, 0.63);
    plaqueGroup.rotation.y = -side * 0.16;

    const plaqueFoot = new THREE.Mesh(plaqueFootGeom, darkTrimMat);
    plaqueFoot.position.set(0, 0.008, -0.01);
    plaqueFoot.castShadow = true;
    plaqueFoot.receiveShadow = true;

    const plaquePlate = new THREE.Mesh(plaquePlateGeom, [
      darkTrimMat,
      darkTrimMat,
      darkTrimMat,
      darkTrimMat,
      plaqueMat,
      darkTrimMat,
    ]);
    plaquePlate.position.set(0, 0.116, 0);
    plaquePlate.rotation.x = -0.52;
    plaquePlate.castShadow = true;
    plaqueGroup.add(plaqueFoot, plaquePlate);
    bayGroup.add(plaqueGroup);

    // Cross-corridor Museum Spotlight aimed at side sculpture (desktop per-bay; mobile shares one tracked light)
    let spotLight: THREE.SpotLight | null = null;
    let pictureLight: THREE.PointLight | null = null;
    if (!compact) {
      spotLight = new THREE.SpotLight(
        palette.skylightColorHex,
        palette.spotIntensity,
        14,
        Math.PI / 4.6,
        0.62,
        1.2
      );
      spotLight.position.set(-side * 1.6, 2.55, 1.85);
      spotLight.target.position.set(side * 2.15, -0.35, 0.08);
      bayGroup.add(spotLight, spotLight.target);

      // Local warm PointLight right beneath side brass picture lamp
      pictureLight = new THREE.PointLight(0xffcf8c, 0, 6.8, 1.5);
      pictureLight.position.set(side * 2.55, 1.28, 0.05);
      bayGroup.add(pictureLight);
    }

    // Interactive hover/click hit box around cantilevered sculpture
    const hitMesh = new THREE.Mesh(hitGeom, hitMat);
    hitMesh.position.set(side * 2.15, -0.35, 0.08);
    hitMesh.userData = { exhibitIndex: i };
    bayGroup.add(hitMesh);

    bays.push({
      index: i,
      side,
      bayGroup,
      exhibitMount,
      hitMesh,
      spotLight,
      pictureLight,
      plaqueMat,
      lightTex,
      darkTex,
    });
  });

  // 4. Diagonal Volumetric Light Shafts through Rotated Slit Gaps
  const shaftMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(palette.shaftHex) },
      uOpacity: { value: palette.shaftOpacity },
      uTime: { value: 0 },
    },
    vertexShader: SHAFT_VERTEX_SHADER,
    fragmentShader: SHAFT_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const shafts: THREE.Mesh[] = [];
  const shaftGeom = new THREE.PlaneGeometry(3.2, 7.6);
  const shaftCount = compact ? 3 : 6;
  for (let s = 0; s < shaftCount; s++) {
    const shaft = new THREE.Mesh(shaftGeom, shaftMat);
    shaft.position.set(0, 0.4, -s * CORRIDOR_FRAME_STEP_Z * (compact ? 3.8 : 2.2) - 1.2);
    shaft.rotation.y = (s % 2 === 0 ? 1 : -1) * 0.28;
    scene.add(shaft);
    shafts.push(shaft);
  }

  // 5. Seamless GPU-Animated Floating Dust Motes inside Tunnel
  const dustCount = compact ? 420 : 860;
  const dustSpanZ = CORRIDOR_BAY_SPAN_Z * 3;
  const positions = new Float32Array(dustCount * 3);
  const sizes = new Float32Array(dustCount);
  const seeds = new Float32Array(dustCount);
  const speeds = new Float32Array(dustCount);
  const tintMixes = new Float32Array(dustCount);

  for (let i = 0; i < dustCount; i++) {
    let px = (Math.random() - 0.5) * 5.9;
    let py = (Math.random() - 0.5) * 5.5;
    if (Math.hypot(px, py) < 0.35) {
      px += px >= 0 ? 0.45 : -0.45;
      py += py >= 0 ? 0.35 : -0.35;
    }
    positions[i * 3] = px;
    positions[i * 3 + 1] = py;
    positions[i * 3 + 2] = Math.random() * dustSpanZ;

    const isBokeh = Math.random() < 0.22;
    sizes[i] = isBokeh ? 0.135 + Math.random() * 0.075 : 0.064 + Math.random() * 0.061;
    seeds[i] = Math.random();
    speeds[i] = 0.38 + Math.random() * 0.77;
    tintMixes[i] = Math.random();
  }

  const dustGeom = new THREE.BufferGeometry();
  dustGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  dustGeom.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  dustGeom.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  dustGeom.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  dustGeom.setAttribute('aTintMix', new THREE.BufferAttribute(tintMixes, 1));

  const dustMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTravelZ: { value: 0 },
      uSpanZ: { value: dustSpanZ },
      uPixelRatio: { value: 1 },
      uColorHalo: { value: new THREE.Color(palette.dustHex) },
      uColorCore: { value: new THREE.Color('#fffdf7') },
      uFogColor: { value: new THREE.Color(palette.fogHex) },
      uOpacity: { value: palette.dustOpacity },
      uFogDensity: { value: 0.025 },
      uNightBlend: { value: palette.mode === 'blueprint-dark' ? 1 : 0 },
    },
    vertexShader: DUST_VERTEX_SHADER,
    fragmentShader: DUST_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const dustPoints = new THREE.Points(dustGeom, dustMat);
  dustPoints.frustumCulled = false;
  scene.add(dustPoints);

  const dummyObj = new THREE.Object3D();
  const trimDummy = new THREE.Object3D();
  const coveDummy = new THREE.Object3D();
  let lastTilt = -0.22;
  let lastCorridorPhase = Number.NaN;

  return {
    floorMat,
    reflector: null,
    wallMat,
    columnMat,
    pedestalMat,
    metalMat,
    cobaltMat,
    baseboardMat,
    ledMat,
    shaftMat,
    dustMat,
    shafts,
    bays,
    corridorDepthLights,
    sharedSpotLight,
    sharedPictureLight,
    setPlaqueTheme: (isDark: boolean) => {
      bays.forEach((bay) => {
        bay.plaqueMat.map = isDark ? bay.darkTex : bay.lightTex;
        bay.plaqueMat.needsUpdate = true;
      });
    },
    setShaftTilt: (tiltZ: number) => {
      lastTilt = tiltZ;
    },
    updateCorridor: (smoothPhase: number, elapsed: number) => {
      const travelZ = smoothPhase * CORRIDOR_BAY_SPAN_Z;

      if (
        Number.isNaN(lastCorridorPhase) ||
        Math.abs(smoothPhase - lastCorridorPhase) >= 0.00005
      ) {
        lastCorridorPhase = smoothPhase;
        const baseK = Math.floor(travelZ / CORRIDOR_FRAME_STEP_Z) - 5;

        for (let idx = 0; idx < frameCount; idx++) {
          const k = baseK + idx;
          const z = -k * CORRIDOR_FRAME_STEP_Z + travelZ;
          const roll = k * CORRIDOR_STEP_ANGLE - smoothPhase * (Math.PI / 2);

          dummyObj.position.set(0, 0, z);
          dummyObj.rotation.set(0, 0, roll);
          dummyObj.updateMatrix();
          portalInstanced.setMatrixAt(idx, dummyObj.matrix);

          trimDummy.position.set(0, 0, z - 0.29);
          trimDummy.rotation.set(0, 0, roll);
          trimDummy.updateMatrix();
          trimInstanced.setMatrixAt(idx, trimDummy.matrix);

          coveDummy.position.set(0, 0, z - 0.34);
          coveDummy.rotation.set(0, 0, roll);
          coveDummy.updateMatrix();
          coveInstanced.setMatrixAt(idx, coveDummy.matrix);
        }

        portalInstanced.instanceMatrix.needsUpdate = true;
        trimInstanced.instanceMatrix.needsUpdate = true;
        coveInstanced.instanceMatrix.needsUpdate = true;

        const bayCount = bays.length || 4;
        for (let i = 0; i < bays.length; i++) {
          const bay = bays[i];
          let relBay = (((bay.index - smoothPhase) % bayCount) + bayCount) % bayCount;
          if (relBay > 2.5) relBay -= bayCount;

          const z = -relBay * CORRIDOR_BAY_SPAN_Z;
          bay.bayGroup.position.set(0, 0, z);
          bay.bayGroup.rotation.set(0, 0, relBay * (Math.PI / 2));
          bay.bayGroup.visible = z < 7.5;
        }
      }

      shafts.forEach((s, idx) => {
        const zOffset = (((idx * 2.6 - travelZ * 0.45) % 16) + 16) % 16;
        s.position.z = 2.0 - zOffset;
        s.position.x = Math.sin(lastTilt) * 1.4;
        s.rotation.z = lastTilt + idx * CORRIDOR_STEP_ANGLE * 2.2 - smoothPhase * (Math.PI / 2);
      });

      shaftMat.uniforms.uTime.value = elapsed;
      dustMat.uniforms.uTime.value = elapsed;
      dustMat.uniforms.uTravelZ.value = travelZ;
    },
    dispose: () => {
      bays.forEach((bay) => {
        bay.lightTex.dispose();
        bay.darkTex.dispose();
      });
      portalGeom.dispose();
      trimGeom.dispose();
      coveGeom.dispose();
      consoleSlabGeom.dispose();
      consoleMetalRevealGeom.dispose();
      consoleBracketGeom.dispose();
      wallAnchorPlateGeom.dispose();
      artFrameGeom.dispose();
      artPlaneGeom.dispose();
      plaquePlateGeom.dispose();
      plaqueFootGeom.dispose();
      hitGeom.dispose();
      miniVesselGeom.dispose();
      shaftGeom.dispose();
      dustGeom.dispose();
      dustMat.dispose();
    },
  };
}
