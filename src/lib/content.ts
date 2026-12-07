import { getCollection, type CollectionEntry } from 'astro:content';
import { validatePage } from './diagram/validate.ts';
import type { PageDiagrams } from './diagram/types.ts';

export type PageEntry = CollectionEntry<'pages'>;
export interface Page {
	slug: string;
	pt: PageEntry;
	en: PageEntry;
	diagrams: PageDiagrams;
}

/** Every content page, sorted by `order`. Throws one error listing every problem found. */
export async function loadAllPages(): Promise<Page[]> {
	const diagrams = import.meta.glob<{ default: PageDiagrams }>('/src/content/pages/[!_]*/diagram.ts', { eager: true });
	const byDiagram = new Map<string, PageDiagrams>();
	for (const [path, mod] of Object.entries(diagrams)) {
		byDiagram.set(path.split('/').at(-2)!, mod.default);
	}

	const entries = new Map<string, { pt?: PageEntry; en?: PageEntry }>();
	for (const entry of await getCollection('pages')) {
		const [slug, locale] = entry.id.split('/');
		if (locale !== 'pt' && locale !== 'en') continue;
		entries.set(slug, { ...entries.get(slug), [locale]: entry });
	}

	const slugs = new Set([...byDiagram.keys(), ...entries.keys()]);
	const problems: string[] = [];
	const pages: Page[] = [];
	for (const slug of [...slugs].sort()) {
		const { pt, en } = entries.get(slug) ?? {};
		const diagram = byDiagram.get(slug);
		const missing = [!pt && 'pt.mdx', !en && 'en.mdx', !diagram && 'diagram.ts'].filter(Boolean);
		if (missing.length > 0) {
			problems.push(`${slug}: missing ${missing.join(', ')}`);
			continue;
		}
		try {
			problems.push(...validatePage(diagram!, slug));
		} catch (error) {
			problems.push(`${slug}: diagram.ts is malformed: ${error instanceof Error ? error.message : String(error)}`);
			continue;
		}
		pages.push({ slug, pt: pt!, en: en!, diagrams: diagram! });
	}

	if (problems.length > 0) throw new Error(`Invalid content:\n${problems.join('\n')}`);
	return pages.sort((a, b) => a.pt.data.order - b.pt.data.order || a.slug.localeCompare(b.slug));
}
