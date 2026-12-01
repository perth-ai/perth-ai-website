export const productionSite = 'https://perthai.org';

// Only the public domain is eligible. Preview branches must stay unlisted even
// when Cloudflare gives them the production build variables.
export function indexingConfig(env = process.env) {
  const site = env.SITE_URL || env.CF_PAGES_URL || productionSite;
  const branch = env.WORKERS_CI_BRANCH || env.CF_PAGES_BRANCH;
  const production = new URL(site).origin === productionSite;
  const allowIndexing = production && (!branch || branch === 'main') &&
    (env.ALLOW_INDEXING === undefined || env.ALLOW_INDEXING === 'true');
  return { site, allowIndexing };
}
