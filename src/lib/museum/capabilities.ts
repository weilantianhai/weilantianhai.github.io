export interface CapabilityResult {
  canRun3D: boolean;
  reason?: 'no-webgl' | 'reduced-motion';
}

export function detectMuseumCapabilities(): CapabilityResult {
  if (typeof window === 'undefined') {
    return { canRun3D: false, reason: 'no-webgl' };
  }

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return { canRun3D: false, reason: 'reduced-motion' };
  }

  try {
    const testCanvas = document.createElement('canvas');
    const gl =
      testCanvas.getContext('webgl2') ||
      testCanvas.getContext('webgl') ||
      testCanvas.getContext('experimental-webgl');

    if (!gl) {
      return { canRun3D: false, reason: 'no-webgl' };
    }
  } catch {
    return { canRun3D: false, reason: 'no-webgl' };
  }

  return { canRun3D: true };
}

/**
 * Samples frame timings after shader/IBL warmup and degrades cleanly
 * if sustained frame rate drops below acceptable smoothness.
 */
export class FpsGuard {
  private elapsed = 0;
  private frames = 0;
  private sampleTime = 0;
  private triggered = false;
  private readonly warmupSeconds = 3.2;
  private readonly windowSeconds = 2.6;
  private readonly minFps = 14;

  constructor(private readonly onLowFps: () => void) {}

  tick(delta: number): void {
    if (this.triggered || delta > 0.28) return;
    this.elapsed += delta;
    if (this.elapsed < this.warmupSeconds) return;

    this.frames += 1;
    this.sampleTime += delta;

    if (this.sampleTime >= this.windowSeconds) {
      const fps = this.frames / this.sampleTime;
      if (fps < this.minFps) {
        this.triggered = true;
        this.onLowFps();
      } else {
        this.frames = 0;
        this.sampleTime = 0;
      }
    }
  }
}
