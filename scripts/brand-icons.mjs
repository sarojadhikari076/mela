/**
 * Writes every icon, favicon and splash from the one mark, `CANOPY_PATHS` in `@mela/contracts`
 * (decision 1054): the apps' store icons, Android's adaptive and monochrome layers, the splash
 * marks, and each Next app's favicon, Apple icon and install icons. Run it after the mark or a
 * layout below changes, then rebuild the apps' native projects (`expo prebuild`) to see them:
 *
 *   pnpm --filter @mela/contracts build && node scripts/brand-icons.mjs
 *
 * Each layout says how much of the image the drawing spans across (x 2 to 62 of its 64 units), and
 * on what: the marigold square the stores and iOS round off themselves, a tile with 20% corners for
 * a browser, or nothing for Android's layers and the splash, which the system grounds.
 */
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

import { BRAND_COLOURS, CANOPY_BOUNDS, CANOPY_PATHS } from '../packages/contracts/dist/index.js';

// The API already ships sharp, for covers; the repository's root has no image library of its own.
const sharp = createRequire(new URL('../apps/api/package.json', import.meta.url))('sharp');

const { marigold, ink } = BRAND_COLOURS;

const APPS = ['mobile', 'business'];
const SITES = ['web', 'dashboard', 'door'];

/** Each file: its size, its ground, the mark's colour, and how much of the width it spans. */
const LAYOUTS = [
  ...APPS.flatMap((app) => [
    { out: `apps/${app}/assets/icon.png`, size: 1024, ground: 'square', mark: ink, spans: 0.66 },
    // Android's safe zone is the middle 66%, and launchers mask the rest to their own shape.
    {
      out: `apps/${app}/assets/adaptive-icon.png`,
      size: 1024,
      ground: null,
      mark: ink,
      spans: 0.508,
    },
    {
      out: `apps/${app}/assets/monochrome-icon.png`,
      size: 1024,
      ground: null,
      mark: '#ffffff',
      spans: 0.508,
    },
    // The splash plugin sets the mark's width on screen; the image is the mark alone.
    { out: `apps/${app}/assets/splash.png`, size: 1024, ground: null, mark: ink, spans: 1 },
    {
      out: `apps/${app}/assets/splash-dark.png`,
      size: 1024,
      ground: null,
      mark: marigold,
      spans: 1,
    },
  ]),
  ...SITES.flatMap((site) => [
    { out: `apps/${site}/src/app/icon.svg`, size: 32, ground: 'tile', mark: ink, spans: 0.75 },
    { out: `apps/${site}/src/app/favicon.ico`, size: 48, ground: 'tile', mark: ink, spans: 0.75 },
    {
      out: `apps/${site}/src/app/apple-icon.png`,
      size: 180,
      ground: 'square',
      mark: ink,
      spans: 0.689,
    },
    { out: `apps/${site}/public/icon-192.png`, size: 192, ground: 'tile', mark: ink, spans: 0.75 },
    { out: `apps/${site}/public/icon-512.png`, size: 512, ground: 'tile', mark: ink, spans: 0.75 },
    // A maskable icon keeps its mark inside the middle 80% circle a launcher may cut it to.
    {
      out: `apps/${site}/public/icon-maskable-512.png`,
      size: 512,
      ground: 'square',
      mark: ink,
      spans: 0.6016,
    },
  ]),
];

const round = (value) => Math.round(value * 10_000) / 10_000;

/** The mark, its middle on the image's middle, `spans` of the width across, on its ground. */
function svgFor({ size, ground, mark, spans }) {
  const { left, top, right, bottom } = CANOPY_BOUNDS;
  const scale = (spans * size) / (right - left);
  const x = size / 2 - ((left + right) / 2) * scale;
  const y = size / 2 - ((top + bottom) / 2) * scale;
  const grounds = {
    square: `<rect width="${size}" height="${size}" fill="${marigold}"/>`,
    tile: `<rect width="${size}" height="${size}" rx="${round(size * 0.2)}" fill="${marigold}"/>`,
  };
  const paths = CANOPY_PATHS.map((path) => `<path d="${path}"/>`).join('');

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    (ground ? grounds[ground] : '') +
    `<g transform="translate(${round(x)} ${round(y)}) scale(${round(scale)})" fill="${mark}">${paths}</g>` +
    '</svg>'
  );
}

/** One PNG in an ICO, as browsers read it: a six-byte header, one sixteen-byte entry, the image. */
function icoOf(png, size) {
  const header = Buffer.alloc(22);

  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt8(size % 256, 6);
  header.writeUInt8(size % 256, 7);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18);

  return Buffer.concat([header, png]);
}

for (const layout of LAYOUTS) {
  const svg = svgFor(layout);

  if (layout.out.endsWith('.svg')) {
    await writeFile(layout.out, svg);
  } else {
    const png = await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();

    await writeFile(layout.out, layout.out.endsWith('.ico') ? icoOf(png, layout.size) : png);
  }

  console.log(layout.out);
}
