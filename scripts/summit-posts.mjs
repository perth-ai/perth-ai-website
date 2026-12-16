// Adds LinkedIn posts about AI Disrupt Summit 2026 to the site.
//
//   node scripts/summit-posts.mjs <path-to-linkedin-folder>
//   node scripts/summit-posts.mjs ../../disrupt-summit-26-assets/linkedin
//
// Choose the posts first: src/data/summit2026Posts.json holds the groups, the
// order and the alt text, all edited by hand. Each post needs an id and alt.
// This script then reads <folder>/snippet/<id>.png and <folder>/raw/posts.json
// and, for every post in the data file:
//   - writes public/images/2026/1212-disrupt-summit/linkedin/<id>.webp
//   - fills in author, url, width and height in the data file.
// Safe to re-run. Look at every image afterwards.
//
// The screenshots must already be free of anything about the person who took
// them (profile photo, 1st/2nd labels, Follow buttons). The collector in the
// disrupt-summit-26-assets repo removes those when it saves each one.
//
// Needs sharp, which Astro installs for its own image handling.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const [source] = process.argv.slice(2);
if (!source || !existsSync(join(source, 'raw', 'posts.json'))) {
  console.error('Usage: node scripts/summit-posts.mjs <path-to-linkedin-folder>');
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'public', 'images', '2026', '1212-disrupt-summit', 'linkedin');
const dataFile = join(root, 'src', 'data', 'summit2026Posts.json');
mkdirSync(outDir, { recursive: true });

async function convert(post) {
  const input = sharp(join(source, 'snippet', `${post.id}.png`));
  const { width, height } = await input.webp({ quality: 82 }).toFile(join(outDir, `${post.id}.webp`));
  return { width, height };
}

const collected = new Map(
  JSON.parse(readFileSync(join(source, 'raw', 'posts.json'), 'utf8')).map((p) => [p.id, p]),
);
const file = JSON.parse(readFileSync(dataFile, 'utf8'));
let count = 0;
for (const group of file.groups) {
  for (const post of group.posts) {
    const found = collected.get(post.id);
    if (!found) throw new Error(`Post ${post.id} is not in ${source}/raw/posts.json`);
    post.author ??= found.author;
    post.url = found.url;
    Object.assign(post, await convert(post));
    count++;
  }
}
writeFileSync(dataFile, JSON.stringify(file, null, 2) + '\n');
console.log(`Wrote ${count} posts to ${outDir}`);
