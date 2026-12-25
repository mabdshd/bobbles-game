// Shrinks the original art in art-src/ into light WebP files in public/art/ (max 1080 px wide).
import { readdirSync, mkdirSync } from 'node:fs';
import { join, parse } from 'node:path';
import sharp from 'sharp';

const SRC = 'art-src';
const OUT = 'public/art';
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(SRC)) {
  const { name, ext } = parse(f);
  if (!/^\.(jpe?g|png|webp)$/i.test(ext)) continue;
  const info = await sharp(join(SRC, f))
    .resize({ width: 1080, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(join(OUT, name + '.webp'));
  console.log(`${name}.webp  ${info.width}x${info.height}  ${Math.round(info.size / 1024)} KB`);
}
