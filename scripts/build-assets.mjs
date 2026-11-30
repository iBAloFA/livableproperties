import sharp from 'sharp';
import { readdir, rename, mkdir } from 'node:fs/promises';
import path from 'node:path';

const SRC = 'vibe_images';
const OUT = 'public/uploads';

await mkdir(OUT, { recursive: true });

const files = await readdir(SRC);
const find = (prefix) => {
  const match = files.find((f) => f.startsWith(`${prefix}_`));
  if (!match) throw new Error(`Missing generated source for ${prefix}`);
  return path.join(SRC, match);
};

const generated = [
  { src: 'hero-lagos-residence', dest: 'hero.jpg', width: 1920, quality: 80 },
  { src: 'terrace-ikeja-1', dest: 'terrace-1.jpg', width: 1600, quality: 80 },
  { src: 'terrace-ikeja-2', dest: 'terrace-2.jpg', width: 1600, quality: 80 },
  { src: 'terrace-ikeja-3', dest: 'terrace-3.jpg', width: 1600, quality: 80 },
  { src: 'magodo-flat-living', dest: 'magodo-1.jpg', width: 1600, quality: 80 },
  { src: 'magodo-flat-bedroom', dest: 'magodo-2.jpg', width: 1600, quality: 80 },
  { src: 'magodo-flat-exterior', dest: 'magodo-3.jpg', width: 1600, quality: 80 },
  { src: 'about-entrance', dest: 'about.jpg', width: 1100, quality: 82 },
  { src: 'insight-market-lagos', dest: 'insight-market.jpg', width: 1600, quality: 80 },
  { src: 'insight-cofo-documents', dest: 'insight-cofo.jpg', width: 1600, quality: 80 },
  { src: 'insight-inspection-kit', dest: 'insight-inspection.jpg', width: 1600, quality: 80 },
];

for (const job of generated) {
  const input = find(job.src);
  await sharp(input)
    .rotate()
    .resize({ width: job.width, withoutEnlargement: true })
    .jpeg({ quality: job.quality, mozjpeg: true, progressive: true })
    .toFile(path.join(OUT, job.dest));
  console.log(`generated ${job.dest}`);
}

// Open Graph card from the hero frame.
await sharp(path.join(OUT, 'hero.jpg'))
  .resize({ width: 1200, height: 630, fit: 'cover', position: 'centre' })
  .jpeg({ quality: 82, mozjpeg: true, progressive: true })
  .toFile(path.join(OUT, 'og.jpg'));
console.log('generated og.jpg');

// Normalise the authentic listing photography (originals stay in /tmp).
const authentic = [
  'ikeja-detached-1.jpg',
  'ikeja-detached-2.jpg',
  'ikeja-detached-3.jpg',
  'ikeja-detached-4.jpg',
  'maryland-1.jpg',
  'maryland-2.jpg',
  'maryland-3.jpg',
  'maryland-4.jpg',
];

for (const name of authentic) {
  const file = path.join(OUT, name);
  const tmp = `${file}.tmp.jpg`;
  await sharp(file)
    .rotate()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 80, mozjpeg: true, progressive: true })
    .toFile(tmp);
  await rename(tmp, file);
  console.log(`normalised ${name}`);
}
