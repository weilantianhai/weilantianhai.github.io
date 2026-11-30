import type * as THREE from 'three';
import type { PavilionId, ThemeMode } from '@/types/index';

export interface MuseumPavilionInput {
  id: PavilionId;
  indexNo: string;
  code: string;
  title: string;
  subtitle: string;
  accentColor: string;
}

export interface ExhibitRuntime {
  group: THREE.Group;
  setAccentColor?: (hex: string) => void;
  update: (
    elapsed: number,
    delta: number,
    focusFactor: number,
    pointerX: number,
    pointerY: number
  ) => void;
}

export interface MuseumThemePalette {
  mode: ThemeMode;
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
  cobaltHex: string;
  ledStripHex: string;
  skylightColorHex: string;
  skylightIntensity: number;
  rimLightHex: string;
  rimIntensity: number;
  hemiSkyHex: string;
  hemiGroundHex: string;
  hemiIntensity: number;
  shaftHex: string;
  shaftOpacity: number;
  dustHex: string;
  dustOpacity: number;
  spotIntensity: number;
  envIntensity: number;
  exposure: number;
  bloomStrength: number;
  bloomThreshold: number;
}

export interface AnchorFrameData {
  index: number;
  anchorX: number;
  anchorY: number;
  targetX: number;
  targetY: number;
  scale: number;
  opacity: number;
  visible: boolean;
  attachSide?: 'left' | 'right';
}

export interface MuseumStateSnapshot {
  activeIndex: number;
  mode: 'walk' | 'focus';
  hoveredIndex: number | null;
}

export interface MuseumOptions {
  canvas: HTMLCanvasElement;
  pavilions: MuseumPavilionInput[];
  initialTheme: ThemeMode;
  initialSunHour?: number;
  avatarUrl?: string;
  onStateChange: (snapshot: MuseumStateSnapshot) => void;
  onAnchorFrame?: (frames: AnchorFrameData[]) => void;
  onFirstFrame?: () => void;
  onInspect: (index: number) => void;
  onDragInteract?: () => void;
  onAutoTourStop?: () => void;
  onTelemetryFrame?: (telemetry: { activeIndex: number; cameraX: number; sunHour: number }) => void;
  onDegradeTo2D: () => void;
}
