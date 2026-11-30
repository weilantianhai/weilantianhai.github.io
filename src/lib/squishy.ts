import { ensureIosPlaybackSession, unlockIosSilentModePlayback } from '@/lib/ambient-audio';
import { getTheme, onThemeChange } from '@/lib/theme';
import type { ThemeMode } from '@/types/index';
import { getBeijingDateKey } from '@/utils/date';

const SOUND_KEY = 'lightning-squish-sound';
const WANDER_KEY = 'lightning-pet-wander';
const HIDDEN_KEY = 'lightning-pet-hidden';
const COUNT_PREFIX = 'lightning-squish-count-';

export interface SquishyPetMountOptions {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  bubbleEl?: HTMLElement | null;
  countEl: HTMLElement;
  wanderBtn: HTMLButtonElement;
  soundBtn: HTMLButtonElement;
  hideBtn: HTMLButtonElement;
  summonBtn: HTMLButtonElement;
}

type PetState = 'idle' | 'hop' | 'drag' | 'fall' | 'sleep';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  kind: 'spark' | 'heart' | 'zzz';
}

const MILESTONE_MESSAGES: Record<number, string> = {
  10: '手感极佳 ✨',
  25: '灵感涌现 ✦',
  50: '解压大师 ◈',
  100: '馆藏级捏捏 ★',
};

const IDLE_CHATTER = [
  '今天天光刚好 ✨',
  '要一起听《使一颗心免于哀伤》吗 ♪',
  '拖拽我可以满屏玩哦~',
  '双击我还会翻跟头！',
  '逛累了就戳戳我吧 🐾',
];

