import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { indexingConfig } from './indexing.mjs';

const descriptions = {
  agenda: 'Explore the talks, workshops and hackathon at AI Disrupt Summit 2026 in Perth on 12 December.',
  speakers: 'Meet the speakers sharing practical AI experience at AI Disrupt Summit 2026 in Perth.',
  expo: 'Discover the exhibitors and projects at the AI Disrupt Summit 2026 expo in Perth.',
  hackathon: 'Join the AI Disrupt Summit 2026 hackathon in Perth. Find registration details and what to bring.',
  workshops: 'Find hands-on AI workshops and registration details for AI Disrupt Summit 2026 in Perth.',
  sponsors: 'Meet the sponsors supporting AI Disrupt Summit 2026 and the Perth AI community.',
};
const escape = (value) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const unlisted = (path) => /^\/(?:404(?:\.html|\/)?|thanks\/?|ddd-2026(?:\/.*)?|summit-2026\/info(?:\/.*)?)$/.test(path);

async function htmlFiles(dir) {
  const files = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await htmlFiles(path));
    else if (entry.name.endsWith('.html')) files.push(path);
  }
  return files;
}

// Scan actual output, including hand-written public/ HTML that Astro's route
// manifest (and a normal route-only sitemap) cannot see.
export async function writeSearchMetadata(directory, { site, allowIndexing }) {
  const urls = [];
  for (const file of await htmlFiles(directory)) {
    const path = '/' + relative(directory, file).replace(/\\/g, '/').replace(/index\.html$/, '');
    let html = await readFile(file, 'utf8');
    const canonical = new URL(path, site).href;
    const excluded = unlisted(path) || /<meta\b[^>]*name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html);
    const additions = [];
    if ((!allowIndexing || excluded) && !/<meta\b[^>]*name=["']robots["']/i.test(html)) {
      additions.push('<meta name="robots" content="noindex, nofollow">');
    }
    const section = path.match(/^\/summit-2026\/([^/]+)\/$/)?.[1];
    if (section && descriptions[section]) {
      const title = html.match(/<title>(.*?)<\/title>/s)?.[1] ?? 'AI Disrupt Summit 2026';
      if (!/rel=["']canonical["']/.test(html)) additions.push(`<link rel="canonical" href="${escape(canonical)}">`);
      if (!/name=["']description["']/.test(html)) additions.push(`<meta name="description" content="${escape(descriptions[section])}">`);
      if (!/property=["']og:title["']/.test(html)) additions.push(
        '<meta property="og:type" content="website">',
        `<meta property="og:title" content="${escape(title)}">`,
        `<meta property="og:description" content="${escape(descriptions[section])}">`,
        `<meta property="og:url" content="${escape(canonical)}">`,
        `<meta property="og:image" content="${escape(new URL('/og-perth-ai.jpg', site).href)}">`,
        '<meta property="og:image:alt" content="Perth AI logo">',
        '<meta name="twitter:card" content="summary_large_image">',
      );
    }
    if (additions.length) {
      html = html.replace(/<\/head>/i, additions.join('\n') + '\n</head>');
      await writeFile(file, html);
    }
    if (allowIndexing && !excluded && !/<meta\b[^>]*http-equiv=["']refresh["']/i.test(html)) urls.push(canonical);
  }
  await writeFile(join(directory, 'sitemap.xml'), '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    [...new Set(urls)].sort().map((url) => `  <url><loc>${escape(url)}</loc></url>`).join('\n') + '\n</urlset>\n');
  await writeFile(join(directory, 'robots.txt'), 'User-agent: *\nAllow: /\n' +
    (allowIndexing ? `\nSitemap: ${new URL('/sitemap.xml', site).href}\n` : ''));
  if (!allowIndexing) {
    const headersPath = join(directory, '_headers');
    const headers = await readFile(headersPath, 'utf8');
    // Add to the existing global rule, avoiding a duplicate /* declaration.
    await writeFile(headersPath, headers.replace(/^\/\*\s*$/m, '/*\n  X-Robots-Tag: noindex, nofollow'));
  }
  return urls;
}

/** @returns {import('astro').AstroIntegration} */
export default function searchMetadata() {
  let clientDirectory;
  return {
    name: 'perth-ai-search-metadata',
    hooks: {
      'astro:config:done': ({ config }) => { clientDirectory = config.build.client; },
      'astro:build:done': async ({ logger }) => {
        const urls = await writeSearchMetadata(fileURLToPath(clientDirectory), indexingConfig());
        logger.info(`Sitemap generated with ${urls.length} public pages.`);
      },
    },
  };
}
