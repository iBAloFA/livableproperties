import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Deployed as a GitHub project site. For the custom domain (livable.ng):
// set site: 'https://livable.ng', base: '/', and add public/CNAME with "livable.ng".
export default defineConfig({
  site: 'https://ibalofa.github.io',
  base: '/livableproperties',
  trailingSlash: 'ignore',
  build: {
    inlineStylesheets: 'auto',
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'viewport',
  },
  integrations: [
    sitemap({
      filter: (page) => !page.includes('/admin'),
    }),
  ],
});
