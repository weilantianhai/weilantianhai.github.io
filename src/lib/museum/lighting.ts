import * as THREE from 'three';
import type { ThemeMode } from '@/types/index';

export interface ComputedMuseumLighting {
  nightBlend: number;
  sunPosOffset: [number, number, number];
  shaftTilt: number;
  backgroundColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  floorColor: THREE.Color;
  reflectorColor: THREE.Color;
  floorOpacity: number;
  wallColor: THREE.Color;
  columnColor: THREE.Color;
  pedestalColor: THREE.Color;
  metalColor: THREE.Color;
  baseboardColor: THREE.Color;
  ledColor: THREE.Color;
  ledEmissiveColor: THREE.Color;
  ledEmissiveIntensity: number;
  corridorBounceIntensity: number;
  skylightColor: THREE.Color;
  skylightIntensity: number;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  shaftColor: THREE.Color;
  shaftOpacity: number;
  dustColor: THREE.Color;
  dustOpacity: number;
  spotColor: THREE.Color;
  spotIntensity: number;
  pictureLampColor: THREE.Color;
  pictureLampIntensity: number;
  envIntensity: number;
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
}

interface LightingKeyframe {
  hour: number;
  nightBlend: number;
  sunPosOffset: [number, number, number];
  shaftTilt: number;
  backgroundHex: string;
  fogHex: string;
  fogDensity: number;
  floorHex: string;
  reflectorHex: string;
  floorOpacity: number;
  wallHex: string;
  columnHex: string;
  pedestalHex: string;
  metalHex: string;
  baseboardHex: string;
  ledHex: string;
  ledEmissiveHex: string;
  ledEmissiveIntensity: number;
  corridorBounceIntensity: number;
  skylightHex: string;
  skylightIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  rimHex: string;
  rimIntensity: number;
  shaftHex: string;
  shaftOpacity: number;
  dustHex: string;
  dustOpacity: number;
  spotHex: string;
  spotIntensity: number;
  pictureLampHex: string;
  pictureLampIntensity: number;
  envIntensity: number;
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
}

interface ParsedKeyframe extends LightingKeyframe {
  backgroundColor: THREE.Color;
  fogColor: THREE.Color;
  floorColor: THREE.Color;
  reflectorColor: THREE.Color;
  wallColor: THREE.Color;
  columnColor: THREE.Color;
  pedestalColor: THREE.Color;
  metalColor: THREE.Color;
  baseboardColor: THREE.Color;
  ledColor: THREE.Color;
  ledEmissiveColor: THREE.Color;
  skylightColor: THREE.Color;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  rimColor: THREE.Color;
  shaftColor: THREE.Color;
  dustColor: THREE.Color;
  spotColor: THREE.Color;
  pictureLampColor: THREE.Color;
}

// Consistent physical white plaster & honed limestone material albedos in swiss-light across all 24h
const LIGHT_GALLERY_SURFACES = {
  floorHex: '#e3ded5',
  reflectorHex: '#928a7f',
  floorOpacity: 1.0,
  wallHex: '#ede9e1',
  columnHex: '#e3ded4',
  pedestalHex: '#f4f1ea',
  metalHex: '#bfb4a2',
  baseboardHex: '#bab3a7',
} as const;

const NIGHT_INDOOR_BASE: Omit<LightingKeyframe, 'hour'> = {
  nightBlend: 1.0,
  sunPosOffset: [-1.4, 5.8, 3.2],
  shaftTilt: -0.08,
  backgroundHex: '#2f2a26',
  fogHex: '#2f2a26',
  fogDensity: 0.03,
  ...LIGHT_GALLERY_SURFACES,
  reflectorHex: '#7d7468',
  metalHex: '#c4b69e',
  baseboardHex: '#b3aba0',
  ledHex: '#fff0d4',
  ledEmissiveHex: '#ffd292',
  ledEmissiveIntensity: 2.15,
  corridorBounceIntensity: 3.1,
  skylightHex: '#ffd496',
  skylightIntensity: 1.95,
  hemiSkyHex: '#435573',
  hemiGroundHex: '#705c47',
  hemiIntensity: 0.32,
  rimHex: '#6b86ab',
  rimIntensity: 0.35,
  shaftHex: '#ffd8a0',
  shaftOpacity: 0.025,
  dustHex: '#ecc689',
  dustOpacity: 0.88,
  spotHex: '#ffcf8c',
  spotIntensity: 4.1,
  pictureLampHex: '#ffd294',
  pictureLampIntensity: 3.4,
  envIntensity: 0.2,
  exposure: 0.98,
  bloomStrength: 0.1,
  bloomThreshold: 1.06,
};

