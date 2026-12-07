import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse } from 'yaml';
import { validateDiagram } from '../src/lib/diagram/validate.ts';

const pagesDir = fileURLToPath(new URL('../src/content/pages/', import.meta.url));

// Folders starting with "_" are ignored (drafts, fixtures), same as the content collection.
const slugs = existsSync(pagesDir)
	? readdirSync(pagesDir, { withFileTypes: true })
			.filter((e) => e.isDirectory() && !e.name.startsWith('_'))
			.map((e) => e.name)
			.sort()
	: [];

function frontmatter(path: string): Record<string, unknown> {
	const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(path, 'utf8'));
	assert.ok(match, `${path} has no frontmatter`);
	return parse(match[1]) as Record<string, unknown>;
}

for (const slug of slugs) {
	test(`content page "${slug}"`, async () => {
		const dir = `${pagesDir}${slug}/`;
		for (const file of ['pt.mdx', 'en.mdx', 'diagram.ts']) {
			assert.ok(existsSync(dir + file), `${slug}: missing ${file}`);
		}

		let errors: string[];
		try {
			const mod = await import(pathToFileURL(dir + 'diagram.ts').href);
			errors = validateDiagram(mod.default, slug);
		} catch (error) {
			errors = [`${slug}: diagram.ts is malformed: ${error instanceof Error ? error.message : String(error)}`];
		}
		assert.deepEqual(errors, []);

		const pt = frontmatter(dir + 'pt.mdx');
		const en = frontmatter(dir + 'en.mdx');
		assert.equal(pt.kind, en.kind, `${slug}: "kind" differs between pt and en`);
		assert.deepEqual(pt.projects, en.projects, `${slug}: "projects" differ between pt and en`);
	});
}
