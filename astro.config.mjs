// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

import cloudflare from "@astrojs/cloudflare";
import { indexingConfig } from './scripts/indexing.mjs';
import searchMetadata from './scripts/search-metadata.mjs';

// Canonical URLs default to the live domain. Preview branches stay unlisted.
const { site, allowIndexing } = indexingConfig();

// https://astro.build/config
export default defineConfig({
  site,
  integrations: [searchMetadata()],

  vite: {
    plugins: [tailwindcss()],
    // Prerendering runs in workerd, which does not inherit the build process's
    // environment. Embed only the resolved public indexing decision.
    define: {
      'import.meta.env.PERTH_AI_INDEXABLE': JSON.stringify(allowIndexing),
    },
  },

  // No Astro sessions. Left on, the adapter adds a SESSION KV binding with no
  // namespace ID, which `wrangler preview` rejects, so every branch preview
  // fails. Nothing here uses Astro.session. See docs/deployment.md.
  session: false,

  adapter: cloudflare()
});