const KEYFRAMES_RAW: LightingKeyframe[] = [
  { ...NIGHT_INDOOR_BASE, hour: 0.0 },
  { ...NIGHT_INDOOR_BASE, hour: 5.2 },
  {
    hour: 6.5,
    nightBlend: 0.0,
    sunPosOffset: [11.5, 8.2, 4.5],
    shaftTilt: 0.44,
    backgroundHex: '#e6ddd3',
    fogHex: '#e6ddd3',
    fogDensity: 0.026,
    ...LIGHT_GALLERY_SURFACES,
    ledHex: '#fff4e2',
    ledEmissiveHex: '#ffe3bd',
    ledEmissiveIntensity: 0.55,
    corridorBounceIntensity: 0.0,
    skylightHex: '#ffc68c',
    skylightIntensity: 3.35,
    hemiSkyHex: '#78a2d4',
    hemiGroundHex: '#534d58',
    hemiIntensity: 0.3,
    rimHex: '#8eb4dc',
    rimIntensity: 0.34,
    shaftHex: '#ffddb8',
    shaftOpacity: 0.14,
    dustHex: '#8a725a',
    dustOpacity: 0.74,
    spotHex: '#ffdfb8',
    spotIntensity: 0.65,
    pictureLampHex: '#ffd7a3',
    pictureLampIntensity: 0.35,
    envIntensity: 0.24,
    exposure: 0.94,
    bloomStrength: 0.05,
    bloomThreshold: 1.2,
  },
  {
    hour: 9.0,
    nightBlend: 0.0,
    sunPosOffset: [6.8, 12.2, 3.6],
    shaftTilt: 0.26,
    backgroundHex: '#e8e4dc',
    fogHex: '#e8e4dc',
    fogDensity: 0.025,
    ...LIGHT_GALLERY_SURFACES,
    ledHex: '#fff6e8',
    ledEmissiveHex: '#fff1d9',
    ledEmissiveIntensity: 0.45,
    corridorBounceIntensity: 0.0,
    skylightHex: '#ffefd4',
    skylightIntensity: 3.45,
    hemiSkyHex: '#b8cfe8',
    hemiGroundHex: '#70685f',
    hemiIntensity: 0.32,
    rimHex: '#cce0f2',
    rimIntensity: 0.26,
    shaftHex: '#faf0e0',
    shaftOpacity: 0.1,
    dustHex: '#7d7367',
    dustOpacity: 0.7,
    spotHex: '#fff2de',
    spotIntensity: 0.45,
    pictureLampHex: '#ffe4be',
    pictureLampIntensity: 0.2,
    envIntensity: 0.26,
    exposure: 0.95,
    bloomStrength: 0.04,
    bloomThreshold: 1.25,
  },
  {
    hour: 12.5,
    nightBlend: 0.0,
    sunPosOffset: [1.2, 15.2, 2.6],
    shaftTilt: 0.04,
    backgroundHex: '#e9e7e2',
    fogHex: '#e9e7e2',
    fogDensity: 0.025,
    ...LIGHT_GALLERY_SURFACES,
    ledHex: '#fff9f0',
    ledEmissiveHex: '#fff6e8',
    ledEmissiveIntensity: 0.4,
    corridorBounceIntensity: 0.0,
    skylightHex: '#f4f8ff',
    skylightIntensity: 3.55,
    hemiSkyHex: '#d0deee',
    hemiGroundHex: '#78726a',
    hemiIntensity: 0.34,
    rimHex: '#dbe6f2',
    rimIntensity: 0.24,
    shaftHex: '#f2f6fc',
    shaftOpacity: 0.08,
    dustHex: '#767067',
    dustOpacity: 0.68,
    spotHex: '#fff8ef',
    spotIntensity: 0.38,
    pictureLampHex: '#ffeed6',
    pictureLampIntensity: 0.15,
    envIntensity: 0.28,
    exposure: 0.95,
    bloomStrength: 0.035,
    bloomThreshold: 1.28,
  },
  {
    hour: 15.5,
    nightBlend: 0.0,
    sunPosOffset: [-6.8, 11.4, 3.8],
    shaftTilt: -0.26,
    backgroundHex: '#e7dfd3',
    fogHex: '#e7dfd3',
    fogDensity: 0.026,
    ...LIGHT_GALLERY_SURFACES,
    ledHex: '#fff3df',
    ledEmissiveHex: '#ffe5be',
    ledEmissiveIntensity: 0.65,
    corridorBounceIntensity: 0.0,
    skylightHex: '#ffdb9c',
    skylightIntensity: 3.4,
    hemiSkyHex: '#99b4d4',
    hemiGroundHex: '#6b5f54',
    hemiIntensity: 0.3,
    rimHex: '#b2c8e0',
    rimIntensity: 0.28,
    shaftHex: '#ffe5be',
    shaftOpacity: 0.12,
    dustHex: '#877560',
    dustOpacity: 0.72,
    spotHex: '#ffe6c0',
    spotIntensity: 0.58,
    pictureLampHex: '#ffdca8',
    pictureLampIntensity: 0.28,
    envIntensity: 0.25,
    exposure: 0.94,
    bloomStrength: 0.05,
    bloomThreshold: 1.2,
  },
  {
    hour: 17.6,
    nightBlend: 0.0,
    sunPosOffset: [-11.8, 7.0, 4.4],
    shaftTilt: -0.44,
    backgroundHex: '#d8c8ba',
    fogHex: '#d8c8ba',
    fogDensity: 0.028,
    ...LIGHT_GALLERY_SURFACES,
    ledHex: '#ffe9c8',
    ledEmissiveHex: '#ffd194',
    ledEmissiveIntensity: 1.35,
    corridorBounceIntensity: 0.95,
    skylightHex: '#ff8636',
    skylightIntensity: 3.45,
    hemiSkyHex: '#506694',
    hemiGroundHex: '#44373c',
    hemiIntensity: 0.27,
    rimHex: '#6c84b6',
    rimIntensity: 0.38,
    shaftHex: '#ffa559',
    shaftOpacity: 0.17,
    dustHex: '#c87f3c',
    dustOpacity: 0.82,
    spotHex: '#ffd094',
    spotIntensity: 1.65,
    pictureLampHex: '#ffd08f',
    pictureLampIntensity: 1.15,
    envIntensity: 0.22,
    exposure: 0.93,
    bloomStrength: 0.075,
    bloomThreshold: 1.12,
  },
  {
    hour: 18.8,
    nightBlend: 0.7,
    sunPosOffset: [-3.2, 6.2, 3.2],
    shaftTilt: -0.22,
    backgroundHex: '#4b4540',
    fogHex: '#4b4540',
    fogDensity: 0.029,
    ...LIGHT_GALLERY_SURFACES,
    reflectorHex: '#847a6e',
    ledHex: '#ffedd0',
    ledEmissiveHex: '#ffd08c',
    ledEmissiveIntensity: 1.75,
    corridorBounceIntensity: 2.1,
    skylightHex: '#ffbe82',
    skylightIntensity: 2.25,
    hemiSkyHex: '#4b5f85',
    hemiGroundHex: '#635140',
    hemiIntensity: 0.29,
    rimHex: '#5c78a6',
    rimIntensity: 0.4,
    shaftHex: '#8aa2ca',
    shaftOpacity: 0.05,
    dustHex: '#e4be86',
    dustOpacity: 0.84,
    spotHex: '#ffcb88',
    spotIntensity: 3.05,
    pictureLampHex: '#ffcf8e',
    pictureLampIntensity: 2.45,
    envIntensity: 0.21,
    exposure: 0.96,
    bloomStrength: 0.088,
    bloomThreshold: 1.1,
  },
  { ...NIGHT_INDOOR_BASE, hour: 19.6 },
  { ...NIGHT_INDOOR_BASE, hour: 24.0 },
];

