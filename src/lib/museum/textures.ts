import * as THREE from 'three';
import type { PavilionId } from '@/types/index';

export interface ArchitecturalTextures {
  terrazzoColorMap: THREE.CanvasTexture;
  terrazzoNormalMap: THREE.CanvasTexture;
  terrazzoRoughnessMap: THREE.CanvasTexture;
  concreteColorMap: THREE.CanvasTexture;
  concreteBumpMap: THREE.CanvasTexture;
  brushedMetalBumpMap: THREE.CanvasTexture;
  brushedMetalRoughnessMap: THREE.CanvasTexture;
  woodGrainMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dustSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function heightToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX: number,
  repeatY: number
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d')!;
  const out = nCtx.createImageData(w, h);
  const dst = out.data;

  const sample = (x: number, y: number): number => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  nCtx.putImageData(out, 0, 0);
  const tex = new THREE.CanvasTexture(normalCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function createArchitecturalTextures(): ArchitecturalTextures {
  const rand = seededRand(20261128);

  // 1. Honed Limestone / Terrazzo Floor Maps
  const stoneSize = 1024;
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = stoneSize;
  stoneCanvas.height = stoneSize;
  const sCtx = stoneCanvas.getContext('2d')!;
  sCtx.fillStyle = '#eeeae2';
  sCtx.fillRect(0, 0, stoneSize, stoneSize);

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = stoneSize;
  heightCanvas.height = stoneSize;
  const hCtx = heightCanvas.getContext('2d')!;
  hCtx.fillStyle = '#dcdcdc';
  hCtx.fillRect(0, 0, stoneSize, stoneSize);

  for (let i = 0; i < 9000; i++) {
    const x = rand() * stoneSize;
    const y = rand() * stoneSize;
    const r = 0.7 + rand() * 2.6;
    const shade = Math.floor(210 + rand() * 32);
    sCtx.fillStyle = `rgba(${shade + 4}, ${shade + 1}, ${shade - 4}, 0.28)`;
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();

    const hv = Math.floor(212 + rand() * 32);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, y, r, r);
  }

  sCtx.strokeStyle = 'rgba(68, 74, 80, 0.10)';
  sCtx.lineWidth = 2.0;
  hCtx.strokeStyle = '#6e6e6e';
  hCtx.lineWidth = 2.8;
  for (let p = 0; p < stoneSize; p += 256) {
    sCtx.beginPath();
    sCtx.moveTo(p, 0);
    sCtx.lineTo(p, stoneSize);
    sCtx.moveTo(0, p);
    sCtx.lineTo(stoneSize, p);
    sCtx.stroke();

    hCtx.beginPath();
    hCtx.moveTo(p, 0);
    hCtx.lineTo(p, stoneSize);
    hCtx.moveTo(0, p);
    hCtx.lineTo(stoneSize, p);
    hCtx.stroke();
  }

  const terrazzoColorMap = new THREE.CanvasTexture(stoneCanvas);
  terrazzoColorMap.wrapS = THREE.RepeatWrapping;
  terrazzoColorMap.wrapT = THREE.RepeatWrapping;
  terrazzoColorMap.repeat.set(12, 5);
  terrazzoColorMap.colorSpace = THREE.SRGBColorSpace;
  terrazzoColorMap.anisotropy = 8;

  const terrazzoNormalMap = heightToNormalTexture(heightCanvas, 1.8, 12, 5);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#585858';
  rCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = Math.floor(54 + rand() * 48);
    rCtx.fillStyle = `rgba(${v},${v},${v},0.18)`;
    rCtx.fillRect(x, y, 4 + rand() * 18, 3 + rand() * 14);
  }
  const terrazzoRoughnessMap = new THREE.CanvasTexture(roughCanvas);
  terrazzoRoughnessMap.wrapS = THREE.RepeatWrapping;
  terrazzoRoughnessMap.wrapT = THREE.RepeatWrapping;
  terrazzoRoughnessMap.repeat.set(12, 5);

  // 2. Smooth Gallery Plaster Walls
  const concSize = 512;
  const concColorCanvas = document.createElement('canvas');
  concColorCanvas.width = concSize;
  concColorCanvas.height = concSize;
  const ccCtx = concColorCanvas.getContext('2d')!;
  ccCtx.fillStyle = '#f3f0e9';
  ccCtx.fillRect(0, 0, concSize, concSize);

