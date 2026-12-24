// Draws the Bobbles app icon, splash screens and Play Store icon from code.
// Run after "npx cap add android":  node scripts/make-icons.mjs
import sharp from 'sharp';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const RES = 'android/app/src/main/res';
if (!existsSync(RES)) {
  console.error('No Android project yet. Run "npx cap add android" first.');
  process.exit(1);
}

// All art is drawn on Android's 108 x 108 icon grid. Pip stays inside the centre 66 circle, which no phone ever cuts off.
const DEFS = `
<radialGradient id="sky" cx="0.5" cy="0.42" r="0.78">
  <stop offset="0" stop-color="#FFF3E3"/><stop offset="0.55" stop-color="#FAD5B3"/><stop offset="1" stop-color="#EFAD85"/>
</radialGradient>
<radialGradient id="body" cx="0.36" cy="0.3" r="0.8">
  <stop offset="0" stop-color="#D6F0D9"/><stop offset="0.45" stop-color="#9CC9A2"/><stop offset="0.86" stop-color="#6C9B72"/><stop offset="1" stop-color="#7DA683"/>
</radialGradient>
<radialGradient id="gloss">
  <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.9"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
</radialGradient>`;

const SKY = `<rect x="0" y="0" width="108" height="108" fill="url(#sky)"/>
<g fill="#FFFFFF" opacity="0.6"><circle cx="18" cy="97" r="12"/><circle cx="34" cy="102" r="11"/><circle cx="76" cy="101" r="12"/><circle cx="93" cy="96" r="11"/></g>`;

const BRANCH = `<path d="M2 17.5 Q54 8.5 106 14" stroke="#5E3F28" stroke-opacity="0.25" stroke-width="7.5" stroke-linecap="round" fill="none" transform="translate(0 1.6)"/>
<path d="M2 17.5 Q54 8.5 106 14" stroke="#8B5E3C" stroke-width="6.5" stroke-linecap="round" fill="none"/>
<path d="M4 15.8 Q54 7 104 12.4" stroke="#C8956A" stroke-opacity="0.7" stroke-width="1.5" stroke-linecap="round" fill="none"/>
<ellipse cx="25" cy="10.5" rx="6" ry="2.6" fill="#7FB07F" transform="rotate(-25 25 10.5)"/>
<ellipse cx="80" cy="8.8" rx="6" ry="2.6" fill="#6FA46F" transform="rotate(20 80 8.8)"/>
<ellipse cx="89" cy="17.5" rx="5" ry="2.2" fill="#8DBE8A" transform="rotate(-20 89 17.5)"/>`;

const PIP = `<line x1="54" y1="11.5" x2="54" y2="34.5" stroke="#6B5B4B" stroke-width="1.4"/>
<circle cx="54" cy="60" r="26" fill="url(#body)"/>
<ellipse cx="44.6" cy="46.5" rx="9.4" ry="5.2" fill="url(#gloss)" transform="rotate(-30 44.6 46.5)"/>
<path d="M57.5 35.5 q2.5 -3 5 -4.5" stroke="#4F7F55" stroke-width="1.6" stroke-linecap="round" fill="none"/>
<ellipse cx="65" cy="31" rx="8" ry="3.8" fill="#5E8C61" transform="rotate(-30 65 31)"/>
<ellipse cx="40.5" cy="65" rx="3.6" ry="2" fill="#E8706A" opacity="0.55"/>
<ellipse cx="67.5" cy="65" rx="3.6" ry="2" fill="#E8706A" opacity="0.55"/>
<circle cx="45.5" cy="58" r="3.3" fill="#1F3A26"/><circle cx="62.5" cy="58" r="3.3" fill="#1F3A26"/>
<circle cx="44.3" cy="56.8" r="1.25" fill="#FFFFFF"/><circle cx="61.3" cy="56.8" r="1.25" fill="#FFFFFF"/>
<path d="M47.5 66 Q54 72.5 60.5 66" stroke="#1F3A26" stroke-width="2.2" stroke-linecap="round" fill="none"/>`;

