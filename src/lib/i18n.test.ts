import { test } from 'node:test';
import assert from 'node:assert/strict';
import { documentTitle, en, localePath, locales, t, type Locale } from './i18n.ts';

test('localePath builds locale-prefixed paths with a trailing slash', () => {
	assert.equal(localePath('pt', 'observer'), '/pt/observer/');
	assert.equal(localePath('en'), '/en/');
});

test('stepOf keeps its placeholders in both languages', () => {
	for (const locale of locales) {
		assert.match(t(locale, 'stepOf'), /\{n\}/);
		assert.match(t(locale, 'stepOf'), /\{total\}/);
	}
});

test('every UI key exists and is non-empty in both languages', () => {
	for (const locale of locales as Locale[]) {
		for (const key of Object.keys(en)) {
			const value = t(locale, key as keyof typeof en);
			assert.ok(typeof value === 'string' && value.length > 0, `${locale}.${key} is missing`);
		}
	}
});

test('play and pause labels for the step player', () => {
	assert.equal(t('pt', 'play'), 'Reproduzir');
	assert.equal(t('en', 'play'), 'Play');
	assert.equal(t('pt', 'pause'), 'Pausar');
	assert.equal(t('en', 'pause'), 'Pause');
});

test('chapter names for the step player (spec 4)', () => {
	assert.equal(t('pt', 'chapterStory'), 'A história');
	assert.equal(t('en', 'chapterStory'), 'The story');
	assert.equal(t('pt', 'chapterMine'), 'No meu projeto');
	assert.equal(t('en', 'chapterMine'), 'In my project');
	assert.ok(!('tabTheory' in en) && !('tabMine' in en), 'the old tab keys are gone');
});

test('documentTitle: the page title and the site name; the index gets a localized title', () => {
	assert.equal(documentTitle('en', 'Observer'), 'Observer · patterns');
	assert.equal(documentTitle('pt', 'Observer'), 'Observer · patterns');
	assert.equal(documentTitle('en'), 'Design patterns and system design · patterns');
	assert.equal(documentTitle('pt'), 'Padrões de projeto e design de sistemas · patterns');
});
