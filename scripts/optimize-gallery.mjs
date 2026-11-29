#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const GALLERY_DIR = path.join(PUBLIC_DIR, 'gallery');
const THUMBS_DIR = path.join(GALLERY_DIR, 'thumbs');
const GALLERY_JSON_PATH = path.join(ROOT_DIR, 'src', 'data', 'gallery.json');

function toSafeSlug(rawId) {
  return String(rawId || 'image')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'image';
}

function formatMB(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function fileSize(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.size;
  } catch {
    return 0;
  }
}

async function main() {
  const raw = await fs.readFile(GALLERY_JSON_PATH, 'utf-8');
  const photos = JSON.parse(raw);
  if (!Array.isArray(photos)) {
    throw new Error('gallery.json must contain an array');
  }

  await fs.mkdir(GALLERY_DIR, { recursive: true });
  await fs.mkdir(THUMBS_DIR, { recursive: true });

  let totalBefore = 0;
  let totalAfterDisplay = 0;
  let totalAfterThumbs = 0;
  const updated = [];

  for (const photo of photos) {
    const relSrc = String(photo.src || '').replace(/^\/+/, '');
    const srcAbs = path.resolve(PUBLIC_DIR, relSrc);
    const beforeBytes = await fileSize(srcAbs);

    if (!relSrc || beforeBytes === 0) {
      console.warn(`[optimize-gallery] Missing source, skipping: ${photo.src}`);
      updated.push(photo);
      continue;
    }

    totalBefore += beforeBytes;
    const baseId = toSafeSlug(photo.id || path.parse(srcAbs).name);
    const displayRel = `/gallery/${baseId}.webp`;
    const thumbRel = `/gallery/thumbs/${baseId}.webp`;
    const displayAbs = path.join(GALLERY_DIR, `${baseId}.webp`);
    const thumbAbs = path.join(THUMBS_DIR, `${baseId}.webp`);

    const srcBuf = await fs.readFile(srcAbs);

    const displayBuf = await sharp(srcBuf)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82, effort: 5 })
      .toBuffer();

    const thumbBuf = await sharp(srcBuf)
      .rotate()
      .resize({ width: 720, height: 1080, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 78, effort: 5 })
      .toBuffer();

    const meta = await sharp(displayBuf).metadata();

    await fs.writeFile(displayAbs, displayBuf);
    await fs.writeFile(thumbAbs, thumbBuf);

    const displaySize = await fileSize(displayAbs);
    const thumbSize = await fileSize(thumbAbs);
    totalAfterDisplay += displaySize;
    totalAfterThumbs += thumbSize;

    // Remove the heavy original file once both WebP variants are verified non-empty
    if (
      path.normalize(srcAbs).toLowerCase() !== path.normalize(displayAbs).toLowerCase() &&
      displaySize > 0 &&
      thumbSize > 0
    ) {
      await fs.unlink(srcAbs);
    }

    const nextEntry = {
      id: photo.id,
      title: photo.title,
      src: displayRel,
      thumbSrc: thumbRel,
      width: meta.width ?? photo.width,
      height: meta.height ?? photo.height,
      category: photo.category,
      date: photo.date,
      location: photo.location,
      caption: photo.caption,
      aspectRatio: photo.aspectRatio,
      camera: photo.camera,
    };
    updated.push(nextEntry);

    console.info(
      `[optimize-gallery] ${baseId}: ${(beforeBytes / 1024).toFixed(0)} KB -> display ${(displaySize / 1024).toFixed(0)} KB (${meta.width}x${meta.height}), thumb ${(thumbSize / 1024).toFixed(0)} KB`
    );
  }

  await fs.writeFile(GALLERY_JSON_PATH, `${JSON.stringify(updated, null, 2)}\n`, 'utf-8');

  const combinedAfter = totalAfterDisplay + totalAfterThumbs;
  const savedPct = totalBefore > 0 ? ((1 - combinedAfter / totalBefore) * 100).toFixed(1) : '0.0';
  console.info(
    `[optimize-gallery] Total: ${formatMB(totalBefore)} -> ${formatMB(combinedAfter)} (display ${formatMB(totalAfterDisplay)} + thumbs ${formatMB(totalAfterThumbs)}, -${savedPct}%)`
  );
}

main().catch((err) => {
  console.error('[optimize-gallery] Failed:', err);
  process.exit(1);
});
