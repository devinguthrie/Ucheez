/**
 * Generates monochrome sandwich notification icon PNGs at all Android densities.
 * Run: node scripts/gen-notification-icon.mjs
 */
import sharp from 'sharp';
import { readFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

const svg = readFileSync(join(root, 'assets', 'notification-icon.svg'));

// Android notification icon sizes (dp → px at each density)
const densities = [
  { name: 'mdpi',    size: 24 },
  { name: 'hdpi',    size: 36 },
  { name: 'xhdpi',   size: 48 },
  { name: 'xxhdpi',  size: 72 },
  { name: 'xxxhdpi', size: 96 },
];

const destDir = join(root, 'android', 'app', 'src', 'main', 'res');

for (const { name, size } of densities) {
  const dir = join(destDir, `drawable-${name}`);
  mkdirSync(dir, { recursive: true });
  const outPath = join(dir, 'notification_icon.png');
  await sharp(svg)
    .resize(size, size)
    .png()
    .toFile(outPath);
  console.log(`✓ drawable-${name}/notification_icon.png (${size}x${size})`);
}

// Also write a 96x96 copy to assets/ for app.json reference
const assetOut = join(root, 'assets', 'notification-icon.png');
await sharp(svg).resize(96, 96).png().toFile(assetOut);
console.log('✓ assets/notification-icon.png');
console.log('Done.');
