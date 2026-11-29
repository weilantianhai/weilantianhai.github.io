import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import {
  createArtworkFrameTexture,
  createFloorPlaqueTexture,
  createWallArtworkTexture,
  type ArchitecturalTextures,
} from './textures';
import type { MuseumPavilionInput, MuseumThemePalette } from './types';

export interface PedestalBay {
  index: number;
  x: number;
  z: number;
  exhibitAnchorY: number;
  hitMesh: THREE.Mesh;
  spotLight: THREE.SpotLight;
  pictureLight: THREE.PointLight;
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
  dustMat: THREE.PointsMaterial;
  shafts: THREE.Mesh[];
  bays: PedestalBay[];
  setPlaqueTheme: (isDark: boolean) => void;
  setShaftTilt: (tiltZ: number) => void;
  update: (elapsed: number) => void;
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

export function buildMuseumEnvironment(
  scene: THREE.Scene,
  pavilions: MuseumPavilionInput[],
  textures: ArchitecturalTextures,
  palette: MuseumThemePalette,
  enableReflector = true
): MuseumEnvironment {
  const spacing = 8.4;
  const count = pavilions.length;
  const totalSpan = Math.max(1, count - 1) * spacing;
  const centerX = totalSpan * 0.5;
  const hallLength = totalSpan + 44;

  // 1. Honed Limestone Gallery Floor + Subtle Planar Reflection (desktop only)
  let reflector: Reflector | null = null;
  if (enableReflector) {
    reflector = new Reflector(new THREE.PlaneGeometry(hallLength, 26), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 512,
      color: new THREE.Color(palette.reflectorHex),
    });
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(centerX, -0.004, 0);
    scene.add(reflector);
  }

