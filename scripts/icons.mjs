// Draws the Bobbles app icon, the launch-screen pictures and the Play Store icon from code,
// so they always match the game. Run: npm run icons
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const SKY = '#9ED3F2';
const RES = 'android/app/src/main/res';

const svg = (viewBox, body, w, h = w) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${w}" height="${h}">${body}</svg>`);

const DEFS = `<defs>
<radialGradient id="body" cx="0.36" cy="0.3" r="0.8"><stop offset="0" stop-color="#F9D3AD"/><stop offset="0.45" stop-color="#F2A65A"/><stop offset="0.86" stop-color="#BD8146"/><stop offset="1" stop-color="#DA9551"/></radialGradient>
<radialGradient id="gloss"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.9"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
</defs>`;

const HALO = '<circle cx="54" cy="60" r="30" fill="#B6DEF6"/>';
const BG = `<rect width="108" height="108" fill="${SKY}"/>${HALO}`;
const LEAF = '0,-8.4 1.5,-5 4.6,-6.3 3.5,-3.4 6.3,-2.1 2.9,-1.3 1,0 -1,0 -2.9,-1.3 -6.3,-2.1 -3.5,-3.4 -4.6,-6.3 -1.5,-5';
const EYES = 'M44.6 59.8 Q47.4 56.2 50.2 59.8 M57.8 59.8 Q60.6 56.2 63.4 59.8';
const MOUTH = 'M48 64.4 Q54 72 60 64.4Z';

// Maple, hanging from a branch: the same shading, leaf and happy face as in the game.
const FG = `${DEFS}
<path d="M10 34 Q54 22 98 32" fill="none" stroke="#A8744A" stroke-width="5.5" stroke-linecap="round"/>
<ellipse cx="28" cy="27" rx="5" ry="2.5" fill="#5C9A6B" transform="rotate(-30 28 27)"/>
<ellipse cx="80" cy="24" rx="5" ry="2.5" fill="#5C9A6B" transform="rotate(25 80 24)"/>
<line x1="54" y1="28" x2="54" y2="42.5" stroke="#43294A" stroke-width="1.3" stroke-linecap="round"/>
<circle cx="54" cy="62" r="20" fill="url(#body)"/>
<ellipse cx="46.8" cy="51.6" rx="7.2" ry="4" fill="url(#gloss)" transform="rotate(-30 46.8 51.6)"/>
<g transform="translate(45.6 45.6) rotate(-24)"><line x1="0" y1="0" x2="0" y2="2.9" stroke="#8A3A1C" stroke-width="1"/><polygon points="${LEAF}" fill="#D9532B" stroke="#A33A1A" stroke-width="0.6"/></g>
<path d="${EYES}" fill="none" stroke="#4A2A10" stroke-width="1.8" stroke-linecap="round"/>
<path d="${MOUTH}" fill="#4A2A10"/>
<ellipse cx="44" cy="66" rx="3.2" ry="1.8" fill="#E8706A" opacity="0.75"/>
<ellipse cx="64" cy="66" rx="3.2" ry="1.8" fill="#E8706A" opacity="0.75"/>`;

// The one-colour icon for themed home screens: a silhouette with the face cut out.
const MONO = `<defs><mask id="face"><rect width="108" height="108" fill="#fff"/>
<path d="${EYES}" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round"/><path d="${MOUTH}" fill="#000"/></mask></defs>
<path d="M10 34 Q54 22 98 32" fill="none" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round"/>
<ellipse cx="28" cy="27" rx="5" ry="2.5" fill="#FFFFFF" transform="rotate(-30 28 27)"/>
<ellipse cx="80" cy="24" rx="5" ry="2.5" fill="#FFFFFF" transform="rotate(25 80 24)"/>
<line x1="54" y1="28" x2="54" y2="42.5" stroke="#FFFFFF" stroke-width="1.6"/>
<circle cx="54" cy="62" r="20" fill="#FFFFFF" mask="url(#face)"/>
<g transform="translate(45.6 45.6) rotate(-24)"><polygon points="${LEAF}" fill="#FFFFFF"/></g>`;

const clip = (shape) => `<defs><clipPath id="clip">${shape}</clipPath></defs>`;
const SQUARE = '<rect x="18" y="18" width="72" height="72" rx="16"/>';
const ROUND = '<circle cx="54" cy="54" r="36"/>';
const out = async (buf, file) => {
  await sharp(buf).png().toFile(file);
  console.log('drew ' + file);
};

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, k] of Object.entries(DENSITIES)) {
  const dir = `${RES}/mipmap-${d}`;
  mkdirSync(dir, { recursive: true });
  const layer = Math.round(108 * k);
  const legacy = Math.round(48 * k);
  await out(svg('0 0 108 108', BG, layer), `${dir}/ic_launcher_background.png`);
  await out(svg('0 0 108 108', FG, layer), `${dir}/ic_launcher_foreground.png`);
  await out(svg('0 0 108 108', MONO, layer), `${dir}/ic_launcher_monochrome.png`);
  await out(svg('18 18 72 72', clip(SQUARE) + `<g clip-path="url(#clip)">${BG}${FG}</g>`, legacy), `${dir}/ic_launcher.png`);
  await out(svg('18 18 72 72', clip(ROUND) + `<g clip-path="url(#clip)">${BG}${FG}</g>`, legacy), `${dir}/ic_launcher_round.png`);
}

// The Play Store icon: a full square (Google Play adds the rounded corners and shadow itself).
mkdirSync('store', { recursive: true });
await out(svg('18 18 72 72', BG + FG, 512), 'store/icon-512.png');

// Launch pictures for phones older than Android 12.
const SPLASH = {
  drawable: [480, 800],
  'drawable-port-mdpi': [320, 480], 'drawable-port-hdpi': [480, 800], 'drawable-port-xhdpi': [720, 1280],
  'drawable-port-xxhdpi': [960, 1600], 'drawable-port-xxxhdpi': [1280, 1920],
  'drawable-land-mdpi': [480, 320], 'drawable-land-hdpi': [800, 480], 'drawable-land-xhdpi': [1280, 720],
  'drawable-land-xxhdpi': [1600, 960], 'drawable-land-xxxhdpi': [1920, 1280],
};
for (const [dir, [w, h]] of Object.entries(SPLASH)) {
  const s = Math.round(Math.min(w, h) * 0.42);
  const icon = await sharp(svg('18 18 72 72', HALO + FG, s)).png().toBuffer();
  mkdirSync(`${RES}/${dir}`, { recursive: true });
  await sharp({ create: { width: w, height: h, channels: 4, background: SKY } })
    .composite([{ input: icon, gravity: 'center' }])
    .png()
    .toFile(`${RES}/${dir}/splash.png`);
  console.log(`drew ${RES}/${dir}/splash.png`);
}
