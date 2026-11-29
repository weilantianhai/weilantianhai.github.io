import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { PavilionId } from '@/types/index';
import {
  createArtworkFrameTexture,
  createEaselPaintingTexture,
  createMonographSpreadTexture,
  type ArchitecturalTextures,
} from './textures';
import type { ExhibitRuntime } from './types';

function makeBrushedMetal(textures: ArchitecturalTextures): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d4cdc2'),
    bumpMap: textures.brushedMetalBumpMap,
    bumpScale: 0.004,
    roughnessMap: textures.brushedMetalRoughnessMap,
    roughness: 0.27,
    metalness: 0.85,
  });
}

function makeCharcoalBronze(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3b4046'),
    roughness: 0.44,
    metalness: 0.58,
  });
}

function makeKleinBluePigment(hex = '#5b7a94'): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    roughness: 0.66,
    metalness: 0.06,
  });
}

function makeAlabasterStone(): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f4f0e8'),
    roughness: 0.42,
    metalness: 0.02,
    clearcoat: 0.24,
    clearcoatRoughness: 0.28,
  });
}

function makeGalleryOak(textures: ArchitecturalTextures): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: textures.woodGrainMap,
    roughness: 0.56,
    metalness: 0.04,
  });
}

function makeCrystalGlass(hex = '#d2dde5'): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    roughness: 0.06,
    metalness: 0.02,
    transmission: 0.56,
    ior: 1.52,
    transparent: true,
    opacity: 0.82,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
}