  const floorMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(palette.floorHex),
    map: textures.terrazzoColorMap,
    normalMap: textures.terrazzoNormalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    roughnessMap: textures.terrazzoRoughnessMap,
    roughness: 0.34,
    metalness: 0.02,
    clearcoat: enableReflector ? 0.32 : 0.38,
    clearcoatRoughness: 0.28,
    transparent: enableReflector,
    opacity: enableReflector ? palette.floorOpacity : 1,
  });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hallLength, 26), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(centerX, 0, 0);
  floor.receiveShadow = true;
  scene.add(floor);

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
    roughness: 0.56,
    metalness: 0.24,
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
    emissive: new THREE.Color('#fff9ee'),
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });

  // 2. Smooth Gallery Plaster Walls, Recessed Shadow-Gap Baseboards & Pilasters (Zero Neon!)
  const wallMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.wallHex),
    map: textures.concreteColorMap,
    bumpMap: textures.concreteBumpMap,
    bumpScale: 0.008,
    roughness: 0.9,
    metalness: 0.02,
  });

  const columnMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.columnHex),
    bumpMap: textures.concreteBumpMap,
    bumpScale: 0.01,
    roughness: 0.85,
    metalness: 0.02,
  });

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(hallLength, 11.2, 0.5), wallMat);
  backWall.position.set(centerX, 5.6, -5.0);
  backWall.receiveShadow = true;
  scene.add(backWall);

  // Subtle architectural shadow-gap baseboard & upper cornice trim
  const lowerBaseboard = new THREE.Mesh(new THREE.BoxGeometry(hallLength, 0.09, 0.08), baseboardMat);
  lowerBaseboard.position.set(centerX, 0.045, -4.72);
  scene.add(lowerBaseboard);

  const upperCornice = new THREE.Mesh(new THREE.BoxGeometry(hallLength, 0.06, 0.14), columnMat);
  upperCornice.position.set(centerX, 7.6, -4.7);
  scene.add(upperCornice);

  // Architectural gallery partition pilasters & overhead coffered beams
  const finGeom = new RoundedBoxGeometry(0.46, 10.4, 1.15, 3, 0.03);
  const beamGeom = new RoundedBoxGeometry(0.32, 0.65, 16, 2, 0.025);

  for (let i = 0; i <= count; i++) {
    const colX = i * spacing - spacing * 0.5;
    const fin = new THREE.Mesh(finGeom, columnMat);
    fin.position.set(colX, 5.2, -4.25);
    fin.castShadow = true;
    fin.receiveShadow = true;
    scene.add(fin);

    const beam = new THREE.Mesh(beamGeom, columnMat);
    beam.position.set(colX, 9.5, -0.5);
    beam.castShadow = true;
    scene.add(beam);
  }

  // Clerestory skylight louvers
  const louverGeom = new RoundedBoxGeometry(hallLength, 0.34, 0.08, 2, 0.015);
  for (let lz = -3.4; lz <= 2.6; lz += 1.2) {
    const louver = new THREE.Mesh(louverGeom, wallMat);
    louver.position.set(centerX, 9.75, lz);
    louver.rotation.x = 0.32;
    louver.castShadow = true;
    scene.add(louver);
  }

  // Ceiling Museum Track Lighting Rails + Lathe-Turned Track Spotlights
  const trackRail = new THREE.Mesh(new THREE.BoxGeometry(totalSpan + 10, 0.04, 0.06), darkTrimMat);
  trackRail.position.set(centerX, 6.9, 1.4);
  scene.add(trackRail);

  const wallTrackRail = new THREE.Mesh(new THREE.BoxGeometry(totalSpan + 10, 0.04, 0.06), darkTrimMat);
  wallTrackRail.position.set(centerX, 6.9, -2.6);
  scene.add(wallTrackRail);

  const spotCanisterProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.065, 0),
    new THREE.Vector2(0.072, 0.02),
    new THREE.Vector2(0.072, 0.22),
    new THREE.Vector2(0.058, 0.24),
    new THREE.Vector2(0, 0.24),
  ];
  const canisterGeom = new THREE.LatheGeometry(spotCanisterProfile, 24);
  const bulbDiscGeom = new THREE.CircleGeometry(0.056, 20);

  // 3. Minimalist Nordic-Oak & Charcoal Gallery Benches with Contact AO
  const aoMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    depthWrite: false,
  });

  const benchSeatGeom = new RoundedBoxGeometry(2.2, 0.1, 0.6, 3, 0.022);
  const benchLegGeom = new RoundedBoxGeometry(0.055, 0.38, 0.5, 2, 0.01);
  const benchAoGeom = new THREE.PlaneGeometry(2.55, 0.94);

  for (let i = 0; i < count - 1; i++) {
    const bx = i * spacing + spacing * 0.5;
    const bench = new THREE.Group();
    bench.position.set(bx, 0, 2.65);

    const benchAo = new THREE.Mesh(benchAoGeom, aoMat);
    benchAo.rotation.x = -Math.PI / 2;
    benchAo.position.y = 0.003;

    const seat = new THREE.Mesh(benchSeatGeom, oakMat);
    seat.position.y = 0.42;
    seat.castShadow = true;
    seat.receiveShadow = true;

    const legL = new THREE.Mesh(benchLegGeom, darkTrimMat);
    legL.position.set(-0.82, 0.19, 0);
    legL.castShadow = true;

    const legR = new THREE.Mesh(benchLegGeom, darkTrimMat);
    legR.position.set(0.82, 0.19, 0);
    legR.castShadow = true;

    const benchStretcher = new THREE.Mesh(
      new RoundedBoxGeometry(1.64, 0.022, 0.04, 2, 0.004),
      metalMat
    );
    benchStretcher.position.set(0, 0.13, 0);

    bench.add(benchAo, seat, legL, legR, benchStretcher);
    scene.add(bench);
  }

  const pedestalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.pedestalHex),
    bumpMap: textures.concreteBumpMap,
    bumpScale: 0.006,
    roughness: 0.78,
    metalness: 0.04,
  });

  // 3b. Sculpted Morandi Ceramic Floor Vessels beside Interior Partition Pilasters
  const oatmealCeramicMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e0dad0'),
    roughness: 0.82,
    metalness: 0.02,
  });
  const sageCeramicMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9aa8a0'),
    roughness: 0.78,
    metalness: 0.02,
  });
  const amphoraProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.095, 0),
    new THREE.Vector2(0.145, 0.18),
    new THREE.Vector2(0.155, 0.36),
    new THREE.Vector2(0.082, 0.54),
    new THREE.Vector2(0.056, 0.64),
    new THREE.Vector2(0.068, 0.68),
    new THREE.Vector2(0.054, 0.68),
  ];
  const smallBottleProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.072, 0),
    new THREE.Vector2(0.096, 0.14),
    new THREE.Vector2(0.084, 0.28),
    new THREE.Vector2(0.036, 0.36),
    new THREE.Vector2(0.042, 0.44),
    new THREE.Vector2(0.032, 0.44),
  ];
  const amphoraGeom = new THREE.LatheGeometry(amphoraProfile, 32);
  const smallBottleGeom = new THREE.LatheGeometry(smallBottleProfile, 28);
  const vesselPadGeom = new RoundedBoxGeometry(0.56, 0.055, 0.44, 3, 0.01);
  const vesselAoGeom = new THREE.PlaneGeometry(0.74, 0.74);

  for (let i = 1; i < count; i++) {
    const colX = i * spacing - spacing * 0.5;
    const cluster = new THREE.Group();
    cluster.position.set(colX + 0.64, 0, -3.55);

    const cAo = new THREE.Mesh(vesselAoGeom, aoMat);
    cAo.rotation.x = -Math.PI / 2;
    cAo.position.y = 0.003;

    const pad = new THREE.Mesh(vesselPadGeom, pedestalMat);
    pad.position.y = 0.028;
    pad.castShadow = true;
    pad.receiveShadow = true;

    const amphora = new THREE.Mesh(amphoraGeom, oatmealCeramicMat);
    amphora.position.set(-0.11, 0.055, -0.03);
    amphora.castShadow = true;

    const sageBottle = new THREE.Mesh(smallBottleGeom, sageCeramicMat);
    sageBottle.position.set(0.13, 0.055, 0.06);
    sageBottle.castShadow = true;

    cluster.add(cAo, pad, amphora, sageBottle);
    scene.add(cluster);
  }

  // 4. Shared Soft Daylight Shafts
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

  const bays: PedestalBay[] = [];
  const shafts: THREE.Mesh[] = [];
  const shaftGeom = new THREE.PlaneGeometry(3.6, 11.8);
  const hitGeom = new THREE.BoxGeometry(2.8, 3.6, 2.8);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const plinthAoGeom = new THREE.PlaneGeometry(2.45, 2.45);
  const isInitDark = palette.mode === 'blueprint-dark';

  pavilions.forEach((pav, i) => {
    const x = i * spacing;
    const z = i % 2 === 0 ? 0 : -0.35;

    // Ground Contact AO under Pedestal
    const plinthAo = new THREE.Mesh(plinthAoGeom, aoMat);
    plinthAo.rotation.x = -Math.PI / 2;
    plinthAo.position.set(x, 0.003, z);
    scene.add(plinthAo);

    // Classic Open-Air Kunsthalle Sculptural Plinth (Recessed Shadow Kick-Base + Matte Plaster Body + Stone Slab)
    const kickBase = new THREE.Mesh(
      new RoundedBoxGeometry(1.44, 0.08, 1.44, 2, 0.01),
      darkTrimMat
    );
    kickBase.position.set(x, 0.04, z);
    kickBase.castShadow = true;
    kickBase.receiveShadow = true;
    scene.add(kickBase);

    const plinthBody = new THREE.Mesh(
      new RoundedBoxGeometry(1.56, 0.92, 1.56, 4, 0.025),
      pedestalMat
    );
    plinthBody.position.set(x, 0.54, z);
    plinthBody.castShadow = true;
    plinthBody.receiveShadow = true;
    scene.add(plinthBody);

    const revealTrim = new THREE.Mesh(
      new RoundedBoxGeometry(1.58, 0.022, 1.58, 2, 0.005),
      metalMat
    );
    revealTrim.position.set(x, 1.005, z);
    scene.add(revealTrim);

    const upperReveal = new THREE.Mesh(
      new RoundedBoxGeometry(1.60, 0.012, 1.60, 2, 0.004),
      pedestalMat
    );
    upperReveal.position.set(x, 1.022, z);
    scene.add(upperReveal);

    const plinthCap = new THREE.Mesh(
      new RoundedBoxGeometry(1.64, 0.065, 1.64, 3, 0.016),
      pedestalMat
    );
    plinthCap.position.set(x, 1.05, z);
    plinthCap.castShadow = true;
    plinthCap.receiveShadow = true;
    scene.add(plinthCap);

    const addPictureLamp = (lampX: number, lampY: number, wallZ: number, barWidth: number) => {
      const lamp = new THREE.Group();
      lamp.position.set(lampX, lampY, wallZ);
      const armGeom = new RoundedBoxGeometry(0.018, 0.018, 0.34, 2, 0.004);
      [-barWidth * 0.32, barWidth * 0.32].forEach((ax) => {
        const arm = new THREE.Mesh(armGeom, metalMat);
        arm.position.set(ax, 0, 0.16);
        lamp.add(arm);
      });
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, barWidth, 16), metalMat);
      shade.rotation.z = Math.PI / 2;
      shade.position.set(0, 0, 0.32);
      const diffuser = new THREE.Mesh(
        new THREE.BoxGeometry(barWidth * 0.88, 0.008, 0.018),
        ledMat
      );
      diffuser.position.set(0, -0.018, 0.32);
      lamp.add(shade, diffuser);
      scene.add(lamp);
    };

    // Ceiling Track Spotlights Aimed at Plinth & Wall Artwork
    for (const sx of [x - 0.55, x + 0.55]) {
      const fixture = new THREE.Group();
      fixture.position.set(sx, 6.78, 1.4);
      fixture.rotation.x = 0.24;
      const body = new THREE.Mesh(canisterGeom, darkTrimMat);
      body.rotation.x = Math.PI / 2;
      const face = new THREE.Mesh(bulbDiscGeom, ledMat);
      face.position.z = -0.002;
      face.rotation.y = Math.PI;
      fixture.add(body, face);
      scene.add(fixture);
    }

    const wallSpot = new THREE.Group();
    wallSpot.position.set(x, 6.78, -2.6);
    wallSpot.rotation.x = -0.35;
    wallSpot.rotation.y = Math.PI;
    const wBody = new THREE.Mesh(canisterGeom, darkTrimMat);
    wBody.rotation.x = Math.PI / 2;
    wallSpot.add(wBody);
    scene.add(wallSpot);

    // Large Museum-Framed Wall Artwork Hung in Back Alcove + Champagne Picture Lamp
    if (pav.id === 'gallery') {
      // Balanced Gallery Triptych shifted subtly right so all 3 frames clear the top-left skylight HUD
      [-0.82, 0.38, 1.58].forEach((offsetX, tIdx) => {
        const frameGroup = new THREE.Group();
        frameGroup.position.set(x + offsetX, 3.28, -4.7);
        const frame = new THREE.Mesh(
          new RoundedBoxGeometry(1.02, 1.32, 0.055, 2, 0.01),
          oakMat
        );
        frame.castShadow = true;
        const art = new THREE.Mesh(
          new THREE.PlaneGeometry(0.90, 1.20),
          new THREE.MeshStandardMaterial({
            map: createArtworkFrameTexture(tIdx),
            roughness: 0.72,
          })
        );
        art.position.z = 0.03;
        frameGroup.add(frame, art);
        scene.add(frameGroup);
      });
      addPictureLamp(x + 0.38, 4.08, -4.74, 1.48);
    } else {
      const frameGroup = new THREE.Group();
      frameGroup.position.set(x, 3.28, -4.68);
      const frame = new THREE.Mesh(
        new RoundedBoxGeometry(2.14, 2.66, 0.065, 2, 0.012),
        oakMat
      );
      frame.castShadow = true;
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(1.94, 2.44),
        new THREE.MeshStandardMaterial({
          map: createWallArtworkTexture(pav.id),
          roughness: 0.74,
        })
      );
      art.position.z = 0.035;
      frameGroup.add(frame, art);
      scene.add(frameGroup);
      addPictureLamp(x, 4.74, -4.74, 0.74);
    }

    // Refined Museum Caption Stand in Front-Left of Plinth
    const lightTex = createFloorPlaqueTexture(pav.indexNo, pav.code, pav.title, false);
    const darkTex = createFloorPlaqueTexture(pav.indexNo, pav.code, pav.title, true);
    const plaqueMat = new THREE.MeshStandardMaterial({
      map: isInitDark ? darkTex : lightTex,
      roughness: 0.92,
      metalness: 0.01,
      envMapIntensity: 0.16,
    });

    const plaqueStand = new THREE.Group();
    plaqueStand.position.set(x - 0.56, 0, z + 1.28);
    const plaqueAo = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), aoMat);
    plaqueAo.rotation.x = -Math.PI / 2;
    plaqueAo.position.y = 0.003;

    const standFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.02, 20), darkTrimMat);
    standFoot.position.y = 0.01;
    const standPost = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.44, 12), darkTrimMat);
    standPost.position.y = 0.22;
    standPost.castShadow = true;

    const plaquePlate = new THREE.Mesh(new RoundedBoxGeometry(0.76, 0.38, 0.024, 2, 0.006), [
      darkTrimMat,
      darkTrimMat,
      darkTrimMat,
      darkTrimMat,
      plaqueMat,
      darkTrimMat,
    ]);
    plaquePlate.position.y = 0.46;
    plaquePlate.rotation.x = -0.62;
    plaquePlate.castShadow = true;
    plaqueStand.add(plaqueAo, standFoot, standPost, plaquePlate);
    scene.add(plaqueStand);

    // Subtle Diagonal Daylight Shafts
    const shaftA = new THREE.Mesh(shaftGeom, shaftMat);
    shaftA.position.set(x - 1.05, 5.3, z - 0.6);
    shaftA.rotation.z = -0.22;
    shaftA.rotation.y = 0.16;
    scene.add(shaftA);

    const shaftB = new THREE.Mesh(shaftGeom, shaftMat);
    shaftB.position.set(x - 1.05, 5.3, z - 0.6);
    shaftB.rotation.z = -0.22;
    shaftB.rotation.y = -0.44;
    scene.add(shaftB);
    shafts.push(shaftA, shaftB);

    // Focused Overhead Gallery Spot
    const spotLight = new THREE.SpotLight(
      palette.skylightColorHex,
      palette.spotIntensity,
      18,
      Math.PI / 4.4,
      0.65,
      1.25
    );
    spotLight.position.set(x - 1.5, 8.6, z + 1.5);
    spotLight.target.position.set(x, 1.7, z);
    scene.add(spotLight);
    scene.add(spotLight.target);

    const pictureLightY = pav.id === 'gallery' ? 3.85 : 4.42;
    const pictureLightX = pav.id === 'gallery' ? x + 0.38 : x;
    const pictureLight = new THREE.PointLight(0xffcf8c, 0, 7.8, 1.5);
    pictureLight.position.set(pictureLightX, pictureLightY, -4.15);
    scene.add(pictureLight);

    const hitMesh = new THREE.Mesh(hitGeom, hitMat);
    hitMesh.position.set(x, 1.85, z);
    hitMesh.userData = { exhibitIndex: i };
    scene.add(hitMesh);

    bays.push({
      index: i,
      x,
      z,
      exhibitAnchorY: 1.98,
      hitMesh,
      spotLight,
      pictureLight,
      plaqueMat,
      lightTex,
      darkTex,
    });
  });

  // 5. Minimal Airborne Dust Specks
  const dustCount = 110;
  const positions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    positions[i * 3] = -6 + Math.random() * (totalSpan + 12);
    positions[i * 3 + 1] = 0.6 + Math.random() * 6.4;
    positions[i * 3 + 2] = -3.2 + Math.random() * 6.0;
  }
  const dustGeom = new THREE.BufferGeometry();
  dustGeom.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const dustMat = new THREE.PointsMaterial({
    color: new THREE.Color(palette.dustHex),
    map: textures.dustSprite,
    size: 0.055,
    transparent: true,
    opacity: palette.dustOpacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const dustPoints = new THREE.Points(dustGeom, dustMat);
  scene.add(dustPoints);

  return {
    floorMat,
    reflector,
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
    setPlaqueTheme: (isDark: boolean) => {
      bays.forEach((bay) => {
        bay.plaqueMat.map = isDark ? bay.darkTex : bay.lightTex;
        bay.plaqueMat.needsUpdate = true;
      });
    },
    setShaftTilt: (tiltZ: number) => {
      shafts.forEach((s, idx) => {
        const bayIdx = Math.floor(idx / 2);
        const bay = bays[bayIdx];
        s.rotation.z = tiltZ;
        if (bay) {
          s.position.x = bay.x + Math.sin(tiltZ) * 4.2;
        }
      });
    },
    update: (elapsed: number) => {
      shaftMat.uniforms.uTime.value = elapsed;
      dustPoints.position.y = Math.sin(elapsed * 0.3) * 0.08;
      dustPoints.position.x = Math.cos(elapsed * 0.18) * 0.1;
    },
    dispose: () => {
      bays.forEach((bay) => {
        bay.lightTex.dispose();
        bay.darkTex.dispose();
      });
      reflector?.dispose();
    },
  };
}
