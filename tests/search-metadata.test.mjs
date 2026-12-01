import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { indexingConfig } from '../scripts/indexing.mjs';
import { writeSearchMetadata } from '../scripts/search-metadata.mjs';

test('only the production domain and branch can be indexed', () => {
  assert.equal(indexingConfig({}).allowIndexing, true);
  assert.equal(indexingConfig({ WORKERS_CI_BRANCH: 'main' }).allowIndexing, true);
  for (const env of [
    { ALLOW_INDEXING: 'false' }, { ALLOW_INDEXING: 'TRUE' },
    { SITE_URL: 'http://localhost:4321', ALLOW_INDEXING: 'true' },
    { SITE_URL: 'https://demo.workers.dev', ALLOW_INDEXING: 'true' },
    { CF_PAGES_URL: 'https://demo.pages.dev', ALLOW_INDEXING: 'true' },
    { WORKERS_CI_BRANCH: 'fix/seo', ALLOW_INDEXING: 'true' },
    { CF_PAGES_BRANCH: 'fix/seo', SITE_URL: 'https://perthai.org', ALLOW_INDEXING: 'true' },
  ]) assert.equal(indexingConfig(env).allowIndexing, false, JSON.stringify(env));
});

for (const preview of [false, true]) test(`built metadata and discovery: ${preview ? 'preview' : 'production'}`, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'perth-ai-seo-'));
  try {
    for (const file of ['index.html', 'thanks/index.html', '404.html', 'ddd-2026/index.html', 'ddd-2026/admin.html', 'summit-2026/info/index.html', 'summit-2026/agenda/index.html', 'about/index.html', 'old/index.html']) {
      await mkdir(join(dir, file, '..'), { recursive: true });
      const special = file.startsWith('about/') ? '<meta name="robots" content="noindex, nofollow">' : file.startsWith('old/') ? '<meta http-equiv="refresh" content="0;url=/">' : '';
      await writeFile(join(dir, file), `<html><head><title>Perth AI</title>${special}</head><body><h1>Content unchanged</h1></body></html>`);
    }
    await writeFile(join(dir, '_headers'), '/*\n  X-Content-Type-Options: nosniff\n');
    const urls = await writeSearchMetadata(dir, indexingConfig(preview ? { WORKERS_CI_BRANCH: 'preview' } : {}));
    assert.deepEqual(urls.sort(), preview ? [] : ['https://perthai.org/', 'https://perthai.org/summit-2026/agenda/']);
    const sitemap = await readFile(join(dir, 'sitemap.xml'), 'utf8');
    assert.doesNotMatch(sitemap, /thanks|404|ddd-2026|info|about|old/);
    const agenda = await readFile(join(dir, 'summit-2026/agenda/index.html'), 'utf8');
    assert.match(agenda, /rel="canonical" href="https:\/\/perthai.org\/summit-2026\/agenda\/"/);
    assert.match(agenda, /name="description"/);
    assert.match(agenda, /<h1>Content unchanged<\/h1>/);
    assert.equal(agenda.includes('noindex'), preview);
    for (const file of ['thanks/index.html', '404.html', 'ddd-2026/index.html', 'summit-2026/info/index.html']) {
      assert.match(await readFile(join(dir, file), 'utf8'), /noindex/);
    }
    assert.equal((await readFile(join(dir, '_headers'), 'utf8')).includes('X-Robots-Tag'), preview);
    assert.equal((await readFile(join(dir, 'robots.txt'), 'utf8')).includes('Sitemap:'), !preview);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
