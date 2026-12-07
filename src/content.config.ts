import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// One folder per page: src/content/pages/<slug>/{pt.mdx,en.mdx,diagram.ts}. Entry id is "<slug>/<locale>".
// Folders starting with "_" are drafts and are ignored.
const pages = defineCollection({
	loader: glob({ pattern: '[!_]*/{pt,en}.mdx', base: './src/content/pages' }),
	schema: z.object({
		title: z.string().min(1),
		summary: z.string().min(1),
		kind: z.enum(['pattern', 'system-design']),
		tags: z.array(z.string()),
		order: z.number(),
		projects: z.array(z.object({ repo: z.string().min(1), portfolioId: z.string().min(1).optional() })),
	}),
});

export const collections = { pages };