const KEYFRAMES: ParsedKeyframe[] = KEYFRAMES_RAW.map((k) => ({
  ...k,
  backgroundColor: new THREE.Color(k.backgroundHex),
  fogColor: new THREE.Color(k.fogHex),
  floorColor: new THREE.Color(k.floorHex),
  reflectorColor: new THREE.Color(k.reflectorHex),
  wallColor: new THREE.Color(k.wallHex),
  columnColor: new THREE.Color(k.columnHex),
  pedestalColor: new THREE.Color(k.pedestalHex),
  metalColor: new THREE.Color(k.metalHex),
  baseboardColor: new THREE.Color(k.baseboardHex),
  ledColor: new THREE.Color(k.ledHex),
  ledEmissiveColor: new THREE.Color(k.ledEmissiveHex),
  skylightColor: new THREE.Color(k.skylightHex),
  hemiSkyColor: new THREE.Color(k.hemiSkyHex),
  hemiGroundColor: new THREE.Color(k.hemiGroundHex),
  rimColor: new THREE.Color(k.rimHex),
  shaftColor: new THREE.Color(k.shaftHex),
  dustColor: new THREE.Color(k.dustHex),
  spotColor: new THREE.Color(k.spotHex),
  pictureLampColor: new THREE.Color(k.pictureLampHex),
}));