export function mountSquishyPet({
  root,
  canvas,
  bubbleEl,
  countEl,
  wanderBtn,
  soundBtn,
  hideBtn,
  summonBtn,
}: SquishyPetMountOptions): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const size = 92;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = size * dpr;
  canvas.height = size * dpr;
  canvas.style.width = `${size}px`;
  canvas.style.height = `${size}px`;

  const getCountKey = () => `${COUNT_PREFIX}${getBeijingDateKey()}`;
  const loadCount = (): number => {
    try {
      const val = Number(localStorage.getItem(getCountKey()) || '0');
      return Number.isFinite(val) ? val : 0;
    } catch {
      return 0;
    }
  };
  const saveCount = (n: number) => {
    try {
      localStorage.setItem(getCountKey(), String(n));
    } catch {
      // ignore
    }
  };

  let count = loadCount();
  countEl.textContent = String(count);

  let soundEnabled = false;
  let wanderingEnabled = true;
  let petHidden = false;
  try {
    soundEnabled = localStorage.getItem(SOUND_KEY) === 'true';
    wanderingEnabled = localStorage.getItem(WANDER_KEY) !== 'false';
    petHidden = localStorage.getItem(HIDDEN_KEY) === 'true';
  } catch {
    soundEnabled = false;
    wanderingEnabled = true;
    petHidden = false;
  }

  let audioCtx: AudioContext | null = null;
  const syncSoundButton = () => {
    soundBtn.dataset.muted = soundEnabled ? 'false' : 'true';
    soundBtn.setAttribute('aria-pressed', soundEnabled ? 'true' : 'false');
    soundBtn.title = soundEnabled ? '关闭桌宠软萌音效' : '开启桌宠软萌音效（当前静音）';
  };
  const syncWanderButton = () => {
    wanderBtn.dataset.wandering = wanderingEnabled ? 'true' : 'false';
    wanderBtn.setAttribute('aria-pressed', wanderingEnabled ? 'true' : 'false');
    wanderBtn.title = wanderingEnabled ? '散步中 · 点击定点休息' : '定点休息中 · 点击自由散步';
  };
  const syncHiddenState = () => {
    root.classList.toggle('hidden', petHidden);
    summonBtn.classList.toggle('hidden', !petHidden);
  };
  syncSoundButton();
  syncWanderButton();
  syncHiddenState();

  const playSquishSound = (kind: 'down' | 'up' | 'land') => {
    if (!soundEnabled) return;
    try {
      ensureIosPlaybackSession();
      void unlockIosSilentModePlayback();
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state !== 'running') {
        void audioCtx.resume();
      }
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = kind === 'down' ? 'sine' : 'triangle';

      if (kind === 'down') {
        osc.frequency.setValueAtTime(360, now);
        osc.frequency.exponentialRampToValueAtTime(210, now + 0.085);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.075, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      } else if (kind === 'land') {
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(340, now + 0.07);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.055, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      } else {
        osc.frequency.setValueAtTime(280, now);
        osc.frequency.exponentialRampToValueAtTime(540, now + 0.095);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.065, now + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      }

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    } catch {
      // ignore audio errors
    }
  };

  let bubbleTimer: number | null = null;
  const showBubble = (text: string, duration = 2200) => {
    if (!bubbleEl || petHidden) return;
    bubbleEl.textContent = text;
    bubbleEl.classList.remove('opacity-0', 'translate-y-1');
    bubbleEl.classList.add('opacity-100', 'translate-y-0');
    if (bubbleTimer !== null) window.clearTimeout(bubbleTimer);
    bubbleTimer = window.setTimeout(() => {
      bubbleEl.classList.add('opacity-0', 'translate-y-1');
      bubbleEl.classList.remove('opacity-100', 'translate-y-0');
    }, duration);
  };

  // Screen-space physics & behavior state
  const getFloorY = () => Math.max(40, window.innerHeight - 108);
  const getBoundsX = () => {
    const min = window.innerWidth >= 768 ? 240 : 12;
    const max = Math.max(min + 20, window.innerWidth - 114);
    return { min, max };
  };

  let posX = Math.max(12, window.innerWidth - 116);
  let posY = getFloorY();
  let vx = 0;
  let vy = 0;

  let petState: PetState = 'idle';
  let idleElapsed = 0;
  let nextHopIn = 4.5 + Math.random() * 5;
  let hopTargetX = posX;
  let zzzTimer = 0;

  // Eye-tracking & blinking
  let lookX = 0;
  let lookY = 0;
  let pointerScreenX = posX + size * 0.5;
  let pointerScreenY = posY + size * 0.5;
  let blinkElapsed = 0;
  let nextBlinkAt = 3.2 + Math.random() * 2.5;
  let isBlinking = false;

  // Squash-stretch spring & spin
  let scaleX = 1;
  let scaleY = 1;
  let velSX = 0;
  let velSY = 0;
  let targetSX = 1;
  let targetSY = 1;
  let tiltAngle = 0;
  let flipRemaining = 0;
  let flipAngle = 0;
  let ripple = 0;

  // Dragging state
  let isPointerDown = false;
  let isDragging = false;
  let downClientX = 0;
  let downClientY = 0;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let dragSampleVX = 0;
  let dragSampleVY = 0;

  let currentTheme: ThemeMode = getTheme();
  const particles: Particle[] = [];
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const spawnBurst = (kind: 'spark' | 'heart', qty = 6) => {
    for (let i = 0; i < qty; i++) {
      const angle = (Math.PI * 2 * i) / qty + (Math.random() - 0.5) * 0.45;
      const speed = 28 + Math.random() * 26;
      particles.push({
        x: size * 0.5 + Math.cos(angle) * 14,
        y: size * 0.52 + Math.sin(angle) * 12,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 14,
        life: kind === 'heart' ? 0.72 : 0.48,
        maxLife: kind === 'heart' ? 0.72 : 0.48,
        radius: kind === 'heart' ? 3.2 : 1.7 + Math.random() * 1.4,
        kind,
      });
    }
  };

  const stopThemeListen = onThemeChange((theme) => {
    currentTheme = theme;
  });

  soundBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    soundEnabled = !soundEnabled;
    try {
      localStorage.setItem(SOUND_KEY, String(soundEnabled));
    } catch {}
    syncSoundButton();
    if (soundEnabled) playSquishSound('up');
  });

  wanderBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    wanderingEnabled = !wanderingEnabled;
    try {
      localStorage.setItem(WANDER_KEY, String(wanderingEnabled));
    } catch {}
    syncWanderButton();
    if (!wanderingEnabled && petState === 'hop') {
      petState = 'idle';
      vx = 0;
    }
    showBubble(wanderingEnabled ? '出去溜达咯 🐾' : '乖乖待在这里', 1800);
  });

  hideBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    petHidden = true;
    try {
      localStorage.setItem(HIDDEN_KEY, 'true');
    } catch {}
    syncHiddenState();
  });

  summonBtn.addEventListener('click', () => {
    petHidden = false;
    try {
      localStorage.setItem(HIDDEN_KEY, 'false');
    } catch {}
    const { min, max } = getBoundsX();
    posX = Math.max(min, Math.min(max, window.innerWidth - 116));
    posY = getFloorY();
    vx = 0;
    vy = -220;
    petState = 'fall';
    syncHiddenState();
    showBubble('我又回来啦 ✨', 2000);
  });

  const onWindowPointerMove = (e: PointerEvent) => {
    pointerScreenX = e.clientX;
    pointerScreenY = e.clientY;
  };
  window.addEventListener('pointermove', onWindowPointerMove, { passive: true });

  const onCanvasPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    isPointerDown = true;
    isDragging = false;
    idleElapsed = 0;
    if (petState === 'sleep') petState = 'idle';

    downClientX = e.clientX;
    downClientY = e.clientY;
    dragOffsetX = e.clientX - posX;
    dragOffsetY = e.clientY - posY;
    dragSampleVX = 0;
    dragSampleVY = 0;
    canvas.setPointerCapture(e.pointerId);

    targetSX = 1.24;
    targetSY = 0.74;
    ripple = 1;
    playSquishSound('down');
  };

  const onCanvasPointerMove = (e: PointerEvent) => {
    if (!isPointerDown) return;
    e.stopPropagation();
    const movedDist = Math.hypot(e.clientX - downClientX, e.clientY - downClientY);
    if (!isDragging && movedDist > 6) {
      isDragging = true;
      petState = 'drag';
      vx = 0;
      vy = 0;
      targetSX = 0.88;
      targetSY = 1.18;
      showBubble('哎呀被拎起来啦~', 1800);
    }
    if (isDragging) {
      const nextX = Math.max(0, Math.min(window.innerWidth - size, e.clientX - dragOffsetX));
      const nextY = Math.max(0, Math.min(getFloorY() + 8, e.clientY - dragOffsetY));
      dragSampleVX = (nextX - posX) * 28;
      dragSampleVY = (nextY - posY) * 28;
      posX = nextX;
      posY = nextY;
      tiltAngle = Math.max(-0.34, Math.min(0.34, dragSampleVX * 0.0005));
    }
  };

  const onCanvasPointerUp = (e: PointerEvent) => {
    if (!isPointerDown) return;
    e.stopPropagation();
    isPointerDown = false;
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    if (isDragging) {
      isDragging = false;
      petState = 'fall';
      vx = Math.max(-680, Math.min(680, dragSampleVX * 0.45));
      vy = Math.max(-540, Math.min(460, dragSampleVY * 0.45));
      targetSX = 1;
      targetSY = 1;
      return;
    }

    // Short click tap = joyful squish!
    velSX -= 3.2;
    velSY += 3.9;
    targetSX = 1;
    targetSY = 1;
    count += 1;
    countEl.textContent = String(count);
    saveCount(count);
    spawnBurst('spark', 5);
    spawnBurst('heart', 2);
    playSquishSound('up');

    const milestone = MILESTONE_MESSAGES[count];
    if (milestone) {
      showBubble(`${count} · ${milestone}`, 2400);
    } else if (Math.random() < 0.28) {
      showBubble(IDLE_CHATTER[Math.floor(Math.random() * IDLE_CHATTER.length)], 2000);
    }
  };

  const onDblClick = () => {
    if (petHidden || isDragging) return;
    flipRemaining = Math.PI * 2;
    flipAngle = 0;
    vy = -260;
    petState = 'fall';
    spawnBurst('spark', 8);
    showBubble('转个圈圈 ✦', 1800);
  };

  const onResize = () => {
    const floor = getFloorY();
    const { min, max } = getBoundsX();
    posX = Math.max(min, Math.min(max, posX));
    if (posY > floor || petState === 'idle' || petState === 'sleep') {
      posY = floor;
    }
  };

  canvas.addEventListener('pointerdown', onCanvasPointerDown);
  canvas.addEventListener('pointermove', onCanvasPointerMove);
  canvas.addEventListener('pointerup', onCanvasPointerUp);
  canvas.addEventListener('pointercancel', onCanvasPointerUp);
  canvas.addEventListener('click', (e) => e.stopPropagation());
  canvas.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    onDblClick();
  });
  window.addEventListener('resize', onResize);

  // Brief greeting after mount
  const helloTimer = window.setTimeout(() => {
    if (!petHidden) showBubble('拖我可以满屏走哦 🐾', 2400);
  }, 1600);

  let rafId = 0;
  let lastTime = performance.now();

  const tick = (now: number) => {
    const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (!petHidden) {
      const floorY = getFloorY();
      const { min: minX, max: maxX } = getBoundsX();

      // State updates
      if (petState === 'idle') {
        idleElapsed += dt;
        if (idleElapsed > 32) {
          petState = 'sleep';
          showBubble('Zzz… 晚安呼呼', 1800);
        } else if (wanderingEnabled && !prefersReducedMotion && idleElapsed > nextHopIn) {
          petState = 'hop';
          const span = 90 + Math.random() * 110;
          const dir = posX <= minX + 60 ? 1 : posX >= maxX - 60 ? -1 : Math.random() < 0.5 ? -1 : 1;
          hopTargetX = Math.max(minX, Math.min(maxX, posX + dir * span));
          vx = (hopTargetX > posX ? 1 : -1) * 78;
          vy = -210;
        }
      } else if (petState === 'hop') {
        posX += vx * dt;
        vy += 1250 * dt;
        posY += vy * dt;

        if (posY >= floorY) {
          posY = floorY;
          const distLeft = Math.abs(hopTargetX - posX);
          if (distLeft < 14 || posX <= minX || posX >= maxX) {
            posX = Math.max(minX, Math.min(maxX, posX));
            vx = 0;
            vy = 0;
            petState = 'idle';
            idleElapsed = 0;
            nextHopIn = 5.5 + Math.random() * 6.5;
            velSY -= 1.6;
            velSX += 1.4;
          } else {
            // Next mini hop toward target
            vy = -195;
            velSY += 1.2;
          }
        }
      } else if (petState === 'fall') {
        vy += 1650 * dt;
        posX += vx * dt;
        posY += vy * dt;

        if (posX <= 6) {
          posX = 6;
          vx = Math.abs(vx) * 0.6;
        } else if (posX >= window.innerWidth - size - 6) {
          posX = window.innerWidth - size - 6;
          vx = -Math.abs(vx) * 0.6;
        }

        tiltAngle *= Math.exp(-8 * dt);

        if (posY >= floorY) {
          posY = floorY;
          if (Math.abs(vy) > 320) {
            vy = -Math.abs(vy) * 0.32;
            vx *= 0.68;
            velSX += 2.6;
            velSY -= 2.8;
            spawnBurst('spark', 4);
            playSquishSound('land');
          } else {
            vy = 0;
            vx = 0;
            tiltAngle = 0;
            petState = 'idle';
            idleElapsed = 0;
            nextHopIn = 5 + Math.random() * 5;
          }
        }
      } else if (petState === 'sleep') {
        zzzTimer += dt;
        if (zzzTimer > 1.35) {
          zzzTimer = 0;
          particles.push({
            x: size * 0.65,
            y: size * 0.3,
            vx: 6,
            vy: -16,
            life: 1.4,
            maxLife: 1.4,
            radius: 10,
            kind: 'zzz',
          });
        }
      }

      if (petState !== 'drag' && petState !== 'fall') {
        tiltAngle *= Math.exp(-10 * dt);
      }

      // Spin flip animation
      if (flipRemaining > 0) {
        const dFlip = Math.min(flipRemaining, 11.5 * dt);
        flipRemaining -= dFlip;
        flipAngle += dFlip;
        if (flipRemaining <= 0) {
          flipRemaining = 0;
          flipAngle = 0;
        }
      }

      // Blink timer
      blinkElapsed += dt;
      if (blinkElapsed >= nextBlinkAt) {
        isBlinking = true;
        if (blinkElapsed >= nextBlinkAt + 0.14) {
          isBlinking = false;
          blinkElapsed = 0;
          nextBlinkAt = 3.0 + Math.random() * 3.4;
        }
      }

      // Eye tracking toward cursor
      const centerX = posX + size * 0.5;
      const centerY = posY + size * 0.54;
      const dx = pointerScreenX - centerX;
      const dy = pointerScreenY - centerY;
      const dist = Math.hypot(dx, dy) || 1;
      const maxOffset = 2.4;
      const goalLX = Math.max(-maxOffset, Math.min(maxOffset, (dx / Math.max(120, dist)) * maxOffset * 2));
      const goalLY = Math.max(-maxOffset, Math.min(maxOffset, (dy / Math.max(120, dist)) * maxOffset * 2));
      lookX += (goalLX - lookX) * (1 - Math.exp(-10 * dt));
      lookY += (goalLY - lookY) * (1 - Math.exp(-10 * dt));

      // Squash/stretch spring physics
      const breath =
        isPointerDown || petState === 'drag'
          ? 0
          : petState === 'sleep'
            ? Math.sin(now * 0.0022) * 0.032
            : Math.sin(now * 0.0034) * 0.025;
      const goalSX = (petState === 'sleep' ? 1.07 : targetSX) + breath;
      const goalSY = (petState === 'sleep' ? 0.9 : targetSY) - breath;

      const stiffness = 280;
      const damping = 15.5;
      velSX += ((goalSX - scaleX) * stiffness - velSX * damping) * dt;
      velSY += ((goalSY - scaleY) * stiffness - velSY * damping) * dt;
      scaleX += velSX * dt;
      scaleY += velSY * dt;

      if (ripple > 0) ripple = Math.max(0, ripple - dt * 2.1);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'spark') p.vy += 45 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      root.style.transform = `translate3d(${posX.toFixed(1)}px, ${posY.toFixed(1)}px, 0)`;

      const airGap = Math.max(0, floorY - posY);
      drawMochiPet(ctx, size, dpr, {
        scaleX,
        scaleY,
        tiltAngle,
        flipAngle,
        airGap,
        isPressed: isPointerDown,
        petState,
        isBlinking,
        lookX,
        lookY,
        ripple,
        theme: currentTheme,
        particles,
      });
    }

    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(rafId);
    window.clearTimeout(helloTimer);
    if (bubbleTimer !== null) window.clearTimeout(bubbleTimer);
    stopThemeListen();
    window.removeEventListener('pointermove', onWindowPointerMove);
    window.removeEventListener('resize', onResize);
    canvas.removeEventListener('pointerdown', onCanvasPointerDown);
    canvas.removeEventListener('pointermove', onCanvasPointerMove);
    canvas.removeEventListener('pointerup', onCanvasPointerUp);
    canvas.removeEventListener('pointercancel', onCanvasPointerUp);
    canvas.removeEventListener('dblclick', onDblClick);
    if (audioCtx) void audioCtx.close().catch(() => {});
  };
}