  const concBumpCanvas = document.createElement('canvas');
  concBumpCanvas.width = concSize;
  concBumpCanvas.height = concSize;
  const cbCtx = concBumpCanvas.getContext('2d')!;
  cbCtx.fillStyle = '#808080';
  cbCtx.fillRect(0, 0, concSize, concSize);

  for (let i = 0; i < 2800; i++) {
    const x = rand() * concSize;
    const y = rand() * concSize;
    const v = Math.floor(118 + rand() * 22);
    cbCtx.fillStyle = `rgba(${v},${v},${v},0.14)`;
    cbCtx.beginPath();
    cbCtx.arc(x, y, 1 + rand() * 3.5, 0, Math.PI * 2);
    cbCtx.fill();

    const cv = Math.floor(236 + rand() * 14);
    ccCtx.fillStyle = `rgba(${cv + 3},${cv + 1},${cv - 3},0.22)`;
    ccCtx.fillRect(x, y, 2 + rand() * 5, 2 + rand() * 5);
  }

  const concreteColorMap = new THREE.CanvasTexture(concColorCanvas);
  concreteColorMap.wrapS = THREE.RepeatWrapping;
  concreteColorMap.wrapT = THREE.RepeatWrapping;
  concreteColorMap.repeat.set(8, 2);
  concreteColorMap.colorSpace = THREE.SRGBColorSpace;

  const concreteBumpMap = new THREE.CanvasTexture(concBumpCanvas);
  concreteBumpMap.wrapS = THREE.RepeatWrapping;
  concreteBumpMap.wrapT = THREE.RepeatWrapping;
  concreteBumpMap.repeat.set(8, 2);

  // 3. Satin Brushed Metal Maps
  const bmBumpCanvas = document.createElement('canvas');
  bmBumpCanvas.width = 512;
  bmBumpCanvas.height = 512;
  const bmCtx = bmBumpCanvas.getContext('2d')!;
  bmCtx.fillStyle = '#808080';
  bmCtx.fillRect(0, 0, 512, 512);

  const bmRoughCanvas = document.createElement('canvas');
  bmRoughCanvas.width = 512;
  bmRoughCanvas.height = 512;
  const bmrCtx = bmRoughCanvas.getContext('2d')!;
  bmrCtx.fillStyle = '#484848';
  bmrCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y++) {
    const delta = Math.floor(112 + rand() * 32);
    bmCtx.fillStyle = `rgba(${delta},${delta},${delta},0.32)`;
    bmCtx.fillRect(0, y, 512, 1);

    const rv = Math.floor(52 + rand() * 30);
    bmrCtx.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
    bmrCtx.fillRect(0, y, 512, 1);
  }

  const brushedMetalBumpMap = new THREE.CanvasTexture(bmBumpCanvas);
  brushedMetalBumpMap.wrapS = THREE.RepeatWrapping;
  brushedMetalBumpMap.wrapT = THREE.RepeatWrapping;

  const brushedMetalRoughnessMap = new THREE.CanvasTexture(bmRoughCanvas);
  brushedMetalRoughnessMap.wrapS = THREE.RepeatWrapping;
  brushedMetalRoughnessMap.wrapT = THREE.RepeatWrapping;

  // 4. Pale Nordic Gallery Oak Wood Texture (benches & studio easel)
  const woodCanvas = document.createElement('canvas');
  woodCanvas.width = 512;
  woodCanvas.height = 512;
  const wCtx = woodCanvas.getContext('2d')!;
  wCtx.fillStyle = '#dfd3c3';
  wCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y++) {
    const wave = Math.sin(y * 0.06) * 10 + (rand() - 0.5) * 12;
    const r = Math.min(240, Math.max(175, Math.round(215 + wave)));
    const g = Math.min(228, Math.max(160, Math.round(201 + wave * 0.9)));
    const b = Math.min(214, Math.max(142, Math.round(184 + wave * 0.8)));
    wCtx.fillStyle = `rgba(${r},${g},${b},0.65)`;
    wCtx.fillRect(0, y, 512, 1.5);
  }
  const woodGrainMap = new THREE.CanvasTexture(woodCanvas);
  woodGrainMap.wrapS = THREE.RepeatWrapping;
  woodGrainMap.wrapT = THREE.RepeatWrapping;
  woodGrainMap.colorSpace = THREE.SRGBColorSpace;

  // 5. Soft Contact AO Shadow Sprite
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = 256;
  aoCanvas.height = 256;
  const aoCtx = aoCanvas.getContext('2d')!;
  const aoGrad = aoCtx.createRadialGradient(128, 128, 18, 128, 128, 124);
  aoGrad.addColorStop(0, 'rgba(15, 23, 42, 0.36)');
  aoGrad.addColorStop(0.55, 'rgba(15, 23, 42, 0.13)');
  aoGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  aoCtx.fillStyle = aoGrad;
  aoCtx.fillRect(0, 0, 256, 256);
  const contactShadowMap = new THREE.CanvasTexture(aoCanvas);

  // 6. Dust Sprite
  const dustCanvas = document.createElement('canvas');
  dustCanvas.width = 64;
  dustCanvas.height = 64;
  const dCtx = dustCanvas.getContext('2d')!;
  const grad = dCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.38, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  dCtx.fillStyle = grad;
  dCtx.fillRect(0, 0, 64, 64);
  const dustSprite = new THREE.CanvasTexture(dustCanvas);

  return {
    terrazzoColorMap,
    terrazzoNormalMap,
    terrazzoRoughnessMap,
    concreteColorMap,
    concreteBumpMap,
    brushedMetalBumpMap,
    brushedMetalRoughnessMap,
    woodGrainMap,
    contactShadowMap,
    dustSprite,
    dispose: () => {
      terrazzoColorMap.dispose();
      terrazzoNormalMap.dispose();
      terrazzoRoughnessMap.dispose();
      concreteColorMap.dispose();
      concreteBumpMap.dispose();
      brushedMetalBumpMap.dispose();
      brushedMetalRoughnessMap.dispose();
      woodGrainMap.dispose();
      contactShadowMap.dispose();
      dustSprite.dispose();
    },
  };
}