const DARK_STUDIO_COLORS = {
  background: new THREE.Color('#161c25'),
  fog: new THREE.Color('#161c25'),
  fogDensity: 0.031,
  floor: new THREE.Color('#1d242c'),
  reflector: new THREE.Color('#181e26'),
  floorOpacity: 1.0,
  wall: new THREE.Color('#202831'),
  column: new THREE.Color('#262f3a'),
  pedestal: new THREE.Color('#2b3542'),
  baseboard: new THREE.Color('#2d3640'),
  hemiSky: new THREE.Color('#253345'),
  hemiGround: new THREE.Color('#1a1510'),
  hemiIntensity: 0.28,
  skylightIntensity: 2.75,
  spotIntensity: 4.1,
  pictureLampIntensity: 2.9,
  corridorBounceIntensity: 1.8,
};

const DARK_STUDIO_RIM_MORNING = new THREE.Color('#6f8eb5');
const DARK_STUDIO_RIM_DUSK = new THREE.Color('#8f705b');
const DARK_STUDIO_RIM_NIGHT = new THREE.Color('#4a6384');

function smoothstep01(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export { getLightingMoodLabel } from './lighting-mood';

export function computeMuseumLighting(hour: number, mode: ThemeMode): ComputedMuseumLighting {
  const h = Math.max(0, Math.min(24, hour));

  let left = KEYFRAMES[0];
  let right = KEYFRAMES[KEYFRAMES.length - 1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (h >= KEYFRAMES[i].hour && h <= KEYFRAMES[i + 1].hour) {
      left = KEYFRAMES[i];
      right = KEYFRAMES[i + 1];
      break;
    }
  }

  const span = Math.max(0.0001, right.hour - left.hour);
  const t = smoothstep01((h - left.hour) / span);

  const result: ComputedMuseumLighting = {
    nightBlend: lerpNum(left.nightBlend, right.nightBlend, t),
    sunPosOffset: [
      lerpNum(left.sunPosOffset[0], right.sunPosOffset[0], t),
      lerpNum(left.sunPosOffset[1], right.sunPosOffset[1], t),
      lerpNum(left.sunPosOffset[2], right.sunPosOffset[2], t),
    ],
    shaftTilt: lerpNum(left.shaftTilt, right.shaftTilt, t),
    backgroundColor: left.backgroundColor.clone().lerp(right.backgroundColor, t),
    fogColor: left.fogColor.clone().lerp(right.fogColor, t),
    fogDensity: lerpNum(left.fogDensity, right.fogDensity, t),
    floorColor: left.floorColor.clone().lerp(right.floorColor, t),
    reflectorColor: left.reflectorColor.clone().lerp(right.reflectorColor, t),
    floorOpacity: lerpNum(left.floorOpacity, right.floorOpacity, t),
    wallColor: left.wallColor.clone().lerp(right.wallColor, t),
    columnColor: left.columnColor.clone().lerp(right.columnColor, t),
    pedestalColor: left.pedestalColor.clone().lerp(right.pedestalColor, t),
    metalColor: left.metalColor.clone().lerp(right.metalColor, t),
    baseboardColor: left.baseboardColor.clone().lerp(right.baseboardColor, t),
    ledColor: left.ledColor.clone().lerp(right.ledColor, t),
    ledEmissiveColor: left.ledEmissiveColor.clone().lerp(right.ledEmissiveColor, t),
    ledEmissiveIntensity: lerpNum(left.ledEmissiveIntensity, right.ledEmissiveIntensity, t),
    corridorBounceIntensity: lerpNum(left.corridorBounceIntensity, right.corridorBounceIntensity, t),
    skylightColor: left.skylightColor.clone().lerp(right.skylightColor, t),
    skylightIntensity: lerpNum(left.skylightIntensity, right.skylightIntensity, t),
    hemiSkyColor: left.hemiSkyColor.clone().lerp(right.hemiSkyColor, t),
    hemiGroundColor: left.hemiGroundColor.clone().lerp(right.hemiGroundColor, t),
    hemiIntensity: lerpNum(left.hemiIntensity, right.hemiIntensity, t),
    rimColor: left.rimColor.clone().lerp(right.rimColor, t),
    rimIntensity: lerpNum(left.rimIntensity, right.rimIntensity, t),
    shaftColor: left.shaftColor.clone().lerp(right.shaftColor, t),
    shaftOpacity: lerpNum(left.shaftOpacity, right.shaftOpacity, t),
    dustColor: left.dustColor.clone().lerp(right.dustColor, t),
    dustOpacity: lerpNum(left.dustOpacity, right.dustOpacity, t),
    spotColor: left.spotColor.clone().lerp(right.spotColor, t),
    spotIntensity: lerpNum(left.spotIntensity, right.spotIntensity, t),
    pictureLampColor: left.pictureLampColor.clone().lerp(right.pictureLampColor, t),
    pictureLampIntensity: lerpNum(left.pictureLampIntensity, right.pictureLampIntensity, t),
    envIntensity: lerpNum(left.envIntensity, right.envIntensity, t),
    exposure: lerpNum(left.exposure, right.exposure, t),
    bloomStrength: lerpNum(left.bloomStrength, right.bloomStrength, t),
    bloomThreshold: lerpNum(left.bloomThreshold, right.bloomThreshold, t),
  };

  if (mode === 'blueprint-dark') {
    const nightFrame = KEYFRAMES[0];
    const studioRim =
      h >= 5.5 && h < 14
        ? DARK_STUDIO_RIM_MORNING
        : h >= 14 && h < 19
          ? DARK_STUDIO_RIM_DUSK
          : DARK_STUDIO_RIM_NIGHT;

    result.nightBlend = 1.0;
    result.backgroundColor.copy(DARK_STUDIO_COLORS.background);
    result.fogColor.copy(DARK_STUDIO_COLORS.fog);
    result.fogDensity = DARK_STUDIO_COLORS.fogDensity;
    result.floorColor.copy(DARK_STUDIO_COLORS.floor);
    result.reflectorColor.copy(DARK_STUDIO_COLORS.reflector);
    result.floorOpacity = DARK_STUDIO_COLORS.floorOpacity;
    result.wallColor.copy(DARK_STUDIO_COLORS.wall);
    result.columnColor.copy(DARK_STUDIO_COLORS.column);
    result.pedestalColor.copy(DARK_STUDIO_COLORS.pedestal);
    result.metalColor.copy(nightFrame.metalColor);
    result.baseboardColor.copy(DARK_STUDIO_COLORS.baseboard);
    result.ledColor.copy(nightFrame.ledColor);
    result.ledEmissiveColor.copy(nightFrame.ledEmissiveColor);
    result.ledEmissiveIntensity = nightFrame.ledEmissiveIntensity;
    result.corridorBounceIntensity = DARK_STUDIO_COLORS.corridorBounceIntensity;
    result.hemiSkyColor.copy(DARK_STUDIO_COLORS.hemiSky).lerp(studioRim, 0.22);
    result.hemiGroundColor.copy(DARK_STUDIO_COLORS.hemiGround);
    result.hemiIntensity = DARK_STUDIO_COLORS.hemiIntensity;
    result.rimColor.copy(studioRim).lerp(result.rimColor, 0.35);
    result.rimIntensity = 0.48;
    result.dustColor.copy(nightFrame.dustColor);
    result.dustOpacity = nightFrame.dustOpacity;
    result.spotColor.copy(nightFrame.spotColor);
    result.spotIntensity = DARK_STUDIO_COLORS.spotIntensity;
    result.pictureLampColor.copy(nightFrame.pictureLampColor);
    result.pictureLampIntensity = DARK_STUDIO_COLORS.pictureLampIntensity;
    result.envIntensity = 0.22;
    result.exposure = 0.96;
    result.bloomStrength = nightFrame.bloomStrength;
    result.bloomThreshold = nightFrame.bloomThreshold;

    const dayBiasX = ((h - 12) / 12) * 0.45;
    result.sunPosOffset = [
      nightFrame.sunPosOffset[0] + dayBiasX,
      nightFrame.sunPosOffset[1],
      nightFrame.sunPosOffset[2],
    ];
    result.skylightColor.copy(nightFrame.skylightColor).lerp(left.skylightColor, 0.14);
    result.skylightIntensity = DARK_STUDIO_COLORS.skylightIntensity;
    result.shaftOpacity = Math.max(0.025, result.shaftOpacity * 0.25);
  }

  return result;
}