function drawMochiPet(
  ctx: CanvasRenderingContext2D,
  size: number,
  dpr: number,
  s: {
    scaleX: number;
    scaleY: number;
    tiltAngle: number;
    flipAngle: number;
    airGap: number;
    isPressed: boolean;
    petState: PetState;
    isBlinking: boolean;
    lookX: number;
    lookY: number;
    ripple: number;
    theme: ThemeMode;
    particles: Particle[];
  }
) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.58;
  const isDark = s.theme === 'blueprint-dark';

  // Soft ground shadow shrinking slightly when airborne
  const shadowScale = Math.max(0.45, 1 - s.airGap / 260);
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, size * 0.84, 24 * s.scaleX * shadowScale, 5.2 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fillStyle = isDark
    ? `rgba(10, 14, 18, ${0.46 * shadowScale})`
    : `rgba(44, 51, 58, ${0.14 * shadowScale})`;
  ctx.fill();
  ctx.restore();

  // Ripple ring on tap/squish
  if (s.ripple > 0.01) {
    ctx.save();
    const radius = 25 + (1 - s.ripple) * 15;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = isDark
      ? `rgba(145, 175, 198, ${s.ripple * 0.52})`
      : `rgba(91, 122, 148, ${s.ripple * 0.44})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, cy + 16);
  ctx.rotate(s.tiltAngle);
  ctx.translate(0, -16);
  ctx.rotate(s.flipAngle);
  ctx.scale(s.scaleX, s.scaleY);

  // Translucent Morandi cream-white to mist-blue cat-ear mochi
  const bodyGrad = ctx.createRadialGradient(-6, -10, 4, 0, 0, 29);
  if (isDark) {
    bodyGrad.addColorStop(0, '#E6EEF4');
    bodyGrad.addColorStop(0.58, '#7C9CB5');
    bodyGrad.addColorStop(1, '#49667E');
  } else {
    bodyGrad.addColorStop(0, '#FAF8F4');
    bodyGrad.addColorStop(0.62, '#DCE6EE');
    bodyGrad.addColorStop(1, '#89A7BF');
  }

  ctx.beginPath();
  ctx.moveTo(-22, 5);
  ctx.bezierCurveTo(-23, -7, -19, -20, -13, -22);
  ctx.quadraticCurveTo(-7, -23, -4, -18);
  ctx.quadraticCurveTo(0, -19, 4, -18);
  ctx.quadraticCurveTo(7, -23, 13, -22);
  ctx.bezierCurveTo(19, -20, 23, -7, 22, 5);
  ctx.bezierCurveTo(22, 16, 13, 19, 0, 19);
  ctx.bezierCurveTo(-13, 19, -22, 16, -22, 5);
  ctx.closePath();

  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = isDark ? 'rgba(182, 198, 212, 0.52)' : 'rgba(91, 122, 148, 0.45)';
  ctx.stroke();

  // Glossy specular highlight
  ctx.beginPath();
  ctx.ellipse(-7, -10, 5.8, 2.9, -0.45, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 253, 248, 0.68)';
  ctx.fill();

  // Soft muted clay cheek blush
  ctx.fillStyle = isDark ? 'rgba(189, 167, 153, 0.38)' : 'rgba(179, 139, 124, 0.36)';
  ctx.beginPath();
  ctx.ellipse(-11.5, 3.8, 3.6, 2.1, 0, 0, Math.PI * 2);
  ctx.ellipse(11.5, 3.8, 3.6, 2.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Facial expressions
  ctx.strokeStyle = '#1E252B';
  ctx.fillStyle = '#1E252B';
  ctx.lineWidth = 1.7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (s.petState === 'sleep' || s.isBlinking) {
    // Calm closed lines (- -)
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.quadraticCurveTo(-7.2, 1.5, -4.5, 0);
    ctx.moveTo(4.5, 0);
    ctx.quadraticCurveTo(7.2, 1.5, 10, 0);
    ctx.stroke();
  } else if (s.petState === 'drag') {
    // Surprised o_o eyes while lifted!
    ctx.beginPath();
    ctx.arc(-7.2, -0.5, 2.5, 0, Math.PI * 2);
    ctx.arc(7.2, -0.5, 2.5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (s.isPressed || s.scaleY < 0.87) {
    // Happy > < eyes on squish
    ctx.beginPath();
    ctx.moveTo(-10, -2.2);
    ctx.lineTo(-5.8, 0);
    ctx.lineTo(-10, 2.2);
    ctx.moveTo(10, -2.2);
    ctx.lineTo(5.8, 0);
    ctx.lineTo(10, 2.2);
    ctx.stroke();
  } else {
    // Eye-tracking calm dots
    ctx.beginPath();
    ctx.arc(-7.2 + s.lookX, -0.5 + s.lookY, 1.9, 0, Math.PI * 2);
    ctx.arc(7.2 + s.lookX, -0.5 + s.lookY, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny mouth (o when dragged, calm w when idle)
  if (s.petState === 'drag') {
    ctx.beginPath();
    ctx.arc(0, 4.2, 1.7, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-2.6, 3.4);
    ctx.quadraticCurveTo(-1.3, 5.0, 0, 3.6);
    ctx.quadraticCurveTo(1.3, 5.0, 2.6, 3.4);
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  ctx.restore();

  // Sparkles, hearts, and sleepy zZz particles in canvas space
  if (s.particles.length > 0) {
    ctx.save();
    for (const p of s.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'zzz') {
        ctx.fillStyle = isDark ? `rgba(145, 175, 198, ${alpha})` : `rgba(91, 122, 148, ${alpha})`;
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText('z', p.x, p.y);
      } else if (p.kind === 'heart') {
        ctx.fillStyle = `rgba(179, 139, 124, ${alpha * 0.92})`;
        ctx.font = '700 10px sans-serif';
        ctx.fillText('♥', p.x - 4, p.y);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * alpha, 0, Math.PI * 2);
        ctx.fillStyle = isDark
          ? `rgba(145, 175, 198, ${alpha * 0.9})`
          : `rgba(91, 122, 148, ${alpha * 0.85})`;
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
