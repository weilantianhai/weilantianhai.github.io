// @ts-check
import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import tailwindcss from '@tailwindcss/vite';
import remarkHtmlLive from './src/lib/remark-html-live.mjs';

/** @type {Record<string, string | undefined> | undefined} */
const nodeEnv = Reflect.get(globalThis, 'process')?.env;
const site = nodeEnv?.SITE_URL || 'https://weilantianhai.github.io';
const base = nodeEnv?.BASE_PATH || '/';

export default defineConfig({
  output: 'static',
  site,
  base,
  vite: {
    plugins: [tailwindcss()],
  },
  markdown: {
    processor: unified({
      remarkPlugins: [remarkHtmlLive],
    }),
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark-dimmed',
      },
      wrap: true,
    },
  },
});
