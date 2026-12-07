// Generates the share images and the raster icons with headless Chrome, like the portfolio's
// scripts/og-images.ts. Run `npm run og` after adding a page or changing a title or summary; the
// PNGs are committed, so builds and CI never need a browser (Base.astro fails the build when a
// page has no image). Set CHROME_PATH if Chrome is not in the default place.
//
//   public/og/<locale>/<slug>.png and public/og/<locale>/index.png  1200 × 630 Open Graph images
//   public/apple-touch-icon.png (180 × 180), public/favicon.ico (32 × 32, PNG inside an ICO)
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { locales, t, type Locale } from '../src/lib/i18n.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const chrome =
	process.env.CHROME_PATH ??
	(process.platform === 'win32'
		? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
		: process.platform === 'darwin'
			? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
			: 'google-chrome');

const font = (path: string) => pathToFileURL(join(root, 'node_modules', path)).href;
const inter = font('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2');
const mono = font('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2');
const favicon = readFileSync(join(root, 'public', 'favicon.svg'), 'utf8');

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

interface Card {
	title: string;
	summary: string;
	kind?: 'pattern' | 'system-design';
	repos: string[];
}

/** The fields the image shows, read from a page's frontmatter (flat keys, as the pages write them). */
function readPage(file: string): Card {
	const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(file, 'utf8'))?.[1];
	if (!front) throw new Error(`${file}: no frontmatter`);
	const field = (key: string) => {
		const value = new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(front)?.[1].trim();
		if (!value) throw new Error(`${file}: no ${key}`);
		return value.replace(/^(["'])(.*)\1$/, '$2');
	};
	const kind = field('kind');
	if (kind !== 'pattern' && kind !== 'system-design') throw new Error(`${file}: unknown kind ${kind}`);
	const repos = [...front.matchAll(/^\s*-\s*repo:\s*(\S+)/gm)].map((m) => m[1]);
	return { title: field('title'), summary: field('summary'), kind, repos: [...new Set(repos)] };
}

const KIND: Record<Locale, Record<'pattern' | 'system-design', string>> = {
	en: { pattern: 'Design pattern', 'system-design': 'System design' },
	pt: { pattern: 'Padrão de projeto', 'system-design': 'Design de sistemas' },
};
const USED_IN: Record<Locale, string> = { en: 'Used in', pt: 'Usado em' };

// Same look as the site and the portfolio's image: slate under a blue glow, the gradient mark.
function card(locale: Locale, c: Card): string {
	const label = c.kind ? KIND[locale][c.kind] : t(locale, 'indexTitle');
	const repos = c.repos.length
		? `<p class="repos"><span>${USED_IN[locale]}</span>${c.repos.map((r) => `<b>${escape(r)}</b>`).join('')}</p>`
		: '';
	const long = c.title.length > 22;
	return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(${inter}) format('woff2');font-weight:100 900}
@font-face{font-family:Mono;src:url(${mono}) format('woff2')}
html,body{margin:0;width:1200px;height:630px;overflow:hidden;color:#fafafa}
body{position:relative;display:flex;flex-direction:column;padding:64px 80px 60px;box-sizing:border-box;font-family:Inter;background:#11141b}
.glow{position:absolute;inset:0;z-index:-1;background:
  radial-gradient(45% 70% at 8% 0%,rgba(56,189,248,.40),transparent 70%),
  radial-gradient(60% 80% at 45% 0%,rgba(37,99,235,.55),transparent 72%),
  radial-gradient(50% 70% at 90% 10%,rgba(99,102,241,.45),transparent 70%),
  radial-gradient(60% 60% at 75% 115%,rgba(29,78,216,.30),transparent 70%)}
.top{display:flex;align-items:center;gap:20px}
.top svg{width:64px;height:64px;filter:drop-shadow(0 12px 30px rgba(37,99,235,.5))}
.site{color:#bfdbfe;font:400 26px Mono;letter-spacing:.06em}
.kind{margin:auto 0 18px;color:#93c5fd;font-size:24px;font-weight:700;letter-spacing:.16em;text-transform:uppercase}
h1{margin:0;font-size:${long ? 76 : 92}px;font-weight:800;letter-spacing:-.035em;line-height:1.02}
.summary{margin:24px 0 0;max-width:1000px;color:#e2e8f0;font-size:30px;line-height:1.38;
  display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.repos{display:flex;align-items:center;gap:12px;margin:34px 0 0;font-size:21px;color:#cbd5e1}
.repos b{padding:8px 18px;border:1px solid rgba(255,255,255,.18);border-radius:999px;background:rgba(17,20,27,.55);
  color:#fafafa;font:400 20px Mono}
</style></head><body>
<div class="glow"></div>
<div class="top">${favicon}<span class="site">patterns.joaoabreu.dev</span></div>
<p class="kind">${escape(label)}</p>
<h1>${escape(c.title)}</h1>
<p class="summary">${escape(c.summary)}</p>
${repos}
</body></html>`;
}

function shoot(html: string, png: string, width: number, height: number) {
	execFileSync(chrome, [
		'--headless=new',
		'--disable-gpu',
		'--hide-scrollbars',
		'--force-device-scale-factor=1',
		'--default-background-color=00000000',
		'--virtual-time-budget=3000',
		`--window-size=${width},${height}`,
		`--screenshot=${png}`,
		pathToFileURL(html).href,
	], { stdio: 'ignore' });
}

/** An ICO file holding one PNG (every current browser reads PNG-in-ICO). */
function ico(png: Buffer, size: number): Buffer {
	const head = Buffer.alloc(22);
	head.writeUInt16LE(0, 0); // reserved
	head.writeUInt16LE(1, 2); // icon
	head.writeUInt16LE(1, 4); // one image
	head.writeUInt8(size, 6);
	head.writeUInt8(size, 7);
	head.writeUInt16LE(1, 10); // colour planes
	head.writeUInt16LE(32, 12); // bits per pixel
	head.writeUInt32LE(png.length, 14);
	head.writeUInt32LE(22, 18); // offset of the image
	return Buffer.concat([head, png]);
}

const work = mkdtempSync(join(tmpdir(), 'og-'));
const pagesDir = join(root, 'src', 'content', 'pages');
const slugs = readdirSync(pagesDir, { withFileTypes: true })
	.filter((d) => d.isDirectory() && !d.name.startsWith('_'))
	.map((d) => d.name);
try {
	for (const locale of locales) {
		const out = join(root, 'public', 'og', locale);
		mkdirSync(out, { recursive: true });
		const cards: [string, Card][] = [
			['index', { title: 'patterns', summary: t(locale, 'siteDescription'), repos: [] }],
			...slugs.map((slug): [string, Card] => [slug, readPage(join(pagesDir, slug, `${locale}.mdx`))]),
		];
		for (const [name, c] of cards) {
			const html = join(work, `${locale}-${name}.html`);
			writeFileSync(html, card(locale, c));
			shoot(html, join(out, `${name}.png`), 1200, 630);
			console.log(`[og] public/og/${locale}/${name}.png`);
		}
	}
	// iOS rounds the touch icon itself, so that one is a full square (transparent corners turn black).
	for (const [file, size, corners] of [['apple-touch-icon.png', 180, 'rect{rx:0}'], ['favicon-32.png', 32, '']] as const) {
		const html = join(work, `${file}.html`);
		writeFileSync(html, `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}${corners}</style>${favicon}`);
		shoot(html, join(work, file), size, size);
	}
	writeFileSync(join(root, 'public', 'apple-touch-icon.png'), readFileSync(join(work, 'apple-touch-icon.png')));
	writeFileSync(join(root, 'public', 'favicon.ico'), ico(readFileSync(join(work, 'favicon-32.png')), 32));
	console.log('[og] public/apple-touch-icon.png, public/favicon.ico');
} finally {
	rmSync(work, { recursive: true, force: true });
}
