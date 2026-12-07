// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

const site = 'https://patterns.joaoabreu.dev';

// https://astro.build/config
export default defineConfig({
	site,
	output: 'static',
	i18n: {
		defaultLocale: 'en',
		locales: ['en', 'pt'],
		routing: {
			// Every page lives under /en/ or /pt/, and / goes to /en/ (nginx answers with a 301;
			// src/pages/index.astro is the static fallback). No browser-language detection.
			prefixDefaultLocale: true,
		},
	},
	integrations: [
		mdx(),
		sitemap({
			// Each URL lists its other-language version as an hreflang alternate.
			i18n: { defaultLocale: 'en', locales: { en: 'en-US', pt: 'pt-BR' } },
			// The root only redirects.
			filter: (page) => page !== `${site}/`,
		}),
	],
});