/**
 * Fine-art museum pedestal label plaque texture.
 */
export function createFloorPlaqueTexture(
  indexNo: string,
  code: string,
  title: string,
  isDark: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);

  ctx.fillStyle = isDark ? '#1f262f' : '#f3f0e8';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = isDark ? '#91afc6' : '#5b7a94';
  ctx.fillRect(28, 28, 456, 5);

  ctx.fillStyle = isDark ? '#aac4d8' : '#49667e';
  ctx.font = '700 40px "JetBrains Mono", monospace';
  ctx.fillText(indexNo, 28, 92);

  ctx.fillStyle = isDark ? '#8a949d' : '#6c747c';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(`/ ${code}`, 98, 88);

  ctx.fillStyle = isDark ? 'rgba(236,233,226,0.16)' : 'rgba(68,74,80,0.16)';
  ctx.fillRect(28, 122, 456, 2);

  ctx.fillStyle = isDark ? '#ece9e2' : '#2c333a';
  ctx.font = '700 46px "Space Grotesk", "Noto Sans SC", sans-serif';
  ctx.fillText(title, 28, 194);

  ctx.strokeStyle = isDark ? 'rgba(182,198,212,0.22)' : 'rgba(68,74,80,0.18)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 252);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Large framed museum wall artworks / Swiss exhibition posters mounted in each alcove.
 */