function enableShadows(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

/**
 * 01 / WORKS: Swiss Constructivist Kinetic Balance Sculpture
 * Honed stone base, sweeping steel cantilevered arc, Klein-Blue & alabaster interlocking monoliths.
 */
function createWorksPavilion(
  accentColor: string,
  textures: ArchitecturalTextures
): ExhibitRuntime {
  const group = new THREE.Group();
  const metalMat = makeBrushedMetal(textures);
  const darkMat = makeCharcoalBronze();
  const kleinMat = makeKleinBluePigment(accentColor);
  const stoneMat = makeAlabasterStone();
  const glassMat = makeCrystalGlass('#cbd7e0');
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#b38b7c'),
    roughness: 0.72,
    metalness: 0.04,
  });

  // Turned circular stone sculpture plinth
  const baseProfile = [
    new THREE.Vector2(0, -0.88),
    new THREE.Vector2(0.56, -0.88),
    new THREE.Vector2(0.56, -0.80),
    new THREE.Vector2(0.46, -0.76),
    new THREE.Vector2(0.46, -0.72),
    new THREE.Vector2(0, -0.72),
  ];
  const stoneBase = new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 56), darkMat);
  group.add(stoneBase);

  // Sculptural asymmetric vertical column & cantilevered balance beam
  const anchorPillar = new THREE.Mesh(
    new RoundedBoxGeometry(0.14, 0.82, 0.14, 3, 0.02),
    stoneMat
  );
  anchorPillar.position.set(-0.22, -0.32, 0);
  group.add(anchorPillar);

  // Sweeping brushed-steel museum curve + turned spherical end-caps
  const arcStart = new THREE.Vector3(-0.36, -0.68, -0.1);
  const arcEnd = new THREE.Vector3(0.28, -0.45, -0.08);
  const arcCurve = new THREE.CatmullRomCurve3([
    arcStart,
    new THREE.Vector3(-0.42, 0.08, 0.14),
    new THREE.Vector3(0.08, 0.56, 0.08),
    new THREE.Vector3(0.52, 0.16, -0.14),
    arcEnd,
  ]);
  const arcSculpture = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 64, 0.024, 16, false), metalMat);
  const capGeom = new THREE.SphereGeometry(0.032, 16, 16);
  const arcCapStart = new THREE.Mesh(capGeom, metalMat);
  arcCapStart.position.copy(arcStart);
  const arcCapEnd = new THREE.Mesh(capGeom, metalMat);
  arcCapEnd.position.copy(arcEnd);
  group.add(arcSculpture, arcCapStart, arcCapEnd);

  // Kinetic interlocking Swiss Constructivist forms
  const balanceGroup = new THREE.Group();
  balanceGroup.position.set(0.08, 0.14, 0);

  const kleinMonolith = new THREE.Mesh(
    new RoundedBoxGeometry(0.28, 0.72, 0.28, 4, 0.025),
    kleinMat
  );
  kleinMonolith.rotation.z = 0.28;
  kleinMonolith.rotation.y = 0.35;

  const alabasterSlab = new THREE.Mesh(
    new RoundedBoxGeometry(0.68, 0.12, 0.36, 3, 0.02),
    stoneMat
  );
  alabasterSlab.position.set(0.06, 0.1, 0.05);
  alabasterSlab.rotation.z = -0.18;

  const prismCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), glassMat);
  prismCrystal.position.set(-0.28, 0.36, 0.18);

  const brassCounterweight = new THREE.Mesh(new THREE.SphereGeometry(0.11, 28, 28), metalMat);
  brassCounterweight.position.set(0.42, -0.12, -0.12);

  const clayBalanceSphere = new THREE.Mesh(new THREE.SphereGeometry(0.068, 24, 24), terracottaMat);
  clayBalanceSphere.position.set(-0.34, -0.10, 0.22);

  const innerBalanceRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.006, 10, 56), metalMat);
  innerBalanceRing.rotation.x = Math.PI * 0.44;
  innerBalanceRing.rotation.y = 0.32;

  balanceGroup.add(kleinMonolith, alabasterSlab, prismCrystal, brassCounterweight, clayBalanceSphere, innerBalanceRing);
  group.add(balanceGroup);

  // Delicate outer orbital balance halo
  const haloRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.008, 12, 72), metalMat);
  haloRing.rotation.x = Math.PI * 0.38;
  haloRing.position.y = 0.1;
  group.add(haloRing);

  enableShadows(group);

  return {
    group,
    setAccentColor: (hex: string) => {
      kleinMat.color.set(hex);
    },
    update: (elapsed, _delta, focusFactor, pointerX, pointerY) => {
      const speed = 0.25 + focusFactor * 0.18;
      balanceGroup.rotation.y = Math.sin(elapsed * speed) * 0.45;
      balanceGroup.position.y = 0.14 + Math.sin(elapsed * 1.1) * 0.03;
      prismCrystal.rotation.y = elapsed * 0.6;
      haloRing.rotation.z = elapsed * 0.22;
      group.rotation.y = pointerX * 0.18;
      group.rotation.x = -pointerY * 0.08;
    },
  };
}

/**
 * 02 / NOTES: Archival Fine-Art Monograph with Draped Silk Ribbon + Ceramic Inkwell
 */