// One colour only: Android tints this for themed icons (Android 13 and later).
const MONO = `<mask id="face"><rect width="108" height="108" fill="#FFFFFF"/>
<circle cx="45.5" cy="58" r="3.6" fill="#000000"/><circle cx="62.5" cy="58" r="3.6" fill="#000000"/>
<path d="M47.5 66 Q54 72.5 60.5 66" stroke="#000000" stroke-width="2.6" stroke-linecap="round" fill="none"/></mask>
<g fill="#FFFFFF" mask="url(#face)"><circle cx="54" cy="60" r="26"/>
<ellipse cx="65" cy="31" rx="8" ry="3.8" transform="rotate(-30 65 31)"/></g>
<line x1="54" y1="18" x2="54" y2="35" stroke="#FFFFFF" stroke-width="2"/>`;

const doc = (w, h, view, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view}"><defs>${DEFS}</defs>${body}</svg>`;

async function draw(file, w, h, view, body) {
  await sharp(Buffer.from(doc(w, h, view, body))).png().toFile(file);
}

const DENSITY = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [name, k] of Object.entries(DENSITY)) {
  const dir = join(RES, 'mipmap-' + name);
  mkdirSync(dir, { recursive: true });
  const big = Math.round(108 * k);
  const small = Math.round(48 * k);
  await draw(join(dir, 'ic_launcher_background.png'), big, big, '0 0 108 108', SKY);
  await draw(join(dir, 'ic_launcher_foreground.png'), big, big, '0 0 108 108', BRANCH + PIP);
  await draw(join(dir, 'ic_launcher_monochrome.png'), big, big, '0 0 108 108', MONO);
  // Android 7 shows a ready-shaped icon instead of the layered one.
  await draw(join(dir, 'ic_launcher.png'), small, small, '18 18 72 72',
    `<clipPath id="sq"><rect x="18" y="18" width="72" height="72" rx="16"/></clipPath><g clip-path="url(#sq)">${SKY}${BRANCH}${PIP}</g>`);
  await draw(join(dir, 'ic_launcher_round.png'), small, small, '18 18 72 72',
    `<clipPath id="ci"><circle cx="54" cy="54" r="36"/></clipPath><g clip-path="url(#ci)">${SKY}${BRANCH}${PIP}</g>`);
}

const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
    <monochrome android:drawable="@mipmap/ic_launcher_monochrome" />
</adaptive-icon>
`;
mkdirSync(join(RES, 'mipmap-anydpi-v26'), { recursive: true });
writeFileSync(join(RES, 'mipmap-anydpi-v26', 'ic_launcher.xml'), adaptive);
writeFileSync(join(RES, 'mipmap-anydpi-v26', 'ic_launcher_round.xml'), adaptive);

// Splash screens: the warm dawn sky with Pip in the middle, at every size the Android project already has.
let splashes = 0;
for (const folder of readdirSync(RES)) {
  if (!folder.startsWith('drawable')) continue;
  const file = join(RES, folder, 'splash.png');
  if (!existsSync(file)) continue;
  const { width = 480, height = 800 } = await sharp(file).metadata();
  const size = Math.round(Math.min(width, height) * 0.42);
  const pip = await sharp(Buffer.from(doc(size, size, '14 14 80 80', PIP))).png().toBuffer();
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><radialGradient id="g" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stop-color="#FFF3E3"/><stop offset="0.6" stop-color="#FAD5B3"/><stop offset="1" stop-color="#F2B894"/></radialGradient></defs><rect width="${width}" height="${height}" fill="url(#g)"/></svg>`;
  await sharp(Buffer.from(bg))
    .composite([{ input: pip, left: Math.round((width - size) / 2), top: Math.round((height - size) / 2) }])
    .png()
    .toFile(file);
  splashes++;
}

// The Play Store icon: a full square (Google rounds the corners and adds the shadow itself).
mkdirSync('store-assets', { recursive: true });
await draw('store-assets/icon-512.png', 512, 512, '4 2 100 100', SKY + BRANCH + PIP);
await draw('store-assets/icon-1024.png', 1024, 1024, '4 2 100 100', SKY + BRANCH + PIP);
console.log('Icons done: layered, round, themed, ' + splashes + ' splash screens, store-assets/icon-512.png');
