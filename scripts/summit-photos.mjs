// Adds a folder of AI Disrupt Summit 2026 photos to the site.
//
// Curate first. The gallery is a best-of, not a dump of every frame: pick one
// good shot per moment, skip near-duplicates and blurry frames, and copy just
// those originals into the folder you pass here.
//
//   node scripts/summit-photos.mjs <folder-of-originals> <camera-id> "<photo credit>"
//   node scripts/summit-photos.mjs "C:/photos/01 - susannah-cam" susannah-cam "Susannah"
//
// Pass "" as the credit if the photographer isn't confirmed yet. While any
// camera has an empty credit, the gallery shows no credit line at all.
//
// For each JPEG in the folder it writes two WebP files under
// public/images/2026/1212-disrupt-summit/photos/<camera-id>/:
//   <name>.webp        1600px on the long edge, what the gallery links to
//   thumb/<name>.webp  560px on the long edge, what the gallery grid shows
// Rotation from the camera is applied and all metadata (including any GPS) is
// stripped. Then it records the camera's photos in src/data/summit2026Photos.json,
// which /summit-2026/photos/ reads. Running it again for the same camera id
// replaces that camera's entry, so it's safe to re-run.
//
// Needs sharp, which Astro installs for its own image handling.

import { readdirSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, parse } from 'node:path';
import { fileURLToPath } from 'node:url';

const [source, cameraId, credit] = process.argv.slice(2);
if (!source || !cameraId || credit === undefined) {
  console.error('Usage: node scripts/summit-photos.mjs <folder-of-originals> <camera-id> "<photo credit>"');
  process.exit(1);
}
if (!/^[a-z0-9-]+$/.test(cameraId)) {
  console.error('camera-id must be lower-case letters, numbers and dashes, e.g. susannah-cam');
  process.exit(1);
}

let sharp;
try {
  sharp = (await import('sharp')).default;
} catch {
  console.error('sharp is not installed. Run `npm install` first.');
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'images', '2026', '1212-disrupt-summit', 'photos', cameraId);
const dataFile = join(root, 'src', 'data', 'summit2026Photos.json');
mkdirSync(join(outDir, 'thumb'), { recursive: true });

const files = readdirSync(source)
  .filter((f) => /\.jpe?g$/i.test(f))
  .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }));
if (files.length === 0) {
  console.error(`No JPEGs found in ${source}`);
  process.exit(1);
}

async function convert(file) {
  // URL-safe: "2(1).jpg" becomes "2-1".
  const name = parse(file).name.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/-+$/, '');
  const input = sharp(join(source, file)).rotate();
  const full = await input
    .clone()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 72 })
    .toFile(join(outDir, `${name}.webp`));
  const thumb = await input
    .clone()
    .resize({ width: 560, height: 560, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 70 })
    .toFile(join(outDir, 'thumb', `${name}.webp`));
  return { file: name, width: full.width, height: full.height, thumbWidth: thumb.width, thumbHeight: thumb.height };
}

const photos = new Array(files.length);
let next = 0;
let done = 0;
async function worker() {
  while (next < files.length) {
    const i = next++;
    photos[i] = await convert(files[i]);
    if (++done % 50 === 0 || done === files.length) console.log(`${done}/${files.length}`);
  }
}
await Promise.all(Array.from({ length: 4 }, worker));

const data = existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, 'utf8')) : { cameras: [] };
const entry = { id: cameraId, credit, photos };
const at = data.cameras.findIndex((c) => c.id === cameraId);
if (at === -1) data.cameras.push(entry);
else data.cameras[at] = entry;
data.cameras.sort((a, b) => a.id.localeCompare(b.id));
writeFileSync(dataFile, JSON.stringify(data, null, 2) + '\n');

console.log(`Added ${photos.length} photos from ${cameraId} to ${dataFile}`);