function createNotesPavilion(
  accentColor: string,
  textures: ArchitecturalTextures
): ExhibitRuntime {
  const group = new THREE.Group();
  const metalMat = makeBrushedMetal(textures);
  const darkMat = makeCharcoalBronze();
  const kleinMat = makeKleinBluePigment(accentColor);
  const stoneMat = makeAlabasterStone();
  const acrylicMat = makeCrystalGlass('#eef6ff');

  // Plinth top surface relative to exhibitAnchorY (1.98) -> plinthCap top is 1.0825
  const yFloor = -0.895;

  // Stepped dark anodized museum lectern base on plinth
  const cradleBase = new THREE.Mesh(
    new RoundedBoxGeometry(0.76, 0.036, 0.50, 3, 0.008),
    darkMat
  );
  cradleBase.position.set(-0.14, yFloor + 0.018, 0.02);
  group.add(cradleBase);

  // Four precision brushed-steel support struts connecting base to underside of -0.48 rad backplate
  const rearStrutGeom = new THREE.CylinderGeometry(0.012, 0.014, 0.50, 14);
  const frontStrutGeom = new THREE.CylinderGeometry(0.012, 0.014, 0.14, 14);
  [-0.22, 0.22].forEach((dx) => {
    const rearStrut = new THREE.Mesh(rearStrutGeom, metalMat);
    rearStrut.position.set(-0.14 + dx, -0.614, -0.048);
    const frontStrut = new THREE.Mesh(frontStrutGeom, metalMat);
    frontStrut.position.set(-0.14 + dx, -0.795, 0.141);
    group.add(rearStrut, frontStrut);
  });

  // Unified tilted museum lectern + hinged monograph (negative X-rotation tilts +Z up toward viewer)
  const lecternGroup = new THREE.Group();
  lecternGroup.position.set(-0.14, -0.44, 0.02);
  lecternGroup.rotation.x = -0.48;

  const cradlePlate = new THREE.Mesh(
    new RoundedBoxGeometry(0.84, 0.72, 0.022, 2, 0.006),
    acrylicMat
  );
  cradlePlate.position.set(0, 0, -0.022);

  const cradleLip = new THREE.Mesh(
    new RoundedBoxGeometry(0.84, 0.022, 0.092, 2, 0.005),
    acrylicMat
  );
  cradleLip.position.set(0, -0.355, 0.034);
  lecternGroup.add(cradlePlate, cradleLip);

  const pageClipGeom = new RoundedBoxGeometry(0.036, 0.018, 0.016, 2, 0.003);
  [-0.22, 0.22].forEach((cx) => {
    const clip = new THREE.Mesh(pageClipGeom, metalMat);
    clip.position.set(cx, -0.34, 0.056);
    lecternGroup.add(clip);
  });

  // Hinged Open Swiss Fine-Art Monograph resting cleanly on the acrylic lectern
  const codex = new THREE.Group();
  codex.position.set(0, -0.02, 0);

  // Flattened rear spine wrap tucked behind hinge so it never pokes through pages
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 20), kleinMat);
  spine.position.set(0, 0, -0.002);
  spine.scale.set(1.15, 1, 0.45);
  codex.add(spine);

  // Soft center paper gutter bridging left and right page blocks
  const gutter = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.60, 16), stoneMat);
  gutter.position.set(0, 0, 0.032);
  codex.add(gutter);

  const coverGeom = new RoundedBoxGeometry(0.45, 0.64, 0.016, 3, 0.004);
  const stackGeom = new RoundedBoxGeometry(0.42, 0.60, 0.034, 2, 0.003);

  const buildWing = (side: 'left' | 'right') => {
    const sign = side === 'left' ? -1 : 1;
    const wing = new THREE.Group();
    wing.position.set(sign * 0.01, 0, 0.002);
    wing.rotation.y = side === 'left' ? 0.18 : -0.18;

    const cover = new THREE.Mesh(coverGeom, kleinMat);
    cover.position.set(sign * 0.225, 0, 0);

    const stack = new THREE.Mesh(stackGeom, stoneMat);
    stack.position.set(sign * 0.215, 0, 0.025);

    const pageGeom = new THREE.PlaneGeometry(0.42, 0.60, 22, 4);
    const pos = pageGeom.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const t = side === 'left' ? (0.21 - px) / 0.42 : (px + 0.21) / 0.42;
      const arch = Math.sin(t * Math.PI) * 0.028;
      pos.setZ(i, arch);
    }
    pageGeom.computeVertexNormals();

    const pageMat = new THREE.MeshStandardMaterial({
      map: createMonographSpreadTexture(side),
      roughness: 0.72,
      metalness: 0.01,
      side: THREE.DoubleSide,
    });
    const pageMesh = new THREE.Mesh(pageGeom, pageMat);
    pageMesh.position.set(sign * 0.215, 0, 0.043);

    wing.add(cover, stack, pageMesh);
    return wing;
  };

  codex.add(buildWing('left'), buildWing('right'));

  // Draped silk bookmark ribbon trailing smoothly down the crease and over the front lip
  const ribbonCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.295, 0.042),
    new THREE.Vector3(0.008, 0.04, 0.048),
    new THREE.Vector3(0.022, -0.315, 0.052),
    new THREE.Vector3(0.038, -0.375, 0.086),
  ]);
  const ribbon = new THREE.Mesh(
    new THREE.TubeGeometry(ribbonCurve, 28, 0.0065, 8, false),
    kleinMat
  );
  codex.add(ribbon);

  lecternGroup.add(codex);
  group.add(lecternGroup);

  // Beside the lectern: Marble Pen Tray + Ceramic Inkwell + Turned Fountain Pen (grounded flush)
  const tray = new THREE.Mesh(new RoundedBoxGeometry(0.30, 0.026, 0.44, 2, 0.006), stoneMat);
  tray.position.set(0.52, yFloor + 0.013, 0.12);
  const yTrayTop = yFloor + 0.026;

  const inkwellProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.08, 0),
    new THREE.Vector2(0.09, 0.07),
    new THREE.Vector2(0.068, 0.14),
    new THREE.Vector2(0.042, 0.17),
    new THREE.Vector2(0.048, 0.20),
    new THREE.Vector2(0.03, 0.20),
  ];
  const inkwell = new THREE.Mesh(new THREE.LatheGeometry(inkwellProfile, 36), stoneMat);
  inkwell.position.set(0.52, yTrayTop, 0.01);

  const inkCap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.022, 24), kleinMat);
  inkCap.position.set(0.52, yTrayTop + 0.205, 0.01);

  const penProfile = [
    new THREE.Vector2(0, -0.155),
    new THREE.Vector2(0.003, -0.125),
    new THREE.Vector2(0.011, -0.085),
    new THREE.Vector2(0.014, 0.105),
    new THREE.Vector2(0.011, 0.145),
    new THREE.Vector2(0, 0.155),
  ];
  const penGroup = new THREE.Group();
  penGroup.position.set(0.52, yTrayTop + 0.015, 0.22);
  penGroup.rotation.y = 0.22;
  const pen = new THREE.Mesh(new THREE.LatheGeometry(penProfile, 20), darkMat);
  pen.rotation.z = Math.PI / 2;
  const penCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.014, 20), metalMat);
  penCollar.rotation.z = Math.PI / 2;
  penCollar.position.x = -0.072;
  penGroup.add(pen, penCollar);

  // Archival crystal reading loupe on front-left corner of plinth (replaces floating slabs)
  const loupe = new THREE.Group();
  loupe.position.set(-0.58, yFloor, 0.36);
  const loupeBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.076, 0.028, 28), metalMat);
  loupeBezel.position.y = 0.014;
  const loupeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.005, 10, 28), kleinMat);
  loupeCollar.rotation.x = Math.PI / 2;
  loupeCollar.position.y = 0.028;
  const loupeLens = new THREE.Mesh(
    new THREE.SphereGeometry(0.064, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.42),
    acrylicMat
  );
  loupeLens.position.y = -0.012;
  loupe.add(loupeBezel, loupeCollar, loupeLens);

  group.add(tray, inkwell, inkCap, penGroup, loupe);

  enableShadows(group);

  return {
    group,
    setAccentColor: (hex: string) => {
      kleinMat.color.set(hex);
    },
    update: (elapsed, _delta, _focusFactor, pointerX, pointerY) => {
      group.rotation.y = Math.sin(elapsed * 0.24) * 0.08 + pointerX * 0.16;
      group.rotation.x = -pointerY * 0.06;
    },
  };
}

