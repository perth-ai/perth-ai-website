import test from 'node:test';
import assert from 'node:assert/strict';
import { previewUrl } from '../scripts/preview-url.mjs';

test('branch names map to the URLs Cloudflare uses', () => {
  // Each of these matches a preview Cloudflare built for this repository.
  assert.equal(
    previewUrl('claude/project-thread-hmekxz'),
    'https://claude-project-thread-hmekxz-perth-ai-website.perthai-worker.workers.dev/',
  );
  assert.equal(
    previewUrl('feature/replace-csiro-with-uq'),
    'https://feature-replace-csiro-with-uq-perth-ai-website.perthai-worker.workers.dev/',
  );
  assert.equal(
    previewUrl('chore/site-polish'),
    'https://chore-site-polish-perth-ai-website.perthai-worker.workers.dev/',
  );
});

test('upper case and punctuation become lower case and dashes', () => {
  assert.equal(
    previewUrl('Feature/New_Page'),
    'https://feature-new-page-perth-ai-website.perthai-worker.workers.dev/',
  );
});

test('names too long for one DNS label get no guessed URL', () => {
  // 47 characters of branch plus "-perth-ai-website" makes 64.
  assert.equal(previewUrl('a'.repeat(47)), null);
  assert.ok(previewUrl('a'.repeat(46)));
  assert.equal(previewUrl('///'), null);
});
