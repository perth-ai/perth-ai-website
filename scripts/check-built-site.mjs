// Check actual workerd-rendered HTML, not just the metadata helper's fixtures.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const mode = process.argv[2];
assert.ok(['production', 'preview'].includes(mode), 'Usage: node scripts/check-built-site.mjs production|preview');
const directory = resolve('dist/client');
const read = (path) => readFile(join(directory, path), 'utf8');
// Attribute order varies, so test each <meta> tag on its own.
const noindex = (html) => [...html.matchAll(/<meta\b[^>]*>/gi)].some(([tag]) =>
  /\bname=["']robots["']/i.test(tag) && /\bcontent=["'][^"']*noindex/i.test(tag));
const sitemap = await read('sitemap.xml');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const headers = await read('_headers');
const robots = await read('robots.txt');

// The summit's Event data lists its speakers, read from the speakers page at
// build time (see src/pages/summit-2026.astro). Every card must yield a name.
{
  const cards = (await read('summit-2026/speakers/index.html')).match(/class="speaker-card"/g)?.length ?? 0;
  const summit = await read('summit-2026/index.html');
  const ld = JSON.parse(summit.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const performers = ld.performer ?? [];
  assert.ok(cards > 0, 'No speaker cards found on /summit-2026/speakers/');
  assert.ok(performers.length >= cards, `Summit Event data lists ${performers.length} performers for ${cards} speaker cards`);
  for (const person of performers) assert.ok(person.name && !/[<&]/.test(person.name), `Bad performer name: ${person.name}`);
  // The summit is over, so the Event has no ticket offer. If a future summit adds
  // one back, Google flags an Offer without validFrom, and an empty price or
  // currency hides the ticket, so check those fields whenever offers exist.
  if (ld.offers) {
    for (const key of ['url', 'price', 'priceCurrency', 'availability', 'validFrom']) assert.ok(ld.offers[key], `Summit Event offer is missing ${key}`);
  }
}

async function htmlFiles(dir) {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) result.push(...await htmlFiles(path));
    else if (entry.name.endsWith('.html')) result.push(path);
  }
  return result;
}

if (mode === 'preview') {
  assert.equal(urls.length, 0, 'Preview sitemap must be empty');
  assert.doesNotMatch(robots, /Sitemap:/i, 'Preview robots must not advertise production sitemap');
  assert.match(headers, /^\/\*\r?\n(?:[ \t]+[^\n]*\n)*?[ \t]+X-Robots-Tag: noindex/im,
    'Preview needs a global noindex header');
  const files = await htmlFiles(directory);
  assert.ok(files.length > 0, 'Expected generated HTML');
  for (const file of files) assert.ok(noindex(await readFile(file, 'utf8')), `${file} must be noindex`);
  console.log(`Preview verified: ${files.length} HTML pages noindex, global header, empty sitemap.`);
} else {
  assert.equal(new Set(urls).size, urls.length, 'Duplicate sitemap URLs');
  for (const path of ['/', '/events/', '/summit-2026/', '/summit-2026/agenda/']) {
    assert.ok(urls.includes(`https://perthai.org${path}`), `Missing public page ${path}`);
  }
  for (const href of urls) {
    const url = new URL(href);
    assert.equal(url.origin, 'https://perthai.org', 'Unexpected sitemap origin');
    const file = resolve(directory, '.' + url.pathname, url.pathname.endsWith('/') ? 'index.html' : '');
    assert.ok(file.startsWith(directory + '\\') || file.startsWith(directory + '/'), 'Invalid sitemap path');
    const html = await readFile(file, 'utf8');
    assert.equal(noindex(html), false, `Sitemap lists noindex page ${href}`);
    assert.ok(html.includes(`rel="canonical" href="${href}"`), `Canonical mismatch at ${href}`);
  }
  assert.match(robots, /Sitemap: https:\/\/perthai\.org\/sitemap\.xml/);
  assert.doesNotMatch(headers, /^\/\*\r?\n(?:[ \t]+[^\n]*\n)*?[ \t]+X-Robots-Tag: noindex/im,
    'Production must not have a global noindex header');
  for (const file of ['thanks/index.html', '404.html', 'ddd-2026/index.html', 'summit-2026/info/index.html']) {
    assert.ok(noindex(await read(file)), `${file} must stay noindex`);
  }
  console.log(`Production verified: ${urls.length} canonical, indexable sitemap URLs; utility pages excluded.`);
}
