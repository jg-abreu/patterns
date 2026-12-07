// Runs after astro build: every page must carry the Content-Security-Policy <meta>, and every
// inline <script> and <style> on it must have its hash in that policy. Astro hashes what it
// processes, but an `is:inline` block is only allowed if its component registered the hash
// (src/lib/csp.ts); one that forgot would be blocked in the browser, so the build stops here.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

function htmlFiles(dir: string): string[] {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) return htmlFiles(path);
		return entry.name.endsWith('.html') ? [path] : [];
	});
}

const decode = (s: string) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

const problems: string[] = [];
const files = htmlFiles(dist);
for (const file of files) {
	const html = readFileSync(file, 'utf8');
	const meta = /<meta http-equiv="content-security-policy" content="([^"]*)"/i.exec(html);
	if (!meta) {
		problems.push(`${file}: no Content-Security-Policy`);
		continue;
	}
	const allowed = new Set(decode(meta[1]).match(/'sha256-[^']+'/g) ?? []);
	for (const [, tag, attrs, body] of html.matchAll(/<(script|style)([^>]*)>([\s\S]*?)<\/\1>/g)) {
		if (/\bsrc=/.test(attrs) || /application\/json/.test(attrs)) continue;
		const hash = `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`;
		if (!allowed.has(hash)) problems.push(`${file}: inline <${tag}> not in the policy: ${body.trim().slice(0, 60)}`);
	}
}

if (problems.length > 0) {
	console.error(problems.join('\n'));
	process.exit(1);
}
console.log(`[check-csp] ${files.length} pages, every inline script and style allowed by hash`);
