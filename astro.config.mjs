// @ts-check
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

const site = 'https://patterns.joaoabreu.dev';

// https://astro.build/config
export default defineConfig({
	site,
	output: 'static',
	// Content-Security-Policy as a <meta> tag on every page, with hashes for every script and style
	// Astro renders (the inline head, pre-fit and fallback scripts included). The site loads nothing
	// from other origins: snippets are fetched from GitHub at build time only.
	security: {
		csp: {
			directives: [
				"default-src 'self'",
				"base-uri 'none'",
				"object-src 'none'",
				"form-action 'none'",
				"img-src 'self'",
				"font-src 'self'",
				"connect-src 'self'",
			],
			// Shiki's syntax highlighting uses inline style attributes on the code lines.
			styleDirective: {
				resources: ["'self'", { resource: "'unsafe-inline'", kind: 'attribute' }],
			},
		},
	},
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