/**
 * 03 / GALLERY: Minimalist Oak Studio Easel + Framed Painting + Ceramic Vase & Still-Life
 */
function createGalleryPavilion(
  accentColor: string,
  textures: ArchitecturalTextures
): ExhibitRuntime {
  const group = new THREE.Group();
  const oakMat = makeGalleryOak(textures);
  const metalMat = makeBrushedMetal(textures);
  const darkMat = makeCharcoalBronze();
  const kleinMat = makeKleinBluePigment(accentColor);
  const stoneMat = makeAlabasterStone();

  // Studio A-frame Oak Easel
  const easelGroup = new THREE.Group();
  easelGroup.position.set(-0.18, -0.12, -0.06);

  const legGeom = new RoundedBoxGeometry(0.042, 1.56, 0.042, 2, 0.006);
  const legL = new THREE.Mesh(legGeom, oakMat);
  legL.position.set(-0.24, 0, 0.06);
  legL.rotation.z = -0.16;
  legL.rotation.x = -0.12;

  const legR = new THREE.Mesh(legGeom, oakMat);
  legR.position.set(0.24, 0, 0.06);
  legR.rotation.z = 0.16;
  legR.rotation.x = -0.12;

  const legBack = new THREE.Mesh(legGeom, oakMat);
  legBack.position.set(0, -0.02, -0.28);
  legBack.rotation.x = 0.34;

  const ledge = new THREE.Mesh(new RoundedBoxGeometry(0.84, 0.045, 0.09, 2, 0.008), oakMat);
  ledge.position.set(0, -0.22, 0.14);
  ledge.rotation.x = -0.12;

  const easelCrossBrace = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.036, 0.034, 2, 0.005), oakMat);
  easelCrossBrace.position.set(0, -0.50, 0.11);
  easelCrossBrace.rotation.x = -0.12;

  const canvasClamp = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.06, 0.065, 2, 0.006), metalMat);
  canvasClamp.position.set(0, 0.74, 0.02);
  canvasClamp.rotation.x = -0.12;

  easelGroup.add(legL, legR, legBack, ledge, easelCrossBrace, canvasClamp);

  // Framed Fine-Art Painting resting on Easel
  const canvasGroup = new THREE.Group();
  canvasGroup.position.set(0, 0.25, 0.08);
  canvasGroup.rotation.x = -0.12;

  const canvasFrame = new THREE.Mesh(
    new RoundedBoxGeometry(0.78, 0.96, 0.045, 2, 0.008),
    oakMat
  );
  const canvasArt = new THREE.Mesh(
    new THREE.PlaneGeometry(0.70, 0.88),
    new THREE.MeshStandardMaterial({
      map: createEaselPaintingTexture(),
      roughness: 0.78,
    })
  );
  canvasArt.position.z = 0.025;
  canvasGroup.add(canvasFrame, canvasArt);
  easelGroup.add(canvasGroup);
  group.add(easelGroup);

  // Still-life Vignette on the Right: Travertine Riser + Turned Ceramic Vase + Compact Camera
  const riser = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.09, 0.44, 3, 0.012), stoneMat);
  riser.position.set(0.46, -0.84, 0.2);
  group.add(riser);

  // Sculpted matte white-ceramic museum vase with cobalt collar
  const vaseProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.09, 0),
    new THREE.Vector2(0.13, 0.12),
    new THREE.Vector2(0.12, 0.24),
    new THREE.Vector2(0.055, 0.34),
    new THREE.Vector2(0.068, 0.42),
    new THREE.Vector2(0.056, 0.42),
  ];
  const vase = new THREE.Mesh(new THREE.LatheGeometry(vaseProfile, 40), stoneMat);
  vase.position.set(0.52, -0.795, 0.12);
  const vaseBand = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.007, 10, 32), kleinMat);
  vaseBand.rotation.x = Math.PI / 2;
  vaseBand.position.set(0.52, -0.445, 0.12);

  // Companion Morandi dusty-sage ceramic bottle
  const sageBottleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#8e9f95'),
    roughness: 0.78,
    metalness: 0.03,
  });
  const sageMiniProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.055, 0),
    new THREE.Vector2(0.072, 0.09),
    new THREE.Vector2(0.062, 0.19),
    new THREE.Vector2(0.026, 0.24),
    new THREE.Vector2(0.032, 0.29),
    new THREE.Vector2(0.024, 0.29),
  ];
  const sageMiniBottle = new THREE.Mesh(new THREE.LatheGeometry(sageMiniProfile, 28), sageBottleMat);
  sageMiniBottle.position.set(0.64, -0.795, 0.28);
  group.add(vase, vaseBand, sageMiniBottle);

  // Minimalist vintage rangefinder camera sculpture (honoring 摄影作品)
  const cameraGroup = new THREE.Group();
  cameraGroup.position.set(0.36, -0.72, 0.28);
  cameraGroup.rotation.y = -0.38;
  const camBody = new THREE.Mesh(
    new RoundedBoxGeometry(0.22, 0.13, 0.07, 3, 0.012),
    darkMat
  );
  const camTopPlate = new THREE.Mesh(
    new RoundedBoxGeometry(0.22, 0.035, 0.072, 2, 0.008),
    metalMat
  );
  camTopPlate.position.y = 0.062;
  const camLens = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.07, 28), metalMat);
  camLens.rotation.x = Math.PI / 2;
  camLens.position.set(0.01, -0.005, 0.055);
  const camGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.01, 24),
    makeCrystalGlass('#89a7bf')
  );
  camGlass.rotation.x = Math.PI / 2;
  camGlass.position.set(0.01, -0.005, 0.09);
  cameraGroup.add(camBody, camTopPlate, camLens, camGlass);
  group.add(cameraGroup);

  // Small leaning framed print behind vase
  const miniFrame = new THREE.Group();
  miniFrame.position.set(0.56, -0.48, -0.22);
  miniFrame.rotation.y = -0.26;
  miniFrame.rotation.x = -0.1;
  const mfOuter = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.44, 0.024, 2, 0.006), metalMat);
  const mfArt = new THREE.Mesh(
    new THREE.PlaneGeometry(0.31, 0.39),
    new THREE.MeshStandardMaterial({ map: createArtworkFrameTexture(0), roughness: 0.7 })
  );
  mfArt.position.z = 0.014;
  miniFrame.add(mfOuter, mfArt);
  group.add(miniFrame);

  enableShadows(group);

  return {
    group,
    setAccentColor: (hex: string) => {
      kleinMat.color.set(hex);
    },
    update: (elapsed, _delta, focusFactor, pointerX, pointerY) => {
      const sway = Math.sin(elapsed * 0.25) * (0.08 + focusFactor * 0.06);
      group.rotation.y = sway + pointerX * 0.16;
      group.rotation.x = -pointerY * 0.07;
    },
  };
}

