/**
 * Generates app icon PNGs and Android mipmap WEBPs from assets/icon.svg.
 *
 * Outputs:
 *   assets/icon.png                                    — 1024×1024 (iOS + Expo default)
 *   assets/adaptive-icon.png                           — 1024×1024 (Android foreground, transparent bg)
 *   android/.../mipmap-{density}/ic_launcher.webp      — legacy full icon
 *   android/.../mipmap-{density}/ic_launcher_round.webp
 *   android/.../mipmap-{density}/ic_launcher_foreground.webp
 *
 * Usage: node scripts/gen-app-icon.mjs
 */
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

const svgFull = readFileSync(resolve(root, 'assets/icon.svg'));

// Adaptive foreground: same sandwich, no background rect
const svgAdaptive = svgFull.toString().replace(
  /<rect width="1024" height="1024" fill="#1A1410"\/>/,
  ''
);

// Android mipmap density map
// ic_launcher / ic_launcher_round: legacy full icon sizes
// ic_launcher_foreground: adaptive foreground (108dp grid = 1.5× legacy)
const DENSITIES = [
  { name: 'mdpi',    legacy: 48,  foreground: 108 },
  { name: 'hdpi',    legacy: 72,  foreground: 162 },
  { name: 'xhdpi',   legacy: 96,  foreground: 216 },
  { name: 'xxhdpi',  legacy: 144, foreground: 324 },
  { name: 'xxxhdpi', legacy: 192, foreground: 432 },
];

const mipmapBase = resolve(root, 'android/app/src/main/res');

async function run() {
  // ── assets/ outputs ──────────────────────────────────────────
  await sharp(Buffer.from(svgFull)).resize(1024, 1024).png()
    .toFile(resolve(root, 'assets/icon.png'));
  console.log('✓ assets/icon.png');

  await sharp(Buffer.from(svgAdaptive)).resize(1024, 1024).png()
    .toFile(resolve(root, 'assets/adaptive-icon.png'));
  console.log('✓ assets/adaptive-icon.png');

  // ── Android mipmap outputs ───────────────────────────────────
  for (const { name, legacy, foreground } of DENSITIES) {
    const dir = `${mipmapBase}/mipmap-${name}`;

    // Legacy full icon (ic_launcher + ic_launcher_round)
    const legacyBuf = await sharp(Buffer.from(svgFull))
      .resize(legacy, legacy)
      .webp({ lossless: true })
      .toBuffer();
    writeFileSync(`${dir}/ic_launcher.webp`, legacyBuf);
    writeFileSync(`${dir}/ic_launcher_round.webp`, legacyBuf);
    console.log(`✓ mipmap-${name}/ic_launcher.webp  (${legacy}×${legacy})`);

    // Adaptive foreground (transparent background)
    await sharp(Buffer.from(svgAdaptive))
      .resize(foreground, foreground)
      .webp({ lossless: true })
      .toFile(`${dir}/ic_launcher_foreground.webp`);
    console.log(`✓ mipmap-${name}/ic_launcher_foreground.webp  (${foreground}×${foreground})`);
  }

  console.log('\nDone. Also update iconBackground in colors.xml if needed.');
}

run().catch(err => { console.error(err); process.exit(1); });