export function createWallArtworkTexture(pavilionId: PavilionId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d')!;

  // Fine-art warm cotton paper base + wide gallery passe-partout
  ctx.fillStyle = '#f8f5ee';
  ctx.fillRect(0, 0, 1024, 1280);

  if (pavilionId === 'works') {
    // Morandi Mist-Blue & Warm Limestone Constructivist relief painting
    ctx.fillStyle = '#eeeae1';
    ctx.fillRect(88, 96, 848, 1010);

    const g = ctx.createLinearGradient(140, 160, 820, 960);
    g.addColorStop(0, '#49667e');
    g.addColorStop(0.6, '#5b7a94');
    g.addColorStop(1, '#9db4c6');
    ctx.fillStyle = g;
    ctx.fillRect(150, 176, 460, 620);

    ctx.fillStyle = '#faf7f1';
    ctx.fillRect(460, 440, 390, 460);
    ctx.strokeStyle = '#3b4046';
    ctx.lineWidth = 4;
    ctx.strokeRect(460, 440, 390, 460);

    ctx.fillStyle = '#6f8ea8';
    ctx.beginPath();
    ctx.arc(655, 670, 118, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2c333a';
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText('EXHIBITION 01 // FORM & ORDER', 88, 1178);
  } else if (pavilionId === 'notes') {
    // Morandi Sage & Slate geometric poster
    ctx.fillStyle = '#f2efe7';
    ctx.fillRect(88, 96, 848, 1010);

    ctx.strokeStyle = '#688076';
    ctx.lineWidth = 46;
    for (let r = 140; r <= 420; r += 92) {
      ctx.beginPath();
      ctx.arc(380, 620, r, -Math.PI * 0.45, Math.PI * 0.65);
      ctx.stroke();
    }

    ctx.fillStyle = '#2c333a';
    ctx.font = '700 72px "Space Grotesk", sans-serif';
    ctx.fillText('NOTES', 132, 232);
    ctx.fillStyle = '#5b7a94';
    ctx.fillRect(132, 260, 740, 6);

    ctx.fillStyle = '#58626b';
    ctx.font = '600 26px "JetBrains Mono", monospace';
    ctx.fillText('PERSONAL NOTES & ESSAYS · 2026', 88, 1178);
  } else if (pavilionId === 'gallery') {
    // Soft Morandi sea-salt horizon canvas
    const sky = ctx.createLinearGradient(0, 96, 0, 1106);
    sky.addColorStop(0, '#5d838e');
    sky.addColorStop(0.45, '#a8bec7');
    sky.addColorStop(0.7, '#f4f0e8');
    sky.addColorStop(1, '#dde3e4');
    ctx.fillStyle = sky;
    ctx.fillRect(88, 96, 848, 1010);

    ctx.fillStyle = 'rgba(252,250,245,0.74)';
    ctx.beginPath();
    ctx.arc(512, 540, 148, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2c333a';
    ctx.fillRect(140, 790, 744, 5);
    ctx.font = '600 26px "JetBrains Mono", monospace';
    ctx.fillText('EXHIBITION 03 // LIGHT & CANVAS', 88, 1178);
  } else {
    // Morandi Smoked-Clay & Mist-Blue curatorial poster
    ctx.fillStyle = '#f0ece3';
    ctx.fillRect(88, 96, 848, 1010);

    ctx.strokeStyle = '#b38b7c';
    ctx.lineWidth = 10;
    ctx.strokeRect(160, 180, 704, 704);

    ctx.fillStyle = '#5b7a94';
    ctx.beginPath();
    ctx.arc(512, 532, 210, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#faf7f1';
    ctx.font = '700 84px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('L', 512, 560);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#2c333a';
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText('LIGHTNING // STUDIO 2026', 88, 1178);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Painterly blue-white canvas with subtle canvas weave for the easel in 03 GALLERY.
 */
export function createEaselPaintingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 960;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f7f4ec';
  ctx.fillRect(0, 0, 768, 960);

  // Subtle linen canvas weave
  ctx.strokeStyle = 'rgba(68, 74, 80, 0.035)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 768; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 960);
    ctx.stroke();
  }

  // Expressive Morandi slate-blue & mist watercolor shapes
  const wash = ctx.createLinearGradient(80, 120, 680, 780);
  wash.addColorStop(0, 'rgba(91, 122, 148, 0.82)');
  wash.addColorStop(0.55, 'rgba(147, 173, 193, 0.62)');
  wash.addColorStop(1, 'rgba(218, 224, 224, 0.30)');
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.moveTo(110, 180);
  ctx.bezierCurveTo(320, 100, 610, 170, 640, 410);
  ctx.bezierCurveTo(670, 650, 420, 780, 170, 700);
  ctx.bezierCurveTo(70, 640, 60, 320, 110, 180);
  ctx.fill();

  // Warm terracotta stroke & crisp alabaster highlight disc
  ctx.fillStyle = 'rgba(250, 248, 244, 0.86)';
  ctx.beginPath();
  ctx.arc(460, 340, 132, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#b38b7c';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(160, 740);
  ctx.quadraticCurveTo(390, 610, 610, 670);
  ctx.stroke();

  ctx.fillStyle = '#3b4046';
  ctx.fillRect(150, 440, 160, 210);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createMonographSpreadTexture(side: 'left' | 'right'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f7f4ec';
  ctx.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 3000; i++) {
    const x = (i * 197) % 1024;
    const y = (i * 353) % 1024;
    ctx.fillStyle = 'rgba(68, 74, 80, 0.024)';
    ctx.fillRect(x, y, 2, 2);
  }

  const spineGrad =
    side === 'left'
      ? ctx.createLinearGradient(920, 0, 1024, 0)
      : ctx.createLinearGradient(0, 0, 104, 0);
  if (side === 'left') {
    spineGrad.addColorStop(0, 'rgba(44,51,58,0)');
    spineGrad.addColorStop(1, 'rgba(44,51,58,0.12)');
  } else {
    spineGrad.addColorStop(0, 'rgba(44,51,58,0.12)');
    spineGrad.addColorStop(1, 'rgba(44,51,58,0)');
  }
  ctx.fillStyle = spineGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.fillStyle = '#5b7a94';
  ctx.fillRect(72, 72, 880, 5);
  ctx.font = '700 24px "JetBrains Mono", monospace';
  ctx.fillText(side === 'left' ? '02 // PERSONAL NOTES' : 'SKETCHES & FIELD NOTES', 72, 118);

  if (side === 'left') {
    ctx.fillStyle = '#2c333a';
    ctx.font = '700 54px "Space Grotesk", sans-serif';
    ctx.fillText('Observations,', 72, 210);
    ctx.fillText('Fragments &', 72, 274);
    ctx.fillText('Reflections', 72, 338);

    ctx.fillStyle = '#848d95';
    ctx.fillRect(72, 384, 820, 2);

    for (let c = 0; c < 2; c++) {
      const bx = 72 + c * 435;
      for (let r = 0; r < 14; r++) {
        const w = r === 13 ? 230 : 385;
        ctx.fillStyle = r % 5 === 0 ? '#3b4046' : '#a8a298';
        ctx.fillRect(bx, 424 + r * 34, w, r % 5 === 0 ? 10 : 7);
      }
    }
    ctx.fillStyle = '#848d95';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('014', 72, 962);
  } else {
    ctx.fillStyle = '#ede9e0';
    ctx.fillRect(72, 168, 880, 410);
    ctx.strokeStyle = '#688076';
    ctx.lineWidth = 3;
    ctx.strokeRect(72, 168, 880, 410);

    ctx.beginPath();
    ctx.arc(512, 372, 130, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512, 372, 68, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#5b7a94';
    for (const [nx, ny] of [
      [382, 372],
      [642, 372],
      [512, 242],
      [512, 502],
    ]) {
      ctx.beginPath();
      ctx.arc(nx, ny, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let r = 0; r < 8; r++) {
      ctx.fillStyle = r === 0 ? '#3b4046' : '#a8a298';
      ctx.fillRect(72, 628 + r * 34, r === 7 ? 510 : 880, r === 0 ? 11 : 7);
    }

    ctx.fillStyle = '#848d95';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('015', 908, 962);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createArtworkFrameTexture(variant: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f6f3ec';
  ctx.fillRect(0, 0, 512, 640);

  if (variant === 0) {
    const g = ctx.createLinearGradient(0, 0, 512, 640);
    g.addColorStop(0, '#5b7a94');
    g.addColorStop(1, '#bcccd8');
    ctx.fillStyle = g;
    ctx.fillRect(48, 56, 416, 460);
    ctx.fillStyle = '#faf7f1';
    ctx.beginPath();
    ctx.arc(256, 268, 92, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 1) {
    ctx.fillStyle = '#e6e1d7';
    ctx.fillRect(48, 56, 416, 460);
    ctx.fillStyle = '#3b4046';
    ctx.fillRect(96, 128, 160, 320);
    ctx.fillStyle = '#7391a7';
    ctx.fillRect(284, 188, 130, 260);
  } else {
    const g = ctx.createLinearGradient(0, 56, 0, 516);
    g.addColorStop(0, '#3e4a52');
    g.addColorStop(0.55, '#688076');
    g.addColorStop(1, '#e0dcd2');
    ctx.fillStyle = g;
    ctx.fillRect(48, 56, 416, 460);
    ctx.fillStyle = '#faf7f1';
    ctx.fillRect(90, 340, 332, 8);
  }

  ctx.fillStyle = '#7a8086';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(`EDITION // 0${variant + 1}`, 48, 578);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