/**
 * 04 / ABOUT: Framed Hand-Drawn Curator Portrait (GitHub Avatar) + Alabaster Sculpture
 */
function createAboutPavilion(
  accentColor: string,
  textures: ArchitecturalTextures,
  avatarUrl?: string
): ExhibitRuntime {
  const group = new THREE.Group();
  const metalMat = makeBrushedMetal(textures);
  const darkMat = makeCharcoalBronze();
  const kleinMat = makeKleinBluePigment(accentColor);
  const stoneMat = makeAlabasterStone();

  // Tilted Museum Portrait Frame Displaying the User's Hand-Drawn GitHub Avatar
  const portraitGroup = new THREE.Group();
  portraitGroup.position.set(-0.14, -0.16, 0.04);
  portraitGroup.rotation.x = -0.14;
  portraitGroup.rotation.y = 0.14;

  const frameStandBase = new THREE.Mesh(
    new RoundedBoxGeometry(0.68, 0.04, 0.42, 3, 0.01),
    darkMat
  );
  frameStandBase.position.set(0, -0.71, -0.02);
  const nameplateBar = new THREE.Mesh(
    new RoundedBoxGeometry(0.32, 0.022, 0.056, 2, 0.005),
    metalMat
  );
  nameplateBar.position.set(0, -0.682, 0.13);
  const nameplateAccent = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.024, 0.058),
    kleinMat
  );
  nameplateAccent.position.set(-0.115, -0.682, 0.13);
  const frameBackProp = new THREE.Mesh(
    new RoundedBoxGeometry(0.08, 0.72, 0.04, 2, 0.008),
    metalMat
  );
  frameBackProp.position.set(0, -0.35, -0.16);
  frameBackProp.rotation.x = 0.38;

  const outerFrame = new THREE.Mesh(
    new RoundedBoxGeometry(0.86, 0.86, 0.052, 3, 0.012),
    metalMat
  );
  const passePartout = new THREE.Mesh(
    new RoundedBoxGeometry(0.76, 0.76, 0.056, 2, 0.004),
    stoneMat
  );

  // Load user's hand-drawn avatar onto the framed canvas
  const portraitMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#ffffff'),
    roughness: 0.65,
    metalness: 0.02,
  });

  if (avatarUrl) {
    const loader = new THREE.TextureLoader();
    loader.load(avatarUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      portraitMat.map = tex;
      portraitMat.needsUpdate = true;
    });
  }

  const portraitCanvas = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.60), portraitMat);
  portraitCanvas.position.z = 0.03;

  portraitGroup.add(outerFrame, passePartout, portraitCanvas);
  group.add(frameStandBase, nameplateBar, nameplateAccent, frameBackProp, portraitGroup);

  // Beside the portrait: Brâncuși-inspired Alabaster Ovoid Sculpture on Tiered Stone Plinth
  const ovoidRiser = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.25, 0.04, 40), stoneMat);
  ovoidRiser.position.set(0.50, -0.875, 0.12);
  const miniPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.16, 40), darkMat);
  miniPlinth.position.set(0.50, -0.78, 0.12);
  const cobaltCollar = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.009, 12, 40), kleinMat);
  cobaltCollar.rotation.x = Math.PI / 2;
  cobaltCollar.position.set(0.50, -0.695, 0.12);

  const ovoidProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.06, 0.02),
    new THREE.Vector2(0.145, 0.16),
    new THREE.Vector2(0.165, 0.34),
    new THREE.Vector2(0.12, 0.54),
    new THREE.Vector2(0.04, 0.64),
    new THREE.Vector2(0, 0.66),
  ];
  const ovoidSculpture = new THREE.Mesh(new THREE.LatheGeometry(ovoidProfile, 48), stoneMat);
  ovoidSculpture.position.set(0.50, -0.64, 0.12);
  ovoidSculpture.rotation.z = -0.08;

  const auraRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.007, 10, 48), metalMat);
  auraRing.position.set(0.50, -0.28, 0.12);
  auraRing.rotation.x = Math.PI * 0.38;

  group.add(ovoidRiser, miniPlinth, cobaltCollar, ovoidSculpture, auraRing);

  enableShadows(group);

  return {
    group,
    setAccentColor: (hex: string) => {
      kleinMat.color.set(hex);
    },
    update: (elapsed, _delta, focusFactor, pointerX, pointerY) => {
      ovoidSculpture.position.y = -0.64 + Math.sin(elapsed * 1.2) * 0.022;
      auraRing.rotation.z = elapsed * (0.35 + focusFactor * 0.25);
      auraRing.rotation.y = Math.sin(elapsed * 0.4) * 0.25;
      group.rotation.y = Math.sin(elapsed * 0.22) * 0.1 + pointerX * 0.15;
      group.rotation.x = -pointerY * 0.06;
    },
  };
}

const PAVILION_FACTORIES: Record<
  PavilionId,
  (accentColor: string, textures: ArchitecturalTextures, avatarUrl?: string) => ExhibitRuntime
> = {
  works: createWorksPavilion,
  notes: createNotesPavilion,
  gallery: createGalleryPavilion,
  about: createAboutPavilion,
};

export function createPavilionRuntime(
  id: PavilionId,
  accentColor: string,
  textures: ArchitecturalTextures,
  avatarUrl?: string
): ExhibitRuntime {
  const factory = PAVILION_FACTORIES[id] || createWorksPavilion;
  return factory(accentColor, textures, avatarUrl);
}
