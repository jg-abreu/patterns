import type { APIRoute } from 'astro';
import { loadAllPages } from '../lib/content.ts';

// Machine-readable list for the portfolio: which pages exist and which projects they use.
export const GET: APIRoute = async () => {
	const pages = await loadAllPages();
	const body = pages.map(({ slug, pt, en }) => ({
		slug,
		kind: pt.data.kind,
		title: { pt: pt.data.title, en: en.data.title },
		projects: pt.data.projects,
	}));
	return new Response(JSON.stringify(body, null, 2), { headers: { 'Content-Type': 'application/json' } });
};
