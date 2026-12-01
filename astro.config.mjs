// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

import cloudflare from "@astrojs/cloudflare";
import { indexingConfig } from './scripts/indexing.mjs';
import searchMetadata from './scripts/search-metadata.mjs';

// Canonical URLs default to the live domain. Preview branches stay unlisted.
const { site } = indexingConfig();

// https://astro.build/config
export default defineConfig({
  site,
  integrations: [searchMetadata()],

  vite: {
    plugins: [tailwindcss()],
  },

  adapter: cloudflare()
});
