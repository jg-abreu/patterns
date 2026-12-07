export type Locale = 'en' | 'pt';
export const locales: Locale[] = ['en', 'pt'];
export const defaultLocale: Locale = 'en';

export const localeTags: Record<Locale, string> = { en: 'en-US', pt: 'pt-BR' };
export const localeNames: Record<Locale, string> = { en: 'English', pt: 'Português' };

export const en = {
	prev: 'Previous',
	next: 'Next',
	play: 'Play',
	pause: 'Pause',
	stepOf: 'step {n} of {total}',
	chapterStory: 'The story',
	chapterMine: 'In my project',
	chapters: 'Chapters',
	viewOnGitHub: 'View on GitHub',
	whereItAppears: 'Where it appears',
	designPatterns: 'Design patterns',
	systemDesign: 'System design',
	siteDescription:
		'Design patterns and system design explained with step-by-step animated diagrams: first a short story, then the same idea in the real code of my projects.',
	indexTitle: 'Design patterns and system design',
	notFoundTitle: 'Page not found',
	notFoundText: 'This address does not match any page.',
	backToIndex: 'See all patterns',
	skipToContent: 'Skip to content',
	language: 'Language',
	theme: 'Switch theme',
	byAuthor: 'by João Abreu',
} as const;

export type UiKey = keyof typeof en;

const pt: Record<UiKey, string> = {
	prev: 'Anterior',
	next: 'Próximo',
	play: 'Reproduzir',
	pause: 'Pausar',
	stepOf: 'passo {n} de {total}',
	chapterStory: 'A história',
	chapterMine: 'No meu projeto',
	chapters: 'Capítulos',
	viewOnGitHub: 'Ver no GitHub',
	whereItAppears: 'Onde aparece',
	designPatterns: 'Padrões de projeto',
	systemDesign: 'Design de sistemas',
	siteDescription:
		'Padrões de projeto e design de sistemas explicados com diagramas animados, passo a passo: primeiro uma história curta, depois a mesma ideia no código real dos meus projetos.',
	indexTitle: 'Padrões de projeto e design de sistemas',
	notFoundTitle: 'Página não encontrada',
	notFoundText: 'Este endereço não corresponde a nenhuma página.',
	backToIndex: 'Ver todos os padrões',
	skipToContent: 'Pular para o conteúdo',
	language: 'Idioma',
	theme: 'Trocar tema',
	byAuthor: 'por João Abreu',
};

const dictionaries: Record<Locale, Record<UiKey, string>> = { en, pt };

export function t(locale: Locale, key: UiKey): string {
	return dictionaries[locale][key];
}

export function isLocale(value: unknown): value is Locale {
	return value === 'en' || value === 'pt';
}

/** `/en/`, or `/pt/observer/` when a slug is given. */
export function localePath(locale: Locale, slug?: string): string {
	return slug ? `/${locale}/${slug}/` : `/${locale}/`;
}

/** The <title>: "Observer · patterns" on a page, the localized site title on the index. */
export function documentTitle(locale: Locale, pageTitle?: string): string {
	return `${pageTitle ?? t(locale, 'indexTitle')} · patterns`;
}
