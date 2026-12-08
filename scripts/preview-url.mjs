// Works out the stable Cloudflare preview URL for a branch, so the preview-link
// workflow can post it on a pull request. Cloudflare names each preview after
// its branch: `<branch>-<worker>.<subdomain>.workers.dev`. When that first DNS
// label would pass 63 characters, Cloudflare truncates the branch and adds a
// hash it does not document, so no URL is returned and the PR comment points
// at the Workers Builds check instead.

export const WORKER_NAME = 'perth-ai-website';
export const WORKERS_SUBDOMAIN = 'perthai-worker';
const MAX_LABEL = 63;

export function previewAlias(branch) {
  return String(branch)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function previewUrl(branch, { worker = WORKER_NAME, subdomain = WORKERS_SUBDOMAIN } = {}) {
  const alias = previewAlias(branch);
  if (!alias) return null;
  const label = `${alias}-${worker}`;
  if (label.length > MAX_LABEL) return null;
  return `https://${label}.${subdomain}.workers.dev/`;
}
