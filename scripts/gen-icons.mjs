import sharp from 'sharp';

const mark = (bg, stroke, leaf) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="${bg}" />
  <g transform="translate(8 10) scale(1.0)">
    <path d="M4 31.5 24 13l20 18.5" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    <path d="M9.5 31.5V38h29v-6.5" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" opacity="0.55" />
    <path d="M20 38v-7.5a4 4 0 0 1 8 0V38" fill="none" stroke="${stroke}" stroke-width="2" stroke-linecap="round" />
    <path d="M33.4 5.4c-4.9.4-8.9 2.4-10.5 5.6-1.5 3-.5 6.4 2.2 8.1 2.7 1.7 6.3 1.1 8.6-1.3 2.3-2.4 2.9-6.2 1.5-9.8-.4-1-.9-1.9-1.8-2.6Z" fill="${leaf}" />
  </g>
</svg>`;

const svg = Buffer.from(mark('#123b2b', '#f7f3ea', '#93c95a'));

const targets = [
  { file: 'public/icons/icon-192.png', size: 192 },
  { file: 'public/icons/icon-512.png', size: 512 },
  { file: 'public/icons/apple-touch-icon.png', size: 180 },
  { file: 'public/icons/maskable-512.png', size: 512, padding: 0.2 },
];

for (const { file, size, padding = 0 } of targets) {
  let image = sharp(svg, { density: 600 }).resize(size, size);
  if (padding) {
    const inner = Math.round(size * (1 - padding * 2));
    const offset = Math.round((size - inner) / 2);
    const tiny = await sharp(svg, { density: 600 }).resize(inner, inner).png().toBuffer();
    image = sharp({
      create: { width: size, height: size, channels: 4, background: '#123b2b' },
    }).composite([{ input: tiny, left: offset, top: offset }]);
  }
  await image.png({ compressionLevel: 9 }).toFile(file);
  console.log(`icon ${file}`);
}
